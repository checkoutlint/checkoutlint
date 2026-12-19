import { sanitizeSnippet } from "@checkoutlint/shared";
import type { CheckResult } from "@checkoutlint/shared";
import type { SafeFetchResult } from "../security/safe-fetch.js";
import { detectPrivateJwkLeak, detectSecretStrings } from "../security/secret-redactor.js";
import { buildFixRecommendation } from "../scoring/fix-registry.js";

/**
 * Pillar 2 — Cross-Protocol Agentic Commerce (Track B — 50 points total):
 * Google UCP/AP2, OpenAI/Stripe ACP, A2A v1.0, MCP/WebMCP, RFC 9421 / x402,
 * plus honest `not_passively_verifiable` transparency for Visa TAP & Mastercard Agent Pay.
 */

const DATE_VERSION_RE = /^\d{4}-\d{2}-\d{2}$/;

function safeParseJson(res: SafeFetchResult | null): { ok: boolean; data: unknown; isHtml: boolean } {
  if (!res || res.telemetry.statusCode !== 200) return { ok: false, data: null, isHtml: false };
  const ct = (res.headers["content-type"] ?? "").toLowerCase();
  const trimmed = res.bodyText.trim();
  if (ct.includes("text/html") || /^<!doctype\s+html|^<html\b/i.test(trimmed)) {
    return { ok: false, data: null, isHtml: true };
  }
  try {
    return { ok: true, data: JSON.parse(trimmed), isHtml: false };
  } catch {
    return { ok: false, data: null, isHtml: false };
  }
}

export interface Pillar2Evaluation {
  checks: CheckResult[];
  ucpVersion: string | null;
  ucpValid: boolean;
  ucpAp2Mandate: boolean;
  acpVersion: string | null;
  acpValid: boolean;
  acpTransports: Array<"rest" | "mcp">;
  a2aVersion: "1.0" | "0.x_legacy" | null;
  mcpDiscovered: boolean;
  rfc9421Directory: boolean;
  x402Detected: boolean;
  securityAlerts: string[];
}

export function evaluatePillar2Checks(params: {
  hostname: string;
  ucpRes: SafeFetchResult;
  acpRes: SafeFetchResult;
  a2aRes: SafeFetchResult;
  rfc9421Res: SafeFetchResult | null;
  mcpCardRes: SafeFetchResult | null;
  httpsRes: SafeFetchResult;
  webMcpHintDetected: boolean;
}): Pillar2Evaluation {
  const { hostname, ucpRes, acpRes, a2aRes, rfc9421Res, mcpCardRes, httpsRes, webMcpHintDetected } = params;
  const securityAlerts: string[] = [];

  // --- 1. Inspect Google UCP (/.well-known/ucp) ---
  const ucpParsed = safeParseJson(ucpRes);
  let ucpVersion: string | null = null;
  let ucpValid = false;
  let ucpPartial = false;
  let ucpAp2Mandate = false;
  let ucpHasMcp = false;
  let ucpHasSigningKeys = false;

  if (ucpParsed.ok && ucpParsed.data && typeof ucpParsed.data === "object" && !Array.isArray(ucpParsed.data)) {
    const root = ucpParsed.data as Record<string, unknown>;
    const ucp = root["ucp"] as Record<string, unknown> | undefined;
    if (ucp && typeof ucp === "object") {
      ucpPartial = true;
      if (typeof ucp["version"] === "string" && DATE_VERSION_RE.test(ucp["version"])) {
        ucpVersion = ucp["version"];
      }

      const services = ucp["services"];
      let hasValidService = false;
      if (services && typeof services === "object") {
        for (const entries of Object.values(services as Record<string, unknown>)) {
          if (Array.isArray(entries)) {
            for (const item of entries) {
              if (item && typeof item === "object") {
                const s = item as Record<string, unknown>;
                if (typeof s["transport"] === "string") {
                  if (s["transport"] === "mcp") ucpHasMcp = true;
                  if (["rest", "mcp", "a2a", "embedded"].includes(s["transport"])) {
                    hasValidService = true;
                  }
                }
              }
            }
          }
        }
      }

      const capabilities = ucp["capabilities"] as Record<string, unknown> | undefined;
      if (capabilities && typeof capabilities === "object") {
        if ("dev.ucp.common.payment.ap2_mandate" in capabilities || "dev.ucp.shopping.ap2_mandate" in capabilities) {
          ucpAp2Mandate = true;
        }
      }

      // Check signing_keys JWK leak guard (zero tolerance for private key fields!)
      if (Array.isArray(root["signing_keys"]) && root["signing_keys"].length > 0) {
        ucpHasSigningKeys = true;
        const leaked = detectPrivateJwkLeak(root["signing_keys"]);
        if (leaked.length > 0) {
          securityAlerts.push(`PRIVATE_JWK_LEAK_IN_UCP:${leaked.join(",")}`);
        }
      }

      if (ucpVersion && hasValidService) {
        ucpValid = true;
      }
    }
  }

  // --- 2. Inspect OpenAI / Stripe ACP (/.well-known/acp.json) ---
  const acpParsed = safeParseJson(acpRes);
  let acpVersion: string | null = null;
  let acpValid = false;
  let acpPartial = false;
  const acpTransports: Array<"rest" | "mcp"> = [];

  if (acpParsed.ok && acpParsed.data && typeof acpParsed.data === "object" && !Array.isArray(acpParsed.data)) {
    const root = acpParsed.data as Record<string, unknown>;
    const leakedSecrets = detectSecretStrings(acpRes.bodyText);
    if (leakedSecrets.length > 0) {
      securityAlerts.push(`SECRET_KEY_IN_ACP:${leakedSecrets.join(",")}`);
    }

    const proto = root["protocol"] as Record<string, unknown> | undefined;
    if (proto && typeof proto === "object" && proto["name"] === "acp") {
      acpPartial = true;
      if (typeof proto["version"] === "string" && DATE_VERSION_RE.test(proto["version"])) {
        acpVersion = proto["version"];
      }
      const apiBase = typeof root["api_base_url"] === "string" && root["api_base_url"].startsWith("https://");
      const rawTransports = Array.isArray(root["transports"]) ? root["transports"] : [];
      for (const t of rawTransports) {
        if (t === "rest" || t === "mcp") acpTransports.push(t);
      }
      const caps = root["capabilities"] as Record<string, unknown> | undefined;
      const hasServices = Array.isArray(caps?.["services"]) && caps["services"].length > 0;

      if (acpVersion && apiBase && acpTransports.length > 0 && hasServices) {
        acpValid = true;
      }
    }
  }

  // --- Check P2_AGENTIC_CHECKOUT_CORE (24 pts — UCP OR ACP, no double jeopardy!) ---
  const coreScore = ucpValid || acpValid ? 24 : ucpPartial || acpPartial ? 12 : 0;
  const checkoutCoreCheck: CheckResult = {
    id: "P2_AGENTIC_CHECKOUT_CORE",
    pillar: "pillar_2_agentic_protocols",
    track: "track_b_agentic_readiness",
    title: "Primary Agentic Checkout Protocol (Google UCP or OpenAI/Stripe ACP)",
    status: coreScore === 24 ? "pass" : coreScore > 0 ? "warn" : "info",
    severity: "info",
    score: coreScore,
    maxScore: 24,
    summary:
      ucpValid && acpValid
        ? `Both Google UCP (${ucpVersion}) and OpenAI/Stripe ACP (${acpVersion}) manifests validated.`
        : ucpValid
          ? `Google UCP manifest validated at /.well-known/ucp (version ${ucpVersion}).`
          : acpValid
            ? `OpenAI/Stripe ACP manifest validated at /.well-known/acp.json (version ${acpVersion}).`
            : coreScore === 12
              ? "Partial UCP or ACP JSON file observed with incomplete schema fields."
              : "No /.well-known/ucp or /.well-known/acp.json manifest observed at scan time.",
    details:
      "Publishing either Google UCP (/.well-known/ucp) or OpenAI/Stripe ACP (/.well-known/acp.json) earns full primary agentic checkout credit without double-jeopardy.",
    evidence: [
      { label: "Google UCP", value: `HTTP ${ucpRes.telemetry.statusCode ?? "error"}${ucpVersion ? ` (v${ucpVersion})` : ""}`, url: ucpRes.telemetry.url },
      { label: "Stripe/OpenAI ACP", value: `HTTP ${acpRes.telemetry.statusCode ?? "error"}${acpVersion ? ` (v${acpVersion})` : ""}`, url: acpRes.telemetry.url },
    ],
    remediation: coreScore < 24 ? buildFixRecommendation("FIX_GOOGLE_UCP_MANIFEST", hostname, 24 - coreScore) : undefined,
  };

  // --- Check P2_AGENTIC_MULTI_PROTOCOL (8 pts — BOTH UCP AND ACP) ---
  const multiScore = ucpValid && acpValid ? 8 : 0;
  const multiProtocolCheck: CheckResult = {
    id: "P2_AGENTIC_MULTI_PROTOCOL",
    pillar: "pillar_2_agentic_protocols",
    track: "track_b_agentic_readiness",
    title: "Cross-Protocol Commerce Interoperability (UCP + ACP)",
    status: multiScore === 8 ? "pass" : "info",
    severity: "info",
    score: multiScore,
    maxScore: 8,
    summary:
      multiScore === 8
        ? "Cross-ecosystem discovery active across both Google UCP and OpenAI/Stripe ACP."
        : "Store does not yet expose both UCP and ACP discovery manifests simultaneously.",
    details:
      "Supporting both UCP and ACP allows shopping agents across Google AI Mode and ChatGPT/Stripe ecosystems to discover checkout endpoints cleanly.",
    evidence: [
      { label: "UCP Valid", value: String(ucpValid) },
      { label: "ACP Valid", value: String(acpValid) },
    ],
    remediation: multiScore === 0 ? buildFixRecommendation("FIX_STRIPE_OPENAI_ACP_MANIFEST", hostname, 8) : undefined,
  };

  // --- Check P2_AGENTIC_TRUST_MANDATES (6 pts — AP2 / Dual Transports / RFC 9421 / x402) ---
  const rfcParsed = safeParseJson(rfc9421Res);
  const rfc9421Directory = Boolean(
    rfcParsed.ok &&
      rfcParsed.data &&
      typeof rfcParsed.data === "object" &&
      Array.isArray((rfcParsed.data as Record<string, unknown>)["keys"])
  );

  const hasSigHeader = Boolean(
    httpsRes.headers["accept-signature"] ||
      httpsRes.headers["signature-input"] ||
      ucpRes.headers["accept-signature"] ||
      acpRes.headers["accept-signature"]
  );
  const x402Detected = Boolean(
    httpsRes.telemetry.statusCode === 402 ||
      ucpRes.telemetry.statusCode === 402 ||
      acpRes.telemetry.statusCode === 402 ||
      httpsRes.headers["payment-required"]
  );

  const hasSecretLeak = securityAlerts.length > 0;
  const hasTrustSignal =
    (ucpAp2Mandate && ucpHasSigningKeys) ||
    (acpValid && acpTransports.includes("rest") && acpTransports.includes("mcp")) ||
    rfc9421Directory ||
    hasSigHeader ||
    x402Detected;

  const trustScore = hasSecretLeak ? 0 : hasTrustSignal ? 6 : 0;
  const trustCheck: CheckResult = {
    id: "P2_AGENTIC_TRUST_MANDATES",
    pillar: "pillar_2_agentic_protocols",
    track: "track_b_agentic_readiness",
    title: "Cryptographic Mandates, RFC 9421 & Machine Payment Signals",
    status: hasSecretLeak ? "fail" : trustScore === 6 ? "pass" : "info",
    severity: hasSecretLeak ? "critical" : "info",
    score: trustScore,
    maxScore: 6,
    summary: hasSecretLeak
      ? `Critical key-hygiene observation: sensitive private key or secret pattern detected in public manifest (${securityAlerts.join(", ")}).`
      : trustScore === 6
        ? "Machine-verifiable trust or cryptographic mandate declaration observed."
        : "No AP2 mandate, RFC 9421 key directory, or x402 header observed passively.",
    details: hasSecretLeak
      ? "Public discovery endpoints must expose public keys only (never JWK 'd'/'p'/'q' parameters or live API secret keys). Rotate exposed credentials immediately."
      : "Evaluates public AP2 mandate extensions, public signing_keys, RFC 9421 HTTP Message Signatures directories, and HTTP 402 payment signaling.",
    evidence: [
      { label: "AP2 Mandate Extension", value: ucpAp2Mandate ? "Detected in UCP" : "Not observed" },
      { label: "RFC 9421 Key Directory", value: rfc9421Directory ? "Valid JWKS directory" : `HTTP ${rfc9421Res?.telemetry.statusCode ?? "skipped"}` },
      { label: "x402 Payment Signal", value: x402Detected ? "Observed" : "Not observed" },
    ],
  };

  // --- Honest Non-Passively-Verifiable Network Checks (0 pts deducted!) ---
  const networkTransparencyCheck: CheckResult = {
    id: "P2_PAYMENT_NETWORK_AGENT_PROTOCOLS",
    pillar: "pillar_2_agentic_protocols",
    track: "track_b_agentic_readiness",
    title: "Visa Trusted Agent Protocol (TAP) & Mastercard Agent Pay",
    status: "not_passively_verifiable",
    severity: "info",
    score: 0,
    maxScore: 0,
    summary: "Not passively verifiable from unauthenticated public HTTP requests (0 points deducted).",
    details:
      "Visa TAP authenticates outbound signed requests from Visa-registered agents at the merchant WAF, and Mastercard Agent Pay operates via issuer/PSP back-channel tokenized authorization rails. Neither can be truthfully verified via passive external probes.",
    evidence: [
      { label: "Visa TAP", value: "Requires merchant opt-in / WAF log verification (0 pts deducted)" },
      { label: "Mastercard Agent Pay", value: "Requires PSP / acquiring sandbox verification (0 pts deducted)" },
    ],
  };

  // --- 3. Inspect A2A Agent Card (/.well-known/agent-card.json) (8 pts) ---
  const a2aParsed = safeParseJson(a2aRes);
  let a2aVersion: "1.0" | "0.x_legacy" | null = null;
  let a2aScore = 0;

  if (a2aParsed.ok && a2aParsed.data && typeof a2aParsed.data === "object" && !Array.isArray(a2aParsed.data)) {
    const card = a2aParsed.data as Record<string, unknown>;
    const hasCore = typeof card["name"] === "string" && typeof card["description"] === "string" && Array.isArray(card["skills"]);
    if (hasCore && Array.isArray(card["supportedInterfaces"]) && card["supportedInterfaces"].length > 0) {
      a2aVersion = "1.0";
      a2aScore = 8;
    } else if (hasCore && typeof card["url"] === "string") {
      a2aVersion = "0.x_legacy";
      a2aScore = 5;
    }
  }

  const a2aCheck: CheckResult = {
    id: "P2_A2A_AGENT_CARD",
    pillar: "pillar_2_agentic_protocols",
    track: "track_b_agentic_readiness",
    title: "A2A Agent Card (/.well-known/agent-card.json)",
    status: a2aScore === 8 ? "pass" : a2aScore === 5 ? "warn" : "info",
    severity: "info",
    score: a2aScore,
    maxScore: 8,
    summary:
      a2aVersion === "1.0"
        ? "Valid A2A v1.0 Agent Card observed (supportedInterfaces & skills present)."
        : a2aVersion === "0.x_legacy"
          ? "Legacy A2A v0.x Agent Card observed (uses root 'url' instead of v1.0 'supportedInterfaces')."
          : `No A2A Agent Card observed at /.well-known/agent-card.json (HTTP ${a2aRes.telemetry.statusCode ?? "error"}).`,
    details:
      "A2A v1.0 Agent Cards advertise agent identity, capabilities, input/output modes, and skills at /.well-known/agent-card.json.",
    evidence: [
      { label: "A2A Endpoint", value: `HTTP ${a2aRes.telemetry.statusCode ?? "error"}`, url: a2aRes.telemetry.url },
      { label: "Detected Schema", value: a2aVersion ?? "Not present" },
    ],
  };

  // --- 4. MCP & WebMCP Discovery (4 pts) ---
  const mcpCardParsed = safeParseJson(mcpCardRes);
  const hasMcpWellKnown = Boolean(mcpCardParsed.ok && mcpCardParsed.data && typeof mcpCardParsed.data === "object");
  const mcpDiscovered = ucpHasMcp || acpTransports.includes("mcp") || hasMcpWellKnown;
  const mcpScore = mcpDiscovered || webMcpHintDetected ? 4 : 0;

  const mcpCheck: CheckResult = {
    id: "P2_MCP_WEBMCP_DISCOVERY",
    pillar: "pillar_2_agentic_protocols",
    track: "track_b_agentic_readiness",
    title: "MCP Server & WebMCP Tool Discovery",
    status: mcpScore === 4 ? "pass" : "info",
    severity: "info",
    score: mcpScore,
    maxScore: 4,
    summary: mcpDiscovered
      ? "MCP server transport or /.well-known/mcp/server-card.json manifest detected."
      : webMcpHintDetected
        ? "Declarative WebMCP HTML attributes detected (passive HTML check)."
        : "No MCP transport declaration or passive WebMCP HTML hint observed.",
    details:
      "Detects MCP transports advertised in UCP/ACP manifests, /.well-known/mcp/server-card.json, or declarative HTML WebMCP hints. Runtime JS calls to navigator.modelContext.registerTool() are outside passive HTML inspection.",
    evidence: [
      { label: "Protocol-Embedded MCP", value: ucpHasMcp || acpTransports.includes("mcp") ? "Detected" : "Absent" },
      { label: "MCP Server Card", value: hasMcpWellKnown ? "Valid JSON" : `HTTP ${mcpCardRes?.telemetry.statusCode ?? "skipped"}` },
      { label: "Passive WebMCP HTML", value: webMcpHintDetected ? sanitizeSnippet("Declarative hint found", 80) : "Absent (passive HTML only)" },
    ],
  };

  return {
    checks: [checkoutCoreCheck, multiProtocolCheck, trustCheck, networkTransparencyCheck, a2aCheck, mcpCheck],
    ucpVersion,
    ucpValid,
    ucpAp2Mandate,
    acpVersion,
    acpValid,
    acpTransports,
    a2aVersion,
    mcpDiscovered,
    rfc9421Directory,
    x402Detected,
    securityAlerts,
  };
}
