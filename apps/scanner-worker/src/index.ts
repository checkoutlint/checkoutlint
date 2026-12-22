import { WorkerEntrypoint } from "cloudflare:workers";
import { normalizeTarget, runDomainScan } from "@checkoutlint/scanner-core";
import { BRAND } from "@checkoutlint/shared";
import type { ScanResult } from "@checkoutlint/shared";
import {
  getLatestScanForDomain,
  persistScanResult,
  pruneExpiredTier2Scans,
} from "./db/repository.js";
import {
  renderScanBadgeResponse,
  type BadgeTheme,
  type BadgeTrack,
} from "./handlers/badge-svg.js";
import { handleLeaderboard } from "./handlers/leaderboard.js";
import { handleGlobalStats, handleInterestLead } from "./handlers/interest.js";
import { handleMcpRequest } from "./handlers/mcp.js";
import {
  handleAppAddDomain,
  handleAppCheckDomain,
  handleAppDeleteDomain,
  handleAppDomainHistory,
  handleAppMe,
  handleAppTestAlert,
  handleAuthLogin,
  handleAuthLogout,
  handleAuthRegister,
} from "./handlers/monitor-app.js";
import {
  enqueueDueUserMonitorJobs,
  processSingleUserMonitorDomain,
  runDueMonitoringChecks,
} from "./handlers/monitor-cron.js";
import { handlePaddleWebhook } from "./handlers/paddle-webhook.js";
import { handleOptOutInitiate, handleOptOutVerify } from "./handlers/opt-out.js";
import { handleGetReport, handleScanRequest } from "./handlers/scan.js";
import { isDomainOptedOut } from "./security/opt-out-guard.js";
import type { BatchCrawlJob, WorkerEnv } from "./types.js";

export { renderBadgeSvg } from "./handlers/badge-svg.js";

function withCorsHeaders(response: Response, request: Request): Response {
  const origin = request.headers.get("Origin");
  const allowedOrigin =
    origin &&
    (origin.endsWith("checkoutlint.dev") ||
      origin.endsWith(".workers.dev") ||
      origin.startsWith("http://localhost:"))
      ? origin
      : BRAND.origin;

  const headers = new Headers(response.headers);
  headers.set("Access-Control-Allow-Origin", allowedOrigin);
  headers.set("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  headers.set("Access-Control-Allow-Headers", "Content-Type, Accept");
  headers.set("Vary", "Origin");
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

/**
 * RPC Service Binding Entrypoint for Worker-to-Worker calls from `apps/web`.
 * Uses `this.env` and `this.ctx` per Cloudflare Workers platform class rules.
 */
export class ScannerService extends WorkerEntrypoint<WorkerEnv> {
  async getReport(hostname: string): Promise<ScanResult | null> {
    const target = normalizeTarget(hostname);
    if (await isDomainOptedOut(this.env.OPT_OUT_KV, target.canonicalHost, target.etldPlusOne)) {
      return null;
    }
    const cached = await this.env.SCAN_CACHE.get<ScanResult>(
      `scan:v1:${target.canonicalHost}`,
      "json"
    );
    if (cached) return cached;
    return getLatestScanForDomain(this.env.DB, target.canonicalHost);
  }

  async runScan(rawUrl: string): Promise<ScanResult> {
    const result = await runDomainScan(rawUrl, {
      mode: "on_demand",
      optOutChecker: (host, root) => isDomainOptedOut(this.env.OPT_OUT_KV, host, root),
    });
    this.ctx.waitUntil(
      Promise.allSettled([
        this.env.SCAN_CACHE.put(`scan:v1:${result.hostname}`, JSON.stringify(result), {
          expirationTtl: 86_400,
        }),
        persistScanResult(this.env.DB, result, "api"),
      ])
    );
    return result;
  }
}

export default {
  async fetch(request: Request, env: WorkerEnv, ctx: ExecutionContext): Promise<Response> {
    if (request.method === "OPTIONS") {
      return withCorsHeaders(new Response(null, { status: 204 }), request);
    }

    const url = new URL(request.url);
    const pathname = url.pathname.replace(/\/+$/, "") || "/";
    const defaultCache =
      (globalThis as unknown as { caches?: { default?: Cache } }).caches?.default ?? null;
    const isPublicCacheableGet =
      Boolean(defaultCache) &&
      request.method === "GET" &&
      url.hostname !== "scanner.internal" &&
      (pathname === "/api/v1/stats" ||
        pathname === "/api/v1/leaderboard" ||
        pathname.startsWith("/api/v1/report/") ||
        pathname.startsWith("/api/v1/badge/"));

    if (isPublicCacheableGet && defaultCache) {
      const cacheKey = new Request(url.toString(), { method: "GET" });
      const cachedHit = await defaultCache.match(cacheKey);
      if (cachedHit) {
        const hitHeaders = new Headers(cachedHit.headers);
        hitHeaders.set("X-Edge-Cache", "HIT");
        return withCorsHeaders(
          new Response(cachedHit.body, {
            status: cachedHit.status,
            statusText: cachedHit.statusText,
            headers: hitHeaders,
          }),
          request
        );
      }
    }

    const cacheAndReturn = (response: Response, ttlSeconds: number): Response => {
      if (isPublicCacheableGet && defaultCache && response.status === 200) {
        const cacheHeaders = new Headers(response.headers);
        cacheHeaders.set("Cache-Control", `public, max-age=${ttlSeconds}, s-maxage=${ttlSeconds}`);
        const cacheKey = new Request(url.toString(), { method: "GET" });
        ctx.waitUntil(
          defaultCache.put(
            cacheKey,
            new Response(response.clone().body, {
              status: response.status,
              statusText: response.statusText,
              headers: cacheHeaders,
            })
          )
        );
      }
      return response;
    };

    try {
      // Root API discovery index (so opening https://api.checkoutlint.dev/ returns sleek 200 JSON)
      if (pathname === "/" && request.method === "GET") {
        return withCorsHeaders(
          Response.json(
            {
              service: "checkoutlint-scanner",
              brand: BRAND.name,
              rubricVersion: env.RUBRIC_VERSION ?? BRAND.rubricVersion,
              website: BRAND.origin,
              docs: `${BRAND.origin}/api-docs`,
              methodology: `${BRAND.origin}/methodology`,
              endpoints: {
                health: "GET /api/v1/health",
                scan: "POST /api/v1/scan",
                report: "GET /api/v1/report/:domain",
                rescan: "POST /api/v1/rescan/:domain",
                badgeSvg: "GET /api/v1/badge/:domain.svg",
                leaderboard: "GET /api/v1/leaderboard",
                stats: "GET /api/v1/stats",
                mcpJsonRpc: "POST /api/v1/mcp",
                optOutInitiate: "POST /api/v1/opt-out/initiate",
                optOutVerify: "POST /api/v1/opt-out/verify",
              },
            },
            {
              status: 200,
              headers: { "X-Robots-Tag": "noindex, nofollow" },
            }
          ),
          request
        );
      }

      // Health check
      if (pathname === "/health" || pathname === "/api/v1/health") {
        return withCorsHeaders(
          Response.json({
            status: "ok",
            service: "checkoutlint-scanner",
            rubricVersion: env.RUBRIC_VERSION ?? BRAND.rubricVersion,
            timestamp: new Date().toISOString(),
          }),
          request
        );
      }

      // POST /api/v1/scan (JSON or text/event-stream SSE)
      if (pathname === "/api/v1/scan" && request.method === "POST") {
        const res = await handleScanRequest(request, env, ctx);
        return withCorsHeaders(res, request);
      }

      // GET /api/v1/report/:domain
      if (pathname.startsWith("/api/v1/report/") && request.method === "GET") {
        const domain = decodeURIComponent(pathname.slice("/api/v1/report/".length));
        const res = await handleGetReport(domain, env);
        return withCorsHeaders(cacheAndReturn(res, 300), request);
      }

      // POST /api/v1/rescan/:domain
      if (pathname.startsWith("/api/v1/rescan/") && request.method === "POST") {
        const domain = decodeURIComponent(pathname.slice("/api/v1/rescan/".length));
        const res = await handleScanRequest(request, env, ctx, {
          forceRescan: true,
          domainOverride: domain,
        });
        if (defaultCache && res.ok) {
          const clean = domain.trim().toLowerCase();
          ctx.waitUntil(
            Promise.allSettled([
              defaultCache.delete(new Request(`${url.origin}/api/v1/report/${encodeURIComponent(clean)}`, { method: "GET" })),
              defaultCache.delete(new Request(`${url.origin}/api/v1/badge/${encodeURIComponent(clean)}.svg`, { method: "GET" })),
            ])
          );
        }
        return withCorsHeaders(res, request);
      }

      // GET /api/v1/badge/:domain.svg
      if (pathname.startsWith("/api/v1/badge/") && request.method === "GET") {
        const rawSlug = decodeURIComponent(pathname.slice("/api/v1/badge/".length));
        const domain = rawSlug.endsWith(".svg") ? rawSlug.slice(0, -4) : rawSlug;
        const trackParam = url.searchParams.get("track");
        const themeParam = url.searchParams.get("theme");
        const track: BadgeTrack =
          trackParam === "checkout" || trackParam === "agentic" ? trackParam : "combined";
        const theme: BadgeTheme = themeParam === "light" ? "light" : "dark";

        let scan: ScanResult | null = null;
        try {
          const target = normalizeTarget(domain);
          if (await isDomainOptedOut(env.OPT_OUT_KV, target.canonicalHost, target.etldPlusOne)) {
            return new Response(null, {
              status: 410,
              headers: { "X-Robots-Tag": "noindex, nofollow" },
            });
          }
          scan =
            (await env.SCAN_CACHE.get<ScanResult>(`scan:v1:${target.canonicalHost}`, "json")) ??
            (await getLatestScanForDomain(env.DB, target.canonicalHost));
        } catch {
          scan = null;
        }

        return cacheAndReturn(renderScanBadgeResponse(scan, track, theme), 1800);
      }

      // GET /api/v1/leaderboard
      if (pathname === "/api/v1/leaderboard" && request.method === "GET") {
        const res = await handleLeaderboard(request, env);
        return withCorsHeaders(cacheAndReturn(res, 300), request);
      }

      // GET /api/v1/stats (Live D1 cohort totals incl. evaluated + Edge WAF N/A)
      if (pathname === "/api/v1/stats" && request.method === "GET") {
        const res = await handleGlobalStats(env);
        return withCorsHeaders(cacheAndReturn(res, 300), request);
      }

      // POST /api/v1/interest (Opt-in Pro/Agency/Enterprise early access request)
      if (pathname === "/api/v1/interest" && request.method === "POST") {
        const res = await handleInterestLead(request, env);
        return withCorsHeaders(res, request);
      }

      // Self-Service Opt-Out Endpoints
      if (pathname === "/api/v1/opt-out/initiate" && request.method === "POST") {
        const res = await handleOptOutInitiate(request, env);
        return withCorsHeaders(res, request);
      }
      if (pathname === "/api/v1/opt-out/verify" && request.method === "POST") {
        const res = await handleOptOutVerify(request, env);
        return withCorsHeaders(res, request);
      }

      // POST /api/v1/webhooks/paddle (Paddle MoR signed subscription lifecycle webhook)
      if (pathname === "/api/v1/webhooks/paddle" && request.method === "POST") {
        const res = await handlePaddleWebhook(request, env);
        return withCorsHeaders(res, request);
      }

      // Pro Monitor MVP Auth & Workspace Endpoints (Cookie scoped strictly to /login + /app)
      if (pathname === "/api/v1/auth/register" && request.method === "POST") {
        return handleAuthRegister(request, env);
      }
      if (pathname === "/api/v1/auth/login" && request.method === "POST") {
        return handleAuthLogin(request, env);
      }
      if (pathname === "/api/v1/auth/logout" && request.method === "POST") {
        return handleAuthLogout(request);
      }
      if (pathname === "/api/v1/app/me" && request.method === "GET") {
        return handleAppMe(request, env);
      }
      if (pathname === "/api/v1/app/domains" && request.method === "POST") {
        return handleAppAddDomain(request, env);
      }
      if (pathname.startsWith("/api/v1/app/domains/") && pathname.endsWith("/history") && request.method === "GET") {
        const id = pathname.slice("/api/v1/app/domains/".length, -"/history".length);
        return handleAppDomainHistory(request, decodeURIComponent(id), env);
      }
      if (pathname.startsWith("/api/v1/app/domains/") && pathname.endsWith("/check") && request.method === "POST") {
        const id = pathname.slice("/api/v1/app/domains/".length, -"/check".length);
        return handleAppCheckDomain(request, decodeURIComponent(id), env);
      }
      if (pathname.startsWith("/api/v1/app/domains/") && pathname.endsWith("/test-alert") && request.method === "POST") {
        const id = pathname.slice("/api/v1/app/domains/".length, -"/test-alert".length);
        return handleAppTestAlert(request, decodeURIComponent(id), env);
      }
      if (pathname.startsWith("/api/v1/app/domains/") && request.method === "DELETE") {
        const id = pathname.slice("/api/v1/app/domains/".length);
        return handleAppDeleteDomain(request, decodeURIComponent(id), env);
      }

      // Read-Only MCP JSON-RPC 2.0 Server
      if (pathname === "/api/v1/mcp" && request.method === "POST") {
        const res = await handleMcpRequest(request, env, ctx);
        return withCorsHeaders(res, request);
      }

      return withCorsHeaders(
        Response.json({ error: "NOT_FOUND", message: `Route not found: ${pathname}` }, { status: 404 }),
        request
      );
    } catch (error) {
      console.error(
        JSON.stringify({
          event: "unhandled_worker_error",
          path: pathname,
          method: request.method,
          error: error instanceof Error ? error.message : String(error),
        })
      );
      return withCorsHeaders(
        Response.json({ error: "INTERNAL_ERROR", message: "Internal scanner service error." }, { status: 500 }),
        request
      );
    }
  },

  async queue(batch: MessageBatch<BatchCrawlJob>, env: WorkerEnv): Promise<void> {
    for (let idx = 0; idx < batch.messages.length; idx++) {
      const msg = batch.messages[idx]!;
      const domain = msg.body?.domain;
      if (!domain) {
        msg.ack();
        continue;
      }

      // Polite inter-domain spacing within a queue batch to avoid shared-CDN 429 bursts
      if (idx > 0) {
        await new Promise((resolve) => setTimeout(resolve, 1500));
      }

      try {
        if (msg.body?.mode === "monitor" && msg.body.userDomainId) {
          await processSingleUserMonitorDomain(env, msg.body.userDomainId);
          msg.ack();
          continue;
        }

        const result = await runDomainScan(domain, {
          mode: "batch",
          optOutChecker: (host, root) => isDomainOptedOut(env.OPT_OUT_KV, host, root),
        });

        const rootStatus = result.probes.find((p) => p.id === "https_root")?.statusCode ?? null;
        if (result.signals.reachability === "rate_limited" || rootStatus === 429) {
          const backoffSeconds = Math.min(3600, 300 * Math.max(1, msg.attempts));
          console.warn(
            JSON.stringify({
              event: "batch_crawl_429_backoff",
              domain,
              attempts: msg.attempts,
              delaySeconds: backoffSeconds,
            })
          );
          if (msg.attempts < 3) {
            msg.retry({ delaySeconds: backoffSeconds });
            continue;
          }
        }

        const persistOutcome = await persistScanResult(env.DB, result, "batch_crawl");
        if (!persistOutcome.preservedPreviousValid) {
          await env.SCAN_CACHE.put(`scan:v1:${result.hostname}`, JSON.stringify(result), {
            expirationTtl: 86_400,
          });
        }
        msg.ack();
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        if (
          message.startsWith("OPTED_OUT") ||
          message.startsWith("ROBOTS_DISALLOWED") ||
          message.startsWith("SSRF_BLOCKED")
        ) {
          msg.ack();
        } else {
          const backoffSeconds = Math.min(3600, 180 * Math.max(1, msg.attempts));
          console.error(JSON.stringify({ event: "batch_crawl_retry", domain, error: message }));
          msg.retry({ delaySeconds: backoffSeconds });
        }
      }
    }
  },

  async scheduled(controller: ScheduledController, env: WorkerEnv, ctx: ExecutionContext): Promise<void> {
    ctx.waitUntil(
      (async () => {
        if (controller.cron === "0 */6 * * *") {
          const [monitorSummary, enqueuedUserMonitors] = await Promise.all([
            runDueMonitoringChecks(env),
            enqueueDueUserMonitorJobs(env),
          ]);
          console.log(
            JSON.stringify({
              event: "cron_6h_monitor_dispatch",
              legacyChecked: monitorSummary.checked,
              legacyAlertsSent: monitorSummary.alertsSent,
              enqueuedUserMonitors,
            })
          );
        } else if (controller.cron === "0 2 * * *") {
          const pruned = await pruneExpiredTier2Scans(env.DB);
          console.log(
            JSON.stringify({
              event: "cron_daily_maintenance",
              prunedTier2Scans: pruned,
            })
          );
        } else if (controller.cron === "0 4 * * 1") {
          // Staggered, platform-interleaved batch crawl (prevents hitting same CDN/Shopify bursts with 429)
          const due = await env.DB.prepare(
            `SELECT domain, COALESCE(platform_tag, 'unknown') AS platform_tag FROM domains
             WHERE curated_tier >= 1 AND opt_out_status = 'active'
             ORDER BY COALESCE(last_scanned_at, '1970-01-01') ASC
             LIMIT 40`
          ).all<{ domain: string; platform_tag: string }>();

          const buckets = new Map<string, string[]>();
          for (const row of due.results ?? []) {
            const list = buckets.get(row.platform_tag) ?? [];
            list.push(row.domain);
            buckets.set(row.platform_tag, list);
          }

          // Round-robin interleave across platforms so Shopify/Cloudflare stores never fire consecutively
          const interleaved: string[] = [];
          const keys = Array.from(buckets.keys());
          let remaining = true;
          while (remaining) {
            remaining = false;
            for (const k of keys) {
              const list = buckets.get(k);
              if (list && list.length > 0) {
                interleaved.push(list.shift()!);
                remaining = true;
              }
            }
          }

          const messages = interleaved.map((domain, idx) => ({
            body: { domain, mode: "batch" as const },
            delaySeconds: Math.min(43_200, idx * 25 + Math.floor(Math.random() * 15)),
          }));
          if (messages.length > 0) {
            await env.CRAWL_QUEUE.sendBatch(messages);
          }
          console.log(JSON.stringify({ event: "cron_weekly_enqueue", count: messages.length }));
        }
      })()
    );
  },
} satisfies ExportedHandler<WorkerEnv, BatchCrawlJob>;
