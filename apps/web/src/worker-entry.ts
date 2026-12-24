import vinextHandler from "vinext/server/fetch-handler";

interface CfExecutionContext {
  waitUntil(promise: Promise<unknown>): void;
  passThroughOnException(): void;
}

const PUBLIC_CACHEABLE_EXACT = new Set([
  "/",
  "/leaderboard",
  "/compare",
  "/protocols",
  "/fixes",
  "/methodology",
  "/badges",
  "/api-docs",
  "/pricing",
  "/bot",
  "/privacy",
  "/terms",
  "/support",
  "/sitemap.xml",
  "/robots.txt",
  "/llms.txt",
  "/llms-full.txt",
]);

const PUBLIC_CACHEABLE_PREFIXES = [
  "/leaderboard/",
  "/report/",
  "/reports/",
  "/compare/",
  "/protocols/",
  "/fixes/",
  "/api/og/",
  "/api/badge/",
];

function getEdgeCacheTtlSeconds(pathname: string, hasQuery: boolean): number {
  if (pathname.startsWith("/api/og/")) return 86_400; // 24h for expensive WASM OG PNG renders
  if (pathname.startsWith("/api/badge/")) return 1_800; // 30m for SVG badges (query-aware)
  if (hasQuery) return 0; // Never edge-cache filtered query URLs on HTML pages
  if (pathname === "/sitemap.xml" || pathname === "/robots.txt" || pathname === "/llms.txt" || pathname === "/llms-full.txt") {
    return 3_600; // 1h
  }
  if (pathname.startsWith("/report/")) return 600; // 10m
  if (PUBLIC_CACHEABLE_EXACT.has(pathname) || PUBLIC_CACHEABLE_PREFIXES.some((p) => pathname.startsWith(p))) {
    return 300; // 5m
  }
  return 0;
}

function getDefaultCache(): Cache | null {
  const cachesObj = (globalThis as unknown as { caches?: { default?: Cache } }).caches;
  return cachesObj?.default ?? null;
}

const workerEntry = {
  async fetch(request: Request, env: unknown, ctx: CfExecutionContext): Promise<Response> {
    const method = request.method;
    const url = new URL(request.url);
    const pathname = url.pathname;
    const cache = getDefaultCache();

    // Evict report & OG edge cache when a user triggers a fresh re-scan
    if (cache && method === "POST" && pathname.startsWith("/api/v1/rescan/")) {
      const response: Response = await vinextHandler.fetch(request, env, ctx);
      if (response.ok) {
        const domain = decodeURIComponent(pathname.slice("/api/v1/rescan/".length)).toLowerCase();
        const origin = url.origin;
        ctx.waitUntil(
          Promise.allSettled([
            cache.delete(new Request(`${origin}/report/${encodeURIComponent(domain)}`, { method: "GET" })),
            cache.delete(new Request(`${origin}/api/og/${encodeURIComponent(domain)}`, { method: "GET" })),
            cache.delete(new Request(`${origin}/api/badge/${encodeURIComponent(domain)}.svg`, { method: "GET" })),
          ])
        );
      }
      return response;
    }

    const isGetOrHead = method === "GET" || method === "HEAD";
    const hasSessionCookie = (request.headers.get("cookie") ?? "").includes("cl_session=");
    const hasAuthHeader = request.headers.has("authorization");
    const isRscDataReq =
      request.headers.has("rsc") ||
      request.headers.has("next-router-state-tree") ||
      url.searchParams.has("_rsc");

    const ttl =
      cache && isGetOrHead && !hasSessionCookie && !hasAuthHeader && !isRscDataReq
        ? getEdgeCacheTtlSeconds(pathname, url.search.length > 0)
        : 0;

    if (ttl > 0 && cache) {
      const cacheKey = new Request(url.toString(), { method: "GET" });
      const hit = await cache.match(cacheKey);
      if (hit) {
        const headers = new Headers(hit.headers);
        headers.set("X-Edge-Cache", "HIT");
        return new Response(method === "HEAD" ? null : hit.body, {
          status: hit.status,
          statusText: hit.statusText,
          headers,
        });
      }

      const fresh: Response = await vinextHandler.fetch(request, env, ctx);
      const resCacheControl = (fresh.headers.get("cache-control") ?? "").toLowerCase();
      const resCdnCacheControl = (fresh.headers.get("cdn-cache-control") ?? "").toLowerCase();
      const hasSetCookie = fresh.headers.has("set-cookie");
      // vinext emits Cache-Control: no-store on cold SSG misses even when middleware explicitly
      // marks the public allowlisted route cacheable via CDN-Cache-Control: public.
      const explicitlyPublicByMiddleware =
        resCdnCacheControl.includes("public") && !resCdnCacheControl.includes("no-store");
      const canEdgeCache =
        fresh.status === 200 &&
        !hasSetCookie &&
        !resCacheControl.includes("private") &&
        (!resCacheControl.includes("no-store") || explicitlyPublicByMiddleware);

      if (canEdgeCache) {
        const toCacheHeaders = new Headers(fresh.headers);
        toCacheHeaders.set("Cache-Control", `public, max-age=60, s-maxage=${ttl}`);
        toCacheHeaders.delete("set-cookie");
        const toCache = new Response(fresh.clone().body, {
          status: fresh.status,
          statusText: fresh.statusText,
          headers: toCacheHeaders,
        });
        ctx.waitUntil(cache.put(cacheKey, toCache));
      }

      const outHeaders = new Headers(fresh.headers);
      if (canEdgeCache && explicitlyPublicByMiddleware && resCacheControl.includes("no-store")) {
        outHeaders.set("Cache-Control", `public, max-age=60, s-maxage=${ttl}, stale-while-revalidate=900`);
      }
      outHeaders.set("X-Edge-Cache", "MISS");
      return new Response(method === "HEAD" ? null : fresh.body, {
        status: fresh.status,
        statusText: fresh.statusText,
        headers: outHeaders,
      });
    }

    return vinextHandler.fetch(request, env, ctx);
  },
};

export default workerEntry;
