import { queryLeaderboard } from "../db/repository.js";
import type { WorkerEnv } from "../types.js";

export async function handleLeaderboard(request: Request, env: WorkerEnv): Promise<Response> {
  const url = new URL(request.url);
  const platform = url.searchParams.get("platform") ?? "all";
  const category = url.searchParams.get("category") ?? "all";
  const protocol = url.searchParams.get("protocol") ?? "all";
  const parsedLimit = Number.parseInt(url.searchParams.get("limit") ?? "50", 10);
  const parsedOffset = Number.parseInt(url.searchParams.get("offset") ?? "0", 10);
  const limit = Number.isFinite(parsedLimit) ? Math.min(Math.max(parsedLimit, 1), 600) : 50;
  const offset = Number.isFinite(parsedOffset) ? Math.max(parsedOffset, 0) : 0;

  const kvKey = `agg:lb:v1:${platform.toLowerCase()}:${category.toLowerCase()}:${protocol.toLowerCase()}:${limit}:${offset}`;
  const cached = await env.SCAN_CACHE.get(kvKey, "text");
  if (cached) {
    return new Response(cached, {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "public, max-age=300, s-maxage=1800",
        "X-KV-Cache": "HIT",
      },
    });
  }

  const items = await queryLeaderboard(env.DB, {
    platform: platform === "all" ? null : platform,
    category: category === "all" ? null : category,
    protocol: protocol === "all" ? null : protocol,
    limit,
    offset,
  });

  const body = JSON.stringify({
    rubricVersion: env.RUBRIC_VERSION ?? "2026.4",
    count: items.length,
    items,
  });

  try {
    await env.SCAN_CACHE.put(kvKey, body, { expirationTtl: 300 });
  } catch {
    // Non-fatal KV write failure
  }

  return new Response(body, {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "public, max-age=300, s-maxage=1800",
      "X-KV-Cache": "MISS",
    },
  });
}
