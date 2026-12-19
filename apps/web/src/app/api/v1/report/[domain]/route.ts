import { normalizeTarget } from "@checkoutlint/scanner-core";
import { proxyToScanner } from "@/lib/cf-bridge";
import { getCachedScan, isOptedOutLocal } from "@/lib/curated-store";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ domain: string }> }
): Promise<Response> {
  const { domain: rawDomain } = await context.params;

  const svcRes = await proxyToScanner(`/api/v1/report/${encodeURIComponent(decodeURIComponent(rawDomain))}`);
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
      { error: "DOMAIN_OPTED_OUT", message: "This domain has opted out of CheckoutLint public reporting." },
      { status: 410, headers: { "X-Robots-Tag": "noindex, nofollow" } }
    );
  }

  const cached = getCachedScan(target.canonicalHost);
  if (!cached) {
    return Response.json(
      { error: "REPORT_NOT_FOUND", message: `No cached report available for ${target.canonicalHost}.` },
      { status: 404 }
    );
  }

  return Response.json({ cached: true, result: cached }, { status: 200 });
}
