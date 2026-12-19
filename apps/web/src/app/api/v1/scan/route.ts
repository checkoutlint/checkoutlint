import { normalizeTarget, runDomainScan } from "@checkoutlint/scanner-core";
import type { ScanProgressEvent } from "@checkoutlint/shared";
import { proxyToScanner } from "@/lib/cf-bridge";
import {
  checkAndAcquireRescanLock,
  getCachedScan,
  isOptedOutLocal,
  setCachedScan,
} from "@/lib/curated-store";

export const dynamic = "force-dynamic";

export async function POST(request: Request): Promise<Response> {
  // Zero-hop Service Binding delegation on Cloudflare Workers
  const bodyText = await request.text();
  const svcResponse = await proxyToScanner("/api/v1/scan", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: request.headers.get("accept") ?? "application/json",
      ...(request.headers.get("CF-Connecting-IP")
        ? { "CF-Connecting-IP": request.headers.get("CF-Connecting-IP")! }
        : {}),
    },
    body: bodyText,
  });
  if (svcResponse) {
    return new Response(svcResponse.body, {
      status: svcResponse.status,
      headers: {
        "Content-Type": svcResponse.headers.get("content-type") ?? "application/json",
        "Cache-Control": "no-store",
        ...(svcResponse.headers.get("Retry-After")
          ? { "Retry-After": svcResponse.headers.get("Retry-After")! }
          : {}),
      },
    });
  }

  let body: { url?: string; forceRescan?: boolean } = {};
  try {
    body = JSON.parse(bodyText) as typeof body;
  } catch {
    return Response.json(
      { error: "INVALID_JSON", message: "Request body must be valid JSON." },
      { status: 400 }
    );
  }

  if (!body.url || typeof body.url !== "string") {
    return Response.json(
      { error: "MISSING_URL", message: "Enter a storefront domain or HTTPS URL." },
      { status: 400 }
    );
  }

  let target;
  try {
    target = normalizeTarget(body.url);
  } catch (err) {
    return Response.json(
      { error: "INVALID_DOMAIN", message: err instanceof Error ? err.message : "Invalid domain." },
      { status: 400 }
    );
  }

  if (isOptedOutLocal(target.canonicalHost, target.etldPlusOne)) {
    return Response.json(
      {
        error: "DOMAIN_OPTED_OUT",
        message: "This domain has opted out of CheckoutLint public reporting.",
      },
      { status: 410, headers: { "X-Robots-Tag": "noindex, nofollow" } }
    );
  }

  const forceRescan = Boolean(body.forceRescan);
  const wantsStream = (request.headers.get("accept") ?? "").includes("text/event-stream");

  if (!forceRescan) {
    const cached = getCachedScan(target.canonicalHost);
    if (cached) {
      if (wantsStream) {
        const encoder = new TextEncoder();
        return new Response(
          encoder.encode(`event: complete\ndata: ${JSON.stringify({ cached: true, result: cached })}\n\n`),
          {
            status: 200,
            headers: {
              "Content-Type": "text/event-stream; charset=utf-8",
              "Cache-Control": "no-store",
              "X-Accel-Buffering": "no",
            },
          }
        );
      }
      return Response.json({ cached: true, result: cached }, { status: 200 });
    }
  } else {
    const lock = checkAndAcquireRescanLock(target.canonicalHost);
    if (!lock.allowed) {
      return Response.json(
        {
          error: "RESCAN_COOLDOWN",
          message: `A fresh scan of ${target.canonicalHost} ran recently. Try again in ${Math.ceil((lock.retryAfterSeconds ?? 600) / 60)} min.`,
        },
        { status: 429, headers: { "Retry-After": String(lock.retryAfterSeconds ?? 600) } }
      );
    }
  }

  const optOutChecker = async (host: string, root: string): Promise<boolean> =>
    isOptedOutLocal(host, root);

  if (wantsStream) {
    const encoder = new TextEncoder();
    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        const send = (event: string, data: unknown) => {
          controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
        };

        try {
          send("start", {
            hostname: target.canonicalHost,
            startedAt: new Date().toISOString(),
          });

          const result = await runDomainScan(body.url!, {
            mode: "on_demand",
            optOutChecker,
            onProgress: (ev: ScanProgressEvent) => {
              send("progress", ev);
            },
          });

          setCachedScan(result);
          send("complete", { cached: false, result });
        } catch (err) {
          const message = err instanceof Error ? err.message : "Scan failed.";
          const code = message.startsWith("OPTED_OUT")
            ? "DOMAIN_OPTED_OUT"
            : message.startsWith("ROBOTS_DISALLOWED")
              ? "ROBOTS_DISALLOWED"
              : message.startsWith("SSRF_BLOCKED")
                ? "SSRF_BLOCKED"
                : "SCAN_ERROR";
          send("error", { error: code, message });
        } finally {
          controller.close();
        }
      },
    });

    return new Response(stream, {
      status: 200,
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-store",
        "X-Accel-Buffering": "no",
      },
    });
  }

  try {
    const result = await runDomainScan(body.url, {
      mode: "on_demand",
      optOutChecker,
    });
    setCachedScan(result);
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
    return Response.json({ error: "SCAN_ERROR", message }, { status: 502 });
  }
}
