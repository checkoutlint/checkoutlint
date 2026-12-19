/**
 * Web Crypto AES-256-GCM Encryption for Alert Destinations (Slack Webhooks / Corporate Emails).
 * Enforces Cloudflare Workers Best Practices:
 * - 12-byte random IV via crypto.getRandomValues() per encryption
 * - Key derived via SHA-256 over ALERT_ENCRYPTION_KEY secret (never committed in source)
 * - Compact versioned payload format: `v1:<ivHex>:<cipherHex>`
 */

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function hexToBytes(hex: string): Uint8Array {
  if (hex.length % 2 !== 0 || !/^[0-9a-f]+$/i.test(hex)) {
    throw new Error("Invalid hex payload.");
  }
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

async function importAesKey(secret: string): Promise<CryptoKey> {
  const digest = await crypto.subtle.digest("SHA-256", textEncoder.encode(secret));
  return crypto.subtle.importKey("raw", digest, { name: "AES-GCM" }, false, [
    "encrypt",
    "decrypt",
  ]);
}

export async function encryptAlertDestination(
  plaintext: string,
  secret: string
): Promise<string> {
  const key = await importAesKey(secret);
  const iv = new Uint8Array(12);
  crypto.getRandomValues(iv);

  const encrypted = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    textEncoder.encode(plaintext)
  );

  return `v1:${bytesToHex(iv)}:${bytesToHex(new Uint8Array(encrypted))}`;
}

export async function decryptAlertDestination(
  encoded: string,
  secret: string
): Promise<string> {
  const parts = encoded.split(":");
  if (parts.length !== 3 || parts[0] !== "v1" || !parts[1] || !parts[2]) {
    throw new Error("Malformed encrypted destination envelope.");
  }

  const key = await importAesKey(secret);
  const iv = hexToBytes(parts[1]);
  const ciphertext = hexToBytes(parts[2]);

  const decrypted = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: iv as BufferSource },
    key,
    ciphertext as BufferSource
  );

  return textDecoder.decode(decrypted);
}
