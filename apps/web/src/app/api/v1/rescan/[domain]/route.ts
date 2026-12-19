import { normalizeTarget, runDomainScan } from "@checkoutlint/scanner-core";
import { proxyToScanner } from "@/lib/cf-bridge";
import {
  checkAndAcquireRescanLock,
  isOptedOutLocal,
  setCachedScan,
} from "@/lib/curated-store";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  context: { params: Promise<{ domain: string }> }
): Promise<Response> {
  const { domain: rawDomain } = await context.params;

  const svcRes = await proxyToScanner(
    `/api/v1/rescan/${encodeURIComponent(decodeURIComponent(rawDomain))}`,
    {
      method: "POST",
      headers: request.headers.get("CF-Connecting-IP")
        ? { "CF-Connecting-IP": request.headers.get("CF-Connecting-IP")! }
        : undefined,
    }
  );
  if (svcRes) return svcRes;

  let target;
  try {
    target = normalizeTarget(decodeURIComponent(rawDomain));
  } catch (err) {
    return Response.json(
      { error: "INVALID_DOMAIN", message: err instanceof Error ? err.message : "Invalid domain." },
      { status: 400 }
    );
  }

  if (isOptedOutLocal(target.canonicalHost, target.etldPlusOne)) {
    return Response.json(
      { error: "DOMAIN_OPTED_OUT", message: "This domain has opted out of public scanning." },
      { status: 410, headers: { "X-Robots-Tag": "noindex, nofollow" } }
    );
  }

  const lock = checkAndAcquireRescanLock(target.canonicalHost);
  if (!lock.allowed) {
    return Response.json(
      {
        error: "RESCAN_COOLDOWN",
        message: `Re-scan cooldown active for ${target.canonicalHost}. Please wait ${Math.ceil((lock.retryAfterSeconds ?? 600) / 60)} minute(s).`,
      },
      { status: 429, headers: { "Retry-After": String(lock.retryAfterSeconds ?? 600) } }
    );
  }

  try {
    const result = await runDomainScan(target.canonicalHost, {
      mode: "on_demand",
      optOutChecker: async (h, r) => isOptedOutLocal(h, r),
    });
    setCachedScan(result);
    return Response.json({ cached: false, result }, { status: 200 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Re-scan failed.";
    return Response.json({ error: "SCAN_ERROR", message }, { status: 502 });
  }
}
