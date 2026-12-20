import { hydrateLegacyScanResult, normalizeTarget, runDomainScan } from "@checkoutlint/scanner-core";
import type { ScanProgressEvent, ScanResult } from "@checkoutlint/shared";
import { getLatestScanForDomain, persistScanResult } from "../db/repository.js";
import { isDomainOptedOut } from "../security/opt-out-guard.js";
import { acquireRescanCooldown, checkScanRateLimit } from "../security/rate-limit.js";
import { verifyTurnstileToken } from "../security/turnstile.js";
import type { WorkerEnv } from "../types.js";

const SCAN_CACHE_TTL_SECONDS = 86_400; // 24 hours

function cacheKey(hostname: string): string {
  return `scan:v1:${hostname.toLowerCase()}`;
}

function getClientIp(request: Request): string {
  return (
    request.headers.get("CF-Connecting-IP") ??
    request.headers.get("X-Forwarded-For")?.split(",")[0]?.trim() ??
    "0.0.0.0"
  );
}

export async function handleGetReport(
  hostnameInput: string,
  env: WorkerEnv
): Promise<Response> {
  let target;
  try {
    target = normalizeTarget(hostnameInput);
  } catch (err) {
    return Response.json(
      { error: "INVALID_DOMAIN", message: err instanceof Error ? err.message : "Invalid domain." },
      { status: 400 }
    );
  }

  if (await isDomainOptedOut(env.OPT_OUT_KV, target.canonicalHost, target.etldPlusOne)) {
    return Response.json(
      {
        error: "DOMAIN_OPTED_OUT",
        message: "This domain has opted out of CheckoutLint public reporting.",
      },
      {
        status: 410,
        headers: { "X-Robots-Tag": "noindex, nofollow" },
      }
    );
  }

  const cached = await env.SCAN_CACHE.get<ScanResult>(cacheKey(target.canonicalHost), "json");
  if (cached && !cached.wafActive) {
    return Response.json(
      { cached: true, result: hydrateLegacyScanResult(cached) },
      {
        status: 200,
        headers: { "Cache-Control": "public, max-age=300, s-maxage=3600" },
      }
    );
  }

  const fromDb = await getLatestScanForDomain(env.DB, target.canonicalHost);
  if (fromDb && !fromDb.wafActive) {
    return Response.json(
      { cached: true, result: hydrateLegacyScanResult(fromDb) },
      {
        status: 200,
        headers: { "Cache-Control": "public, max-age=300, s-maxage=3600" },
      }
    );
  }

  if (cached) {
    return Response.json(
      { cached: true, result: hydrateLegacyScanResult(cached) },
      {
        status: 200,
        headers: { "Cache-Control": "public, max-age=300, s-maxage=3600" },
      }
    );
  }

  if (!fromDb) {
    return Response.json(
      { error: "REPORT_NOT_FOUND", message: `No cached scan found for ${target.canonicalHost}.` },
      { status: 404 }
    );
  }

  return Response.json(
    { cached: true, result: hydrateLegacyScanResult(fromDb) },
    {
      status: 200,
      headers: { "Cache-Control": "public, max-age=300, s-maxage=3600" },
    }
  );
}

export async function handleScanRequest(
  request: Request,
  env: WorkerEnv,
  ctx: ExecutionContext,
  options: { forceRescan?: boolean; domainOverride?: string } = {}
): Promise<Response> {
  let body: { url?: string; turnstileToken?: string; forceRescan?: boolean } = {};
  if (request.method === "POST") {
    try {
      const contentType = request.headers.get("content-type") ?? "";
      if (contentType.includes("application/json")) {
        body = (await request.json()) as typeof body;
      }
    } catch {
      return Response.json(
        { error: "INVALID_JSON", message: "Request body must be valid JSON." },
        { status: 400 }
      );
    }
  }

  const rawTarget = options.domainOverride ?? body.url;
  if (!rawTarget || typeof rawTarget !== "string") {
    return Response.json(
      { error: "MISSING_URL", message: "Provide a valid storefront domain or URL." },
      { status: 400 }
    );
  }

  let target;
  try {
    target = normalizeTarget(rawTarget);
  } catch (err) {
    return Response.json(
      { error: "INVALID_DOMAIN", message: err instanceof Error ? err.message : "Invalid domain." },
      { status: 400 }
    );
  }

  // 1. O(1) Edge Opt-Out Check -> HTTP 410 Gone
  if (await isDomainOptedOut(env.OPT_OUT_KV, target.canonicalHost, target.etldPlusOne)) {
    return Response.json(
      {
        error: "DOMAIN_OPTED_OUT",
        message: "This domain has opted out of public scanning via verified domain control.",
      },
      {
        status: 410,
        headers: { "X-Robots-Tag": "noindex, nofollow" },
      }
    );
  }

  // 2. Fail-Closed Turnstile Siteverify
  const clientIp = getClientIp(request);
  const turnstileResult = await verifyTurnstileToken(
    body.turnstileToken,
    options.forceRescan || body.forceRescan ? "rescan" : "scan",
    clientIp,
    {
      secret: env.TURNSTILE_SECRET,
      allowedHostnamesCsv: env.TURNSTILE_HOSTNAMES ?? "checkoutlint.dev,www.checkoutlint.dev",
      environment: env.ENVIRONMENT ?? "production",
      required: env.TURNSTILE_REQUIRED !== "false",
    }
  );
  if (!turnstileResult.ok) {
    return Response.json(
      { error: "TURNSTILE_FAILED", message: turnstileResult.error ?? "Bot verification failed." },
      { status: 403 }
    );
  }

  // 3. Zero-PII Dual-Layer Rate Limit (BURST_LIMITER + Daily Salted HMAC IP Hash)
  const masterSecret = env.RATE_LIMIT_MASTER_SECRET ?? "dev-ephemeral-secret-rotate-daily";
  const rateCheck = await checkScanRateLimit({
    rawIp: clientIp,
    masterSecret,
    burstLimiter: env.BURST_LIMITER,
    kv: env.SCAN_CACHE,
  });
  if (!rateCheck.allowed) {
    return Response.json(
      { error: "RATE_LIMITED", message: rateCheck.reason ?? "Too many scan requests." },
      {
        status: 429,
        headers: { "Retry-After": String(rateCheck.retryAfterSeconds ?? 60) },
      }
    );
  }

  const forceRescan = Boolean(options.forceRescan || body.forceRescan);
  const wantsStream = (request.headers.get("accept") ?? "").includes("text/event-stream");

  // 4. Serve 24h KV Cache Hit unless forceRescan requested
  if (!forceRescan) {
    const cached = await env.SCAN_CACHE.get<ScanResult>(cacheKey(target.canonicalHost), "json");
    if (cached) {
      const hydrated = hydrateLegacyScanResult(cached);
      if (wantsStream) {
        const encoder = new TextEncoder();
        const payload = `event: complete\ndata: ${JSON.stringify({ cached: true, result: hydrated })}\n\n`;
        return new Response(encoder.encode(payload), {
          status: 200,
          headers: {
            "Content-Type": "text/event-stream; charset=utf-8",
            "Cache-Control": "no-store",
            "X-Accel-Buffering": "no",
          },
        });
      }
      return Response.json({ cached: true, result: hydrated }, { status: 200 });
    }
  } else {
    // Enforce 10-minute per-domain rescan lock to prevent target amplification
    const cooldown = await acquireRescanCooldown(target.canonicalHost, env.SCAN_CACHE);
    if (!cooldown.allowed) {
      return Response.json(
        {
          error: "RESCAN_COOLDOWN",
          message: `A fresh scan of ${target.canonicalHost} was recently executed. Please wait before rescanning.`,
        },
        {
          status: 429,
          headers: { "Retry-After": String(cooldown.retryAfterSeconds ?? 600) },
        }
      );
    }
  }

  const optOutChecker = async (host: string, etldPlusOne: string): Promise<boolean> =>
    isDomainOptedOut(env.OPT_OUT_KV, host, etldPlusOne);

  const persistAll = async (result: ScanResult): Promise<void> => {
    const dbOutcome = await persistScanResult(env.DB, result, forceRescan ? "rescan" : "on_demand");
    if (!dbOutcome.preservedPreviousValid) {
      await env.SCAN_CACHE.put(cacheKey(result.hostname), JSON.stringify(result), {
        expirationTtl: SCAN_CACHE_TTL_SECONDS,
      });
    }
  };

  // 5A. Live Server-Sent Events (SSE) Streaming Response
  if (wantsStream) {
    const { readable, writable } = new TransformStream<Uint8Array, Uint8Array>();
    const writer = writable.getWriter();
    const encoder = new TextEncoder();

    const writeEvent = async (event: string, data: unknown): Promise<void> => {
      await writer.write(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
    };

    ctx.waitUntil(
      (async () => {
        try {
          await writeEvent("start", {
            hostname: target.canonicalHost,
            startedAt: new Date().toISOString(),
          });

          const result = await runDomainScan(rawTarget, {
            mode: "on_demand",
            optOutChecker,
            onProgress: (ev: ScanProgressEvent) => {
              // Queue write inside stream lifecycle
              void writeEvent("progress", ev);
            },
          });

          await persistAll(result);
          await writeEvent("complete", { cached: false, result });
        } catch (err) {
          const message = err instanceof Error ? err.message : "Scan failed.";
          const code = message.startsWith("OPTED_OUT")
            ? "DOMAIN_OPTED_OUT"
            : message.startsWith("ROBOTS_DISALLOWED")
              ? "ROBOTS_DISALLOWED"
              : message.startsWith("SSRF_BLOCKED")
                ? "SSRF_BLOCKED"
                : "SCAN_ERROR";
          console.error(JSON.stringify({ event: "scan_stream_error", code, host: target.canonicalHost }));
          await writeEvent("error", { error: code, message });
        } finally {
          await writer.close();
        }
      })()
    );

    return new Response(readable, {
      status: 200,
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-store",
        "X-Accel-Buffering": "no",
      },
    });
  }

  // 5B. Standard JSON Response
  try {
    const result = await runDomainScan(rawTarget, {
      mode: "on_demand",
      optOutChecker,
    });
    ctx.waitUntil(persistAll(result));
    return Response.json({ cached: false, result }, { status: 200 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Scan failed.";
    if (message.startsWith("OPTED_OUT")) {
      return Response.json({ error: "DOMAIN_OPTED_OUT", message }, { status: 410 });
    }
    if (message.startsWith("ROBOTS_DISALLOWED")) {
      return Response.json({ error: "ROBOTS_DISALLOWED", message }, { status: 403 });
    }
    if (message.startsWith("SSRF_BLOCKED")) {
      return Response.json({ error: "SSRF_BLOCKED", message }, { status: 422 });
    }
    console.error(JSON.stringify({ event: "scan_error", host: target.canonicalHost, message }));
    return Response.json({ error: "SCAN_ERROR", message }, { status: 502 });
  }
}
