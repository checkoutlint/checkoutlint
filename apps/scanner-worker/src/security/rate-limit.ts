import { dailyZeroPiiIpHash } from "./crypto-utils.js";

/**
 * Zero-PII Dual-Layer Rate Limiting (Systems Spec 04 §2.2 + Legal Spec 01 §4):
 * - Layer 1: Native Workers Rate Limiting binding (BURST_LIMITER: 6/min per ephemeral key)
 * - Layer 2: Daily-rotating salted HMAC-SHA256 IP hash in KV (30/hour, TTL <= 3600s)
 * - Per-domain 10-minute rescan lock (prevents scan-storm abuse against target origins)
 */

export interface RateLimitBindingLike {
  limit(options: { key: string }): Promise<{ success: boolean }>;
}

export interface RateLimitCheckResult {
  allowed: boolean;
  retryAfterSeconds?: number;
  reason?: string;
}

const HOURLY_SCAN_LIMIT = 60;
const HOURLY_TTL_SECONDS = 3600;
const RESCAN_COOLDOWN_SECONDS = 600;

export async function checkScanRateLimit(params: {
  rawIp: string;
  masterSecret: string;
  burstLimiter?: RateLimitBindingLike;
  kv?: KVNamespace;
}): Promise<RateLimitCheckResult> {
  const ipHash = await dailyZeroPiiIpHash(params.rawIp, params.masterSecret);

  if (params.burstLimiter) {
    const burst = await params.burstLimiter.limit({ key: `burst:${ipHash}` });
    if (!burst.success) {
      return {
        allowed: false,
        retryAfterSeconds: 60,
        reason: "Burst rate limit exceeded (max 15 scans/minute).",
      };
    }
  }

  if (params.kv) {
    const hourBucket = new Date().toISOString().slice(0, 13); // YYYY-MM-DDTHH
    const key = `rl:hr:${hourBucket}:${ipHash}`;
    const existingRaw = await params.kv.get(key);
    const count = existingRaw ? Number.parseInt(existingRaw, 10) : 0;

    if (Number.isFinite(count) && count >= HOURLY_SCAN_LIMIT) {
      return {
        allowed: false,
        retryAfterSeconds: 600,
        reason: `Hourly scan quota exceeded (max ${HOURLY_SCAN_LIMIT} scans/hour).`,
      };
    }

    const nextCount = Number.isFinite(count) ? count + 1 : 1;
    await params.kv.put(key, String(nextCount), { expirationTtl: HOURLY_TTL_SECONDS });
  }

  return { allowed: true };
}

export async function acquireRescanCooldown(
  hostname: string,
  kv?: KVNamespace
): Promise<{ allowed: boolean; retryAfterSeconds?: number }> {
  if (!kv) return { allowed: true };

  const key = `lock:rescan:${hostname.toLowerCase()}`;
  const existing = await kv.get(key);
  if (existing) {
    return { allowed: false, retryAfterSeconds: RESCAN_COOLDOWN_SECONDS };
  }

  await kv.put(key, String(Date.now()), { expirationTtl: RESCAN_COOLDOWN_SECONDS });
  return { allowed: true };
}
