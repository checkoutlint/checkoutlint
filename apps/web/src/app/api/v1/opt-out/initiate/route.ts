import { randomBytes, randomUUID } from "node:crypto";
import { normalizeTarget } from "@checkoutlint/scanner-core";
import { BRAND } from "@checkoutlint/shared";
import { proxyToScanner } from "@/lib/cf-bridge";
import { savePendingOptOut } from "@/lib/curated-store";

export const dynamic = "force-dynamic";

export async function POST(request: Request): Promise<Response> {
  const rawBody = await request.text();
  const svcRes = await proxyToScanner("/api/v1/opt-out/initiate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: rawBody,
  });
  if (svcRes) return svcRes;

  let body: { domain?: string; scope?: string; method?: string } = {};
  try {
    body = JSON.parse(rawBody) as typeof body;
  } catch {
    return Response.json({ error: "INVALID_JSON", message: "Invalid JSON payload." }, { status: 400 });
  }

  if (!body.domain) {
    return Response.json({ error: "MISSING_DOMAIN", message: "Domain is required." }, { status: 400 });
  }

  let target;
  try {
    target = normalizeTarget(body.domain);
  } catch (err) {
    return Response.json(
      { error: "INVALID_DOMAIN", message: err instanceof Error ? err.message : "Invalid domain." },
      { status: 400 }
    );
  }

  const scope = body.scope === "wildcard_subdomains" ? "wildcard_subdomains" : "exact";
  const method = body.method === "well_known_file" ? "well_known_file" : "dns_txt";
  const requestId = randomUUID();
  const tokenValue = `${BRAND.optOutTxtPrefix}${randomBytes(24).toString("hex")}`;
  const expiresAtMs = Date.now() + 48 * 60 * 60 * 1000;

  savePendingOptOut({
    requestId,
    domain: target.canonicalHost,
    etldPlusOne: target.etldPlusOne,
    scope,
    method,
    tokenValue,
    expiresAtMs,
  });

  return Response.json(
    {
      requestId,
      domain: target.canonicalHost,
      etldPlusOne: target.etldPlusOne,
      scope,
      method,
      tokenValue,
      expiresAt: new Date(expiresAtMs).toISOString(),
      instructions:
        method === "dns_txt"
          ? `Add a DNS TXT record on ${target.canonicalHost} (or ${target.etldPlusOne}) with value: ${tokenValue}`
          : `Host HTTP 200 text/plain at https://${target.canonicalHost}${BRAND.optOutWellKnownPath} containing: ${tokenValue}`,
    },
    { status: 201 }
  );
}
