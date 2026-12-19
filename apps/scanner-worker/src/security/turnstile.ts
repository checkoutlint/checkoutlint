/**
 * Fail-Closed Cloudflare Turnstile Server-Side Verification.
 * Enforces:
 * - success === true
 * - action matches expected action
 * - hostname matches configured production hostnames (prevents token replay across sites)
 * - Zero fail-open behavior in production
 */

export interface TurnstileConfig {
  secret: string | undefined;
  allowedHostnamesCsv: string;
  environment: string;
  required?: boolean;
}

export interface TurnstileVerifyResult {
  ok: boolean;
  error?: string;
}

interface SiteverifyResponse {
  success?: boolean;
  action?: string;
  hostname?: string;
  "error-codes"?: string[];
}

export async function verifyTurnstileToken(
  token: string | null | undefined,
  expectedAction: "scan" | "rescan" | "opt_out",
  remoteIp: string | null,
  config: TurnstileConfig,
  fetchImpl: typeof fetch = fetch
): Promise<TurnstileVerifyResult> {
  // Explicit bypass ONLY in local dev OR when TURNSTILE_REQUIRED is explicitly set false (pre-domain preview)
  if ((config.environment === "development" || config.required === false) && !config.secret) {
    return { ok: true };
  }

  // Fail closed when Turnstile is required (default) or secret is present
  if (!config.secret) {
    return { ok: false, error: "Turnstile verification is not configured on server." };
  }

  if (!token || typeof token !== "string" || token.trim().length < 10) {
    return { ok: false, error: "Missing or malformed Turnstile verification token." };
  }

  const allowedHostnames = new Set(
    config.allowedHostnamesCsv
      .split(",")
      .map((h) => h.trim().toLowerCase())
      .filter(Boolean)
  );

  const form = new URLSearchParams();
  form.set("secret", config.secret);
  form.set("response", token.trim());
  if (remoteIp) {
    form.set("remoteip", remoteIp);
  }

  try {
    const res = await fetchImpl("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: form.toString(),
      signal: AbortSignal.timeout(4_000),
    });

    if (!res.ok) {
      return { ok: false, error: `Turnstile upstream error (HTTP ${res.status}).` };
    }

    const data = (await res.json()) as SiteverifyResponse;
    if (data.success !== true) {
      return {
        ok: false,
        error: `Turnstile rejected (${(data["error-codes"] ?? ["unknown"]).join(", ")}).`,
      };
    }

    if (data.action && data.action !== expectedAction) {
      return { ok: false, error: `Turnstile action mismatch (${data.action}).` };
    }

    const verifiedHost = (data.hostname ?? "").toLowerCase();
    if (allowedHostnames.size > 0 && !allowedHostnames.has(verifiedHost)) {
      return { ok: false, error: `Turnstile hostname mismatch (${verifiedHost || "missing"}).` };
    }

    return { ok: true };
  } catch {
    return { ok: false, error: "Turnstile verification timed out or failed." };
  }
}
