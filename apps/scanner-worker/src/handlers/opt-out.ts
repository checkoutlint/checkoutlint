import { normalizeTarget } from "@checkoutlint/scanner-core";
import { BRAND } from "@checkoutlint/shared";
import {
  createOptOutRequest,
  finalizeDomainOptOut,
  getPendingOptOutRequest,
} from "../db/repository.js";
import { constantTimeEqual, generateSecureHexToken } from "../security/crypto-utils.js";
import { markDomainOptedOut } from "../security/opt-out-guard.js";
import type { WorkerEnv } from "../types.js";

/**
 * Self-Service Zero-PII Domain Opt-Out Portal API (Legal Spec 01 §3.4 & Systems Spec 04 §5).
 * Step 1: POST /api/v1/opt-out/initiate -> issues a 32-byte crypto.getRandomValues() hex token (48h TTL).
 * Step 2: POST /api/v1/opt-out/verify   -> verifies DNS TXT via Cloudflare DoH or /.well-known/checkoutlint-optout.txt
 *                                          using constant-time SHA-256 comparison, writes OPT_OUT_KV + D1, purges cache.
 */

interface DohAnswer {
  type?: number;
  data?: string;
}

interface DohTxtResponse {
  Status?: number;
  Answer?: DohAnswer[];
}

export async function handleOptOutInitiate(request: Request, env: WorkerEnv): Promise<Response> {
  let body: { domain?: string; scope?: string; method?: string } = {};
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return Response.json({ error: "INVALID_JSON", message: "Expected JSON body." }, { status: 400 });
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
  const requestId = crypto.randomUUID();
  const token = generateSecureHexToken(24);
  const expectedValue = `${BRAND.optOutTxtPrefix}${token}`;
  const expiresAt = new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString();

  await createOptOutRequest(env.DB, {
    id: requestId,
    domain: target.canonicalHost,
    scope,
    method,
    token: expectedValue,
    expiresAt,
  });

  return Response.json(
    {
      requestId,
      domain: target.canonicalHost,
      etldPlusOne: target.etldPlusOne,
      scope,
      method,
      tokenValue: expectedValue,
      expiresAt,
      instructions:
        method === "dns_txt"
          ? `Add a DNS TXT record on ${target.canonicalHost} (or ${target.etldPlusOne}) with value: ${expectedValue}`
          : `Serve HTTP 200 text/plain at https://${target.canonicalHost}${BRAND.optOutWellKnownPath} containing: ${expectedValue}`,
    },
    { status: 201 }
  );
}

async function verifyDnsTxtToken(domain: string, expectedToken: string): Promise<boolean> {
  const url = `https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(domain)}&type=TXT`;
  const res = await fetch(url, {
    headers: { Accept: "application/dns-json" },
    signal: AbortSignal.timeout(4_000),
  });
  if (!res.ok) return false;

  const data = (await res.json()) as DohTxtResponse;
  for (const ans of data.Answer ?? []) {
    if (ans.type !== 16 || !ans.data) continue;
    // Strip RFC 1035 surrounding quotes and split-string quote boundaries
    const cleaned = ans.data.replaceAll('"', "").trim();
    if (await constantTimeEqual(cleaned, expectedToken)) {
      return true;
    }
  }
  return false;
}

async function verifyWellKnownFileToken(domain: string, expectedToken: string): Promise<boolean> {
  const url = `https://${domain}${BRAND.optOutWellKnownPath}`;
  const res = await fetch(url, {
    method: "GET",
    redirect: "manual",
    headers: {
      "User-Agent": BRAND.botUserAgent,
      Accept: "text/plain",
    },
    signal: AbortSignal.timeout(4_000),
  });
  if (res.status !== 200) return false;

  const body = (await res.text()).slice(0, 512).trim();
  const lines = body.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  for (const line of lines) {
    if (await constantTimeEqual(line, expectedToken)) {
      return true;
    }
  }
  return false;
}

export async function handleOptOutVerify(request: Request, env: WorkerEnv): Promise<Response> {
  let body: { requestId?: string } = {};
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return Response.json({ error: "INVALID_JSON", message: "Expected JSON body." }, { status: 400 });
  }

  if (!body.requestId) {
    return Response.json({ error: "MISSING_REQUEST_ID", message: "requestId is required." }, { status: 400 });
  }

  const reqRow = await getPendingOptOutRequest(env.DB, body.requestId);
  if (!reqRow) {
    return Response.json({ error: "NOT_FOUND", message: "Opt-out request not found." }, { status: 404 });
  }
  if (reqRow.status !== "pending") {
    return Response.json({ error: "ALREADY_PROCESSED", status: reqRow.status }, { status: 409 });
  }
  if (new Date(reqRow.token_expires_at).getTime() < Date.now()) {
    return Response.json({ error: "TOKEN_EXPIRED", message: "Verification token expired. Please initiate a new request." }, { status: 410 });
  }

  const target = normalizeTarget(reqRow.domain);
  let verified = false;

  try {
    if (reqRow.verification_method === "dns_txt") {
      verified =
        (await verifyDnsTxtToken(target.canonicalHost, reqRow.verification_token)) ||
        (target.etldPlusOne !== target.canonicalHost &&
          (await verifyDnsTxtToken(target.etldPlusOne, reqRow.verification_token)));
    } else {
      verified = await verifyWellKnownFileToken(target.canonicalHost, reqRow.verification_token);
    }
  } catch {
    verified = false;
  }

  if (!verified) {
    return Response.json(
      {
        verified: false,
        error: "VERIFICATION_NOT_FOUND",
        message: "Expected verification token was not detected yet. DNS propagation may take a few minutes.",
      },
      { status: 422 }
    );
  }

  // Persist opt-out to Edge KV + D1 and purge cached scans immediately
  await Promise.all([
    markDomainOptedOut(env.OPT_OUT_KV, target.canonicalHost, target.etldPlusOne, reqRow.scope),
    finalizeDomainOptOut(env.DB, reqRow.id, target.canonicalHost, target.etldPlusOne, reqRow.scope),
    env.SCAN_CACHE.delete(`scan:v1:${target.canonicalHost}`),
  ]);

  console.log(
    JSON.stringify({
      event: "domain_opted_out",
      domain: target.canonicalHost,
      scope: reqRow.scope,
      method: reqRow.verification_method,
    })
  );

  return Response.json(
    {
      verified: true,
      domain: target.canonicalHost,
      scope: reqRow.scope,
      httpStatusForReports: 410,
      message: `Verified. ${target.canonicalHost} has been removed from public CheckoutLint reporting and will return HTTP 410 Gone.`,
    },
    { status: 200 }
  );
}
