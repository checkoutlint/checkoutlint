import { computeSiblingHost, extractEtldPlusOne } from "./psl.js";

export interface NormalizedTarget {
  inputUrl: string;
  canonicalHost: string;
  etldPlusOne: string;
  siblingHost: string | null;
  scanPath: string;
  httpsUrl: string;
  httpUrl: string;
  isSensitiveTld: boolean;
}

export class DomainValidationError extends Error {
  readonly code:
    | "INVALID_INPUT"
    | "INVALID_SCHEME"
    | "CREDENTIALS_FORBIDDEN"
    | "PORT_FORBIDDEN"
    | "IP_LITERAL_FORBIDDEN"
    | "INVALID_HOSTNAME"
    | "BLOCKED_INTERNAL_HOST";

  constructor(code: DomainValidationError["code"], message: string) {
    super(message);
    this.name = "DomainValidationError";
    this.code = code;
  }
}

const HARD_BLOCKED_TLDS = new Set([
  "local", "localhost", "internal", "arpa", "onion", "corp", "lan",
  "home", "localdomain", "intranet", "private", "invalid", "test", "example",
]);

const HARD_BLOCKED_HOSTS = new Set([
  "localhost",
  "metadata.google.internal",
  "metadata",
  "instance-data",
  "ip6-localhost",
  "ip6-loopback",
]);

const SENSITIVE_SUFFIXES = [
  ".gov", ".mil", ".int", ".edu",
  ".gov.uk", ".gouv.fr", ".gov.ma", ".gov.au", ".gov.ca", ".gc.ca",
  ".gob.es", ".gov.de", ".bund.de", ".europa.eu", ".gov.sa", ".gov.ae", ".gov.in",
];

const LABEL_RE = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
const IPV4_RE = /^\d{1,3}(?:\.\d{1,3}){3}$/;
const PURE_INT_RE = /^\d+$/;

/**
 * 8-Step Strict Domain Normalization & Validation Pipeline (Systems Spec 04 §3.1).
 * Rejects raw IPs (including hex/octal/integer/IPv6), credentials, non-80/443 ports,
 * control characters, and internal/non-public TLDs BEFORE any DNS or HTTP activity.
 */
export function normalizeTarget(rawInput: string): NormalizedTarget {
  const trimmed = rawInput.trim();
  if (!trimmed || trimmed.length > 2048) {
    throw new DomainValidationError("INVALID_INPUT", "Domain or URL must be 1–2048 characters.");
  }
  if (/[\x00-\x1F\x7F\s]/.test(trimmed)) {
    throw new DomainValidationError("INVALID_INPUT", "Input contains forbidden whitespace or control characters.");
  }

  const hasScheme = /^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(trimmed);
  const parseable = hasScheme ? trimmed : `https://${trimmed}`;

  let parsed: URL;
  try {
    parsed = new URL(parseable);
  } catch {
    throw new DomainValidationError("INVALID_INPUT", "Could not parse input as a valid HTTP/HTTPS URL or domain.");
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new DomainValidationError("INVALID_SCHEME", `Unsupported scheme "${parsed.protocol}". Only http and https are allowed.`);
  }

  if (parsed.username !== "" || parsed.password !== "") {
    throw new DomainValidationError("CREDENTIALS_FORBIDDEN", "Embedded URL credentials are not permitted.");
  }

  if (parsed.port !== "" && parsed.port !== "80" && parsed.port !== "443") {
    throw new DomainValidationError("PORT_FORBIDDEN", `Non-standard port ":${parsed.port}" is not permitted. Only ports 80 and 443 are allowed.`);
  }

  // WHATWG URL converts Unicode IDNs to Punycode AND normalizes hex/octal/integer IPs to dotted-quad or bracketed IPv6.
  let host = parsed.hostname.toLowerCase();
  if (host.endsWith(".")) {
    host = host.slice(0, -1);
  }

  if (host.includes(":") || host.startsWith("[") || IPV4_RE.test(host) || PURE_INT_RE.test(host)) {
    throw new DomainValidationError("IP_LITERAL_FORBIDDEN", "Raw IP addresses are not permitted; provide a public hostname.");
  }

  if (host.length === 0 || host.length > 253 || !host.includes(".")) {
    throw new DomainValidationError("INVALID_HOSTNAME", "Hostname must be a valid public domain with at least two labels.");
  }

  const labels = host.split(".");
  for (const label of labels) {
    if (!LABEL_RE.test(label)) {
      throw new DomainValidationError("INVALID_HOSTNAME", `Invalid RFC 1035 hostname label "${label}".`);
    }
  }

  const tld = labels[labels.length - 1] ?? "";
  if (HARD_BLOCKED_HOSTS.has(host) || HARD_BLOCKED_TLDS.has(tld)) {
    throw new DomainValidationError("BLOCKED_INTERNAL_HOST", `Internal or reserved hostname "${host}" is blocked.`);
  }

  // Sanitize path (preserve product path if explicitly provided, strip fragments)
  let scanPath = parsed.pathname || "/";
  if (!scanPath.startsWith("/")) scanPath = `/${scanPath}`;
  if (parsed.search && scanPath !== "/") {
    // Keep harmless query only on non-root product paths if <= 256 chars
    if (parsed.search.length <= 256) {
      scanPath = `${scanPath}${parsed.search}`;
    }
  }

  const etldPlusOne = extractEtldPlusOne(host);
  const siblingHost = computeSiblingHost(host, etldPlusOne);
  const isSensitiveTld = SENSITIVE_SUFFIXES.some((suffix) => host.endsWith(suffix));

  return {
    inputUrl: rawInput,
    canonicalHost: host,
    etldPlusOne,
    siblingHost,
    scanPath,
    httpsUrl: `https://${host}${scanPath}`,
    httpUrl: `http://${host}/`,
    isSensitiveTld,
  };
}
