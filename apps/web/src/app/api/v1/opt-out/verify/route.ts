import { createHash, timingSafeEqual } from "node:crypto";
import { BRAND } from "@checkoutlint/shared";
import { proxyToScanner } from "@/lib/cf-bridge";
import {
  getPendingOptOut,
  markOptedOutLocal,
  removePendingOptOut,
} from "@/lib/curated-store";

export const dynamic = "force-dynamic";

function safeEqual(a: string, b: string): boolean {
  const ha = createHash("sha256").update(a).digest();
  const hb = createHash("sha256").update(b).digest();
  return timingSafeEqual(ha, hb);
}

interface DohAnswer {
  type?: number;
  data?: string;
}

async function checkDnsTxt(domain: string, expected: string): Promise<boolean> {
  const res = await fetch(
    `https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(domain)}&type=TXT`,
    { headers: { Accept: "application/dns-json" }, signal: AbortSignal.timeout(4_000) }
  );
  if (!res.ok) return false;
  const json = (await res.json()) as { Answer?: DohAnswer[] };
  for (const ans of json.Answer ?? []) {
    if (ans.type !== 16 || !ans.data) continue;
    const cleaned = ans.data.replaceAll('"', "").trim();
    if (safeEqual(cleaned, expected)) return true;
  }
  return false;
}

async function checkWellKnown(domain: string, expected: string): Promise<boolean> {
  const res = await fetch(`https://${domain}${BRAND.optOutWellKnownPath}`, {
    method: "GET",
    redirect: "manual",
    headers: { "User-Agent": BRAND.botUserAgent, Accept: "text/plain" },
    signal: AbortSignal.timeout(4_000),
  });
  if (res.status !== 200) return false;
  const lines = (await res.text())
    .slice(0, 512)
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  return lines.some((l) => safeEqual(l, expected));
}

export async function POST(request: Request): Promise<Response> {
  const rawBody = await request.text();
  const svcRes = await proxyToScanner("/api/v1/opt-out/verify", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: rawBody,
  });
  if (svcRes) return svcRes;

  let body: { requestId?: string } = {};
  try {
    body = JSON.parse(rawBody) as typeof body;
  } catch {
    return Response.json({ error: "INVALID_JSON", message: "Invalid JSON payload." }, { status: 400 });
  }

  if (!body.requestId) {
    return Response.json({ error: "MISSING_REQUEST_ID", message: "requestId is required." }, { status: 400 });
  }

  const pending = getPendingOptOut(body.requestId);
  if (!pending) {
    return Response.json(
      { error: "NOT_FOUND", message: "Opt-out request not found or expired." },
      { status: 404 }
    );
  }

  let verified = false;
  try {
    if (pending.method === "dns_txt") {
      verified =
        (await checkDnsTxt(pending.domain, pending.tokenValue)) ||
        (pending.etldPlusOne !== pending.domain &&
          (await checkDnsTxt(pending.etldPlusOne, pending.tokenValue)));
    } else {
      verified = await checkWellKnown(pending.domain, pending.tokenValue);
    }
  } catch {
    verified = false;
  }

  if (!verified) {
    return Response.json(
      {
        verified: false,
        error: "VERIFICATION_NOT_FOUND",
        message: "Verification token was not observed yet. Confirm DNS propagation or file path and retry.",
      },
      { status: 422 }
    );
  }

  markOptedOutLocal(pending.domain, pending.etldPlusOne, pending.scope);
  removePendingOptOut(pending.requestId);

  return Response.json(
    {
      verified: true,
      domain: pending.domain,
      scope: pending.scope,
      httpStatusForReports: 410,
      message: `Verified. ${pending.domain} is now excluded from CheckoutLint public reporting and returns HTTP 410 Gone.`,
    },
    { status: 200 }
  );
}
