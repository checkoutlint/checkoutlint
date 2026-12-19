/**
 * Web Crypto Security Utilities (Cloudflare Workers + Node Web Crypto portable).
 * Enforces Workers Best Practices:
 * - Zero Math.random() for security-sensitive tokens
 * - Constant-time SHA-256 comparison (prevents timing & length side-channels)
 * - Zero-PII daily-rotating salted HMAC-SHA256 IP hashing (Legal Spec 01 §4)
 */

const textEncoder = new TextEncoder();

export function generateSecureHexToken(byteLength = 32): string {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export async function constantTimeEqual(provided: string, expected: string): Promise<boolean> {
  const [providedHash, expectedHash] = await Promise.all([
    crypto.subtle.digest("SHA-256", textEncoder.encode(provided)),
    crypto.subtle.digest("SHA-256", textEncoder.encode(expected)),
  ]);

  const subtle = crypto.subtle as SubtleCrypto & {
    timingSafeEqual?: (a: ArrayBuffer | ArrayBufferView, b: ArrayBuffer | ArrayBufferView) => boolean;
  };
  if (typeof subtle.timingSafeEqual === "function") {
    return subtle.timingSafeEqual(providedHash, expectedHash);
  }

  // Fallback constant-time byte XOR loop over fixed-size 32-byte SHA-256 digests
  const a = new Uint8Array(providedHash);
  const b = new Uint8Array(expectedHash);
  let diff = a.length ^ b.length;
  for (let i = 0; i < a.length; i++) {
    diff |= (a[i] ?? 0) ^ (b[i] ?? 0);
  }
  return diff === 0;
}

/**
 * Generates an irreversible, daily-rotating HMAC-SHA256 fingerprint for rate limiting.
 * Raw IP addresses are NEVER logged or persisted to KV, D1, or R2.
 */
export async function dailyZeroPiiIpHash(
  rawIp: string,
  masterSecret: string,
  now: Date = new Date()
): Promise<string> {
  const utcDay = now.toISOString().slice(0, 10); // YYYY-MM-DD
  const key = await crypto.subtle.importKey(
    "raw",
    textEncoder.encode(`${masterSecret}:${utcDay}`),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, textEncoder.encode(rawIp));
  return Array.from(new Uint8Array(sig).slice(0, 16), (b) => b.toString(16).padStart(2, "0")).join("");
}
