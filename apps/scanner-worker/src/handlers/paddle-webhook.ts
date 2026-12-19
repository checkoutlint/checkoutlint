import { normalizeTarget } from "@checkoutlint/scanner-core";
import { encryptAlertDestination } from "../security/aes-gcm.js";
import { constantTimeEqual } from "../security/crypto-utils.js";
import type { WorkerEnv } from "../types.js";

/**
 * Paddle Billing (Merchant of Record) Webhook Verifier & Subscription Sync
 * - Verifies `Paddle-Signature: ts=<unix>;h1=<hmac_sha256_hex>` in constant time
 * - Rejects replay timestamps outside +/- 5 minutes
 * - Zero payment card PANs/CVVs ever received or persisted (PCI scope minimized)
 */

const textEncoder = new TextEncoder();
const MAX_SIGNATURE_AGE_SECONDS = 300;

export async function verifyPaddleSignature(
  rawBody: string,
  signatureHeader: string | null,
  webhookSecret: string | undefined,
  nowUnixSeconds: number = Math.floor(Date.now() / 1000)
): Promise<{ valid: boolean; reason?: string }> {
  if (!webhookSecret) {
    return { valid: false, reason: "Paddle webhook secret is not configured." };
  }
  if (!signatureHeader) {
    return { valid: false, reason: "Missing Paddle-Signature header." };
  }

  const parts = Object.fromEntries(
    signatureHeader
      .split(";")
      .map((pair) => pair.trim().split("="))
      .filter((kv): kv is [string, string] => kv.length === 2 && Boolean(kv[0]) && Boolean(kv[1]))
  );

  const tsStr = parts["ts"];
  const h1 = parts["h1"];
  if (!tsStr || !h1) {
    return { valid: false, reason: "Malformed Paddle-Signature header." };
  }

  const tsNum = Number.parseInt(tsStr, 10);
  if (!Number.isFinite(tsNum) || Math.abs(nowUnixSeconds - tsNum) > MAX_SIGNATURE_AGE_SECONDS) {
    return { valid: false, reason: "Paddle-Signature timestamp outside allowed window." };
  }

  const key = await crypto.subtle.importKey(
    "raw",
    textEncoder.encode(webhookSecret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sigBuf = await crypto.subtle.sign(
    "HMAC",
    key,
    textEncoder.encode(`${tsStr}:${rawBody}`)
  );
  const expectedHex = Array.from(new Uint8Array(sigBuf), (b) =>
    b.toString(16).padStart(2, "0")
  ).join("");

  const matches = await constantTimeEqual(h1.toLowerCase(), expectedHex.toLowerCase());
  return matches ? { valid: true } : { valid: false, reason: "Invalid Paddle HMAC signature." };
}

interface PaddleWebhookEvent {
  event_type?: string;
  data?: {
    id?: string;
    customer_id?: string;
    status?: string;
    custom_data?: {
      plan_tier?: string;
      domain?: string;
      alert_channel?: string;
      alert_destination?: string;
      cadence_hours?: number;
    };
  };
}

function mapPaddleStatus(
  eventType: string,
  rawStatus?: string
): "active" | "past_due" | "paused" | "canceled" {
  if (eventType === "subscription.canceled" || rawStatus === "canceled") return "canceled";
  if (eventType === "subscription.paused" || rawStatus === "paused") return "paused";
  if (eventType === "subscription.past_due" || rawStatus === "past_due") return "past_due";
  return "active";
}

function mapPlanTier(raw?: string): "pro_monitor" | "agency" | "api_growth" | "enterprise" {
  if (raw === "agency" || raw === "api_growth" || raw === "enterprise") return raw;
  return "pro_monitor";
}

function mapCadence(raw?: number): 1 | 6 | 12 | 24 | 168 {
  if (raw === 1 || raw === 6 || raw === 12 || raw === 24 || raw === 168) return raw;
  return 24;
}

export async function handlePaddleWebhook(request: Request, env: WorkerEnv): Promise<Response> {
  const rawBody = await request.text();
  const sigHeader = request.headers.get("Paddle-Signature");

  const sigCheck = await verifyPaddleSignature(rawBody, sigHeader, env.PADDLE_WEBHOOK_SECRET);
  if (!sigCheck.valid) {
    console.error(JSON.stringify({ event: "paddle_webhook_rejected", reason: sigCheck.reason }));
    return Response.json(
      { error: "INVALID_SIGNATURE", message: sigCheck.reason ?? "Signature verification failed." },
      { status: 401 }
    );
  }

  let payload: PaddleWebhookEvent;
  try {
    payload = JSON.parse(rawBody) as PaddleWebhookEvent;
  } catch {
    return Response.json({ error: "INVALID_JSON" }, { status: 400 });
  }

  const eventType = payload.event_type ?? "";
  const sub = payload.data;
  if (!sub?.id || !sub.customer_id) {
    return Response.json({ ok: true, ignored: true }, { status: 200 });
  }

  const status = mapPaddleStatus(eventType, sub.status);
  const now = new Date().toISOString();

  if (
    eventType === "subscription.activated" ||
    eventType === "subscription.created" ||
    eventType === "subscription.updated"
  ) {
    const custom = sub.custom_data ?? {};
    let domain = "pending-setup.example";
    if (custom.domain) {
      try {
        domain = normalizeTarget(custom.domain).canonicalHost;
      } catch {
        domain = "pending-setup.example";
      }
    }

    const planTier = mapPlanTier(custom.plan_tier);
    const cadenceHours = mapCadence(custom.cadence_hours);
    const alertChannel =
      custom.alert_channel === "slack" || custom.alert_channel === "email"
        ? custom.alert_channel
        : "webhook";

    const encKey = env.ALERT_ENCRYPTION_KEY ?? env.RATE_LIMIT_MASTER_SECRET ?? "fallback-dev-key";
    const encryptedDest = custom.alert_destination
      ? await encryptAlertDestination(custom.alert_destination, encKey)
      : await encryptAlertDestination("unconfigured", encKey);

    const nextCheckAt = new Date(Date.now() + cadenceHours * 3600 * 1000).toISOString();

    await env.DB.prepare(
      `INSERT INTO monitoring_subscriptions (
         id, paddle_customer_id, paddle_subscription_id, plan_tier, subscription_status,
         domain, check_cadence_hours, alert_channel, alert_destination_encrypted,
         next_check_at, created_at, updated_at
       ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?11)
       ON CONFLICT(paddle_subscription_id) DO UPDATE SET
         plan_tier = excluded.plan_tier,
         subscription_status = excluded.subscription_status,
         domain = CASE WHEN excluded.domain != 'pending-setup.example' THEN excluded.domain ELSE monitoring_subscriptions.domain END,
         check_cadence_hours = excluded.check_cadence_hours,
         alert_channel = excluded.alert_channel,
         alert_destination_encrypted = CASE WHEN ?12 = 1 THEN excluded.alert_destination_encrypted ELSE monitoring_subscriptions.alert_destination_encrypted END,
         updated_at = excluded.updated_at`
    )
      .bind(
        crypto.randomUUID(),
        sub.customer_id,
        sub.id,
        planTier,
        status,
        domain,
        cadenceHours,
        alertChannel,
        encryptedDest,
        nextCheckAt,
        now,
        custom.alert_destination ? 1 : 0
      )
      .run();
  } else if (
    eventType === "subscription.canceled" ||
    eventType === "subscription.paused" ||
    eventType === "subscription.past_due"
  ) {
    await env.DB.prepare(
      `UPDATE monitoring_subscriptions SET subscription_status = ?1, updated_at = ?2 WHERE paddle_subscription_id = ?3`
    )
      .bind(status, now, sub.id)
      .run();
  }

  console.log(
    JSON.stringify({
      event: "paddle_webhook_processed",
      eventType,
      subscriptionStatus: status,
    })
  );

  return Response.json({ ok: true, eventType, status }, { status: 200 });
}
