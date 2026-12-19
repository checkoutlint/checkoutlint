/**
 * W3C CSP Level 3 & RFC 8941 Permissions-Policy Payment Safety Parsers (Protocol Spec 02 §2 P1).
 */

export type CspMap = Map<string, string[]>;

export function parseCspHeader(headerValue: string | undefined): CspMap | null {
  if (!headerValue || !headerValue.trim()) return null;
  const map: CspMap = new Map();
  const directives = headerValue.split(";");
  for (const part of directives) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const tokens = trimmed.split(/\s+/);
    const name = tokens[0]?.toLowerCase();
    if (!name) continue;
    // Per CSP3, duplicate directive names are ignored after the first
    if (!map.has(name)) {
      map.set(name, tokens.slice(1).map((t) => t.toLowerCase()));
    }
  }
  return map.size > 0 ? map : null;
}

export function getEffectiveDirective(csp: CspMap, directive: "script-src" | "frame-src" | "connect-src" | "worker-src"): string[] | null {
  if (directive === "script-src") {
    return csp.get("script-src") ?? csp.get("default-src") ?? null;
  }
  if (directive === "frame-src") {
    return csp.get("frame-src") ?? csp.get("child-src") ?? csp.get("default-src") ?? null;
  }
  if (directive === "connect-src") {
    return csp.get("connect-src") ?? csp.get("default-src") ?? null;
  }
  return csp.get("worker-src") ?? csp.get("child-src") ?? csp.get("script-src") ?? csp.get("default-src") ?? null;
}

export function cspAllowsOrigin(sources: string[] | null, targetOrigin: string): boolean {
  // If neither specific directive nor default-src exists, CSP does not restrict this resource
  if (!sources) return true;
  if (sources.includes("'none'")) return false;
  if (sources.includes("*") || sources.includes("https:")) return true;

  const target = targetOrigin.toLowerCase();
  if (target === "blob:") {
    return sources.includes("blob:");
  }

  let targetHost: string;
  try {
    targetHost = new URL(target).hostname.toLowerCase();
  } catch {
    return false;
  }

  for (const src of sources) {
    const clean = src.replace(/\/+$/, "");
    if (clean === target || clean === `https://${targetHost}` || clean === targetHost) return true;
    // Wildcard subdomain matching: https://*.stripe.com or *.stripe.com
    const wild = clean.replace(/^https?:\/\//, "");
    if (wild.startsWith("*.")) {
      const base = wild.slice(2);
      if (targetHost === base || targetHost.endsWith(`.${base}`)) return true;
    }
  }
  return false;
}

export interface PermissionsPolicyPaymentEval {
  state: "explicit_allow" | "implicit_default" | "explicit_blocked";
  rawDirective: string | null;
}

/**
 * Parses RFC 8941 `Permissions-Policy` header for the `payment` directive.
 */
export function parsePermissionsPolicyPayment(headerValue: string | undefined): PermissionsPolicyPaymentEval {
  if (!headerValue || !headerValue.trim()) {
    return { state: "implicit_default", rawDirective: null };
  }
  const match = /(?:^|,)\s*payment\s*=\s*(\*|\([^)]*\))/i.exec(headerValue);
  if (!match) {
    return { state: "implicit_default", rawDirective: null };
  }
  const rawDirective = `payment=${match[1]}`;
  const val = match[1]!.trim();
  if (val === "()") {
    return { state: "explicit_blocked", rawDirective };
  }
  return { state: "explicit_allow", rawDirective };
}
