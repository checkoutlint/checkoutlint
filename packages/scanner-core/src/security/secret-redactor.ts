/**
 * Detects and redacts leaked cryptographic private JWK parameters in UCP manifests
 * and live API/webhook secrets in ACP manifests (Protocol Spec 02 §2 Pillar 2).
 * NEVER stores or echoes raw leaked key material in EvidenceRecord snippets.
 */

const PRIVATE_JWK_FIELDS = ["d", "p", "q", "dp", "dq", "qi"] as const;

const SECRET_PATTERNS: Array<{ code: string; regex: RegExp }> = [
  { code: "SECRET_STRIPE_LIVE_KEY", regex: /\bsk_live_[A-Za-z0-9]{12,}/ },
  { code: "SECRET_STRIPE_TEST_KEY", regex: /\bsk_test_[A-Za-z0-9]{12,}/ },
  { code: "SECRET_STRIPE_RESTRICTED_KEY", regex: /\brk_live_[A-Za-z0-9]{12,}/ },
  { code: "SECRET_WEBHOOK_SIGNING_KEY", regex: /\bwhsec_[A-Za-z0-9]{12,}/ },
  { code: "SECRET_BEARER_TOKEN", regex: /\bBearer\s+[A-Za-z0-9._-]{20,}/ },
];

export function detectPrivateJwkLeak(keys: unknown): string[] {
  if (!Array.isArray(keys)) return [];
  const leakedFields = new Set<string>();
  for (const key of keys) {
    if (!key || typeof key !== "object") continue;
    const obj = key as Record<string, unknown>;
    for (const field of PRIVATE_JWK_FIELDS) {
      if (typeof obj[field] === "string" && obj[field].length > 0) {
        leakedFields.add(field);
      }
    }
  }
  return [...leakedFields];
}

export function detectSecretStrings(rawJson: string): string[] {
  const hits: string[] = [];
  for (const { code, regex } of SECRET_PATTERNS) {
    if (regex.test(rawJson)) hits.push(code);
  }
  return hits;
}

export function redactSecretsForDisplay(text: string): string {
  let out = text;
  for (const { regex } of SECRET_PATTERNS) {
    out = out.replace(new RegExp(regex.source, "g"), "[REDACTED_SECRET]");
  }
  return out;
}
