import type { PillarId, TrackId } from "../schemas/scan-result.js";

/**
 * Single Source of Truth for CheckoutLint Dual-Track Rubric v2026.4.
 * Imported by:
 * - `@checkoutlint/scanner-core` (check metadata & scoring invariants)
 * - `apps/web/src/app/methodology/page.tsx`
 * - `apps/web/src/app/protocols/page.tsx`
 * - `apps/web/src/components/ReportView.tsx` & `FixDrawer.tsx`
 */

export interface RubricCheckSpec {
  id: string;
  track: TrackId;
  pillar: PillarId;
  title: string;
  maxPoints: number;
  scope: string;
  endpointPath: string;
}

export const RUBRIC_V2026_4 = {
  version: "2026.4" as const,
  weights: {
    trackA: 0.65,
    trackB: 0.35,
    pillar1OverallPct: 65,
    pillar2OverallPct: 17.5,
    pillar3OverallPct: 17.5,
  },
  trackA: [
    {
      id: "P1_APPLE_PAY_DOMAIN",
      track: "track_a_checkout_hygiene",
      pillar: "pillar_1_live_checkout",
      title: "Apple Pay Domain Association (/.well-known)",
      maxPoints: 25,
      scope: "Direct HTTP 200, 0 redirects, hex-JSON validity, apex/www sibling parity",
      endpointPath: "/.well-known/apple-developer-merchantid-domain-association",
    },
    {
      id: "P1_STRUCTURED_COMMERCE_SCHEMA",
      track: "track_a_checkout_hygiene",
      pillar: "pillar_1_live_checkout",
      title: "Structured Commerce Schema (JSON-LD)",
      maxPoints: 25,
      scope: "Organization, Product, Offer, price/currency, availability, ReturnPolicy, ShippingDetails",
      endpointPath: "/ (server-rendered JSON-LD)",
    },
    {
      id: "P1_HTTPS_TLS_HSTS",
      track: "track_a_checkout_hygiene",
      pillar: "pillar_1_live_checkout",
      title: "HTTPS Transport, Canonical Redirect & HSTS",
      maxPoints: 20,
      scope: "HTTPS reachability, HTTP -> HTTPS 301/308 redirect, HSTS max-age >= 1 year",
      endpointPath: "http:// & https://",
    },
    {
      id: "P1_CSP_PAYMENT_SAFETY",
      track: "track_a_checkout_hygiene",
      pillar: "pillar_1_live_checkout",
      title: "Payment-Safe Content Security Policy (CSP)",
      maxPoints: 10,
      scope: "Validates frame/script/connect compatibility with detected payment rails",
      endpointPath: "Content-Security-Policy header",
    },
    {
      id: "P1_PERMISSIONS_POLICY_PAYMENT",
      track: "track_a_checkout_hygiene",
      pillar: "pillar_1_live_checkout",
      title: "Permissions-Policy Payment Directive",
      maxPoints: 10,
      scope: "Verifies Permissions-Policy does not restrict payment=()",
      endpointPath: "Permissions-Policy header",
    },
    {
      id: "P1_STOREFRONT_SSR_HEALTH",
      track: "track_a_checkout_hygiene",
      pillar: "pillar_1_live_checkout",
      title: "Storefront Reachability & SSR Parseability",
      maxPoints: 10,
      scope: "Verifies server-rendered storefront HTML is readable without headless JS",
      endpointPath: "/ (canonical HTTPS HTML)",
    },
  ] satisfies RubricCheckSpec[],
  trackB: [
    // Pillar 2 — Cross-Protocol Agentic Commerce (50 pts of Track B = 17.5% overall)
    {
      id: "P2_AGENTIC_CHECKOUT_CORE",
      track: "track_b_agentic_readiness",
      pillar: "pillar_2_agentic_protocols",
      title: "Primary Agentic Checkout Protocol (Google UCP or OpenAI/Stripe ACP)",
      maxPoints: 24,
      scope: "Date-versioned /.well-known/ucp OR /.well-known/acp.json manifest (no double jeopardy)",
      endpointPath: "/.well-known/ucp or /.well-known/acp.json",
    },
    {
      id: "P2_AGENTIC_MULTI_PROTOCOL",
      track: "track_b_agentic_readiness",
      pillar: "pillar_2_agentic_protocols",
      title: "Cross-Protocol Commerce Interoperability (UCP + ACP)",
      maxPoints: 8,
      scope: "Simultaneous valid Google UCP and OpenAI/Stripe ACP discovery manifests",
      endpointPath: "/.well-known/ucp + /.well-known/acp.json",
    },
    {
      id: "P2_AGENTIC_TRUST_MANDATES",
      track: "track_b_agentic_readiness",
      pillar: "pillar_2_agentic_protocols",
      title: "Cryptographic Mandates, RFC 9421 & Machine Payment Signals",
      maxPoints: 6,
      scope: "AP2 mandate extensions, public signing_keys, RFC 9421 key directory, or HTTP 402/x402",
      endpointPath: "/.well-known/http-message-signatures-directory",
    },
    {
      id: "P2_A2A_AGENT_CARD",
      track: "track_b_agentic_readiness",
      pillar: "pillar_2_agentic_protocols",
      title: "A2A Agent Card (/.well-known/agent-card.json)",
      maxPoints: 8,
      scope: "Standard A2A v1.0 card with supportedInterfaces and declared skills",
      endpointPath: "/.well-known/agent-card.json",
    },
    {
      id: "P2_MCP_WEBMCP_DISCOVERY",
      track: "track_b_agentic_readiness",
      pillar: "pillar_2_agentic_protocols",
      title: "MCP Server & WebMCP Tool Discovery",
      maxPoints: 4,
      scope: "Protocol-embedded MCP transport, /.well-known/mcp/server-card.json, or passive WebMCP hints",
      endpointPath: "/.well-known/mcp/server-card.json",
    },
    // Pillar 3 — AI Bot Reachability, /llms.txt & Content Governance (50 pts of Track B = 17.5% overall)
    {
      id: "P3_ROBOTS_AI_CRAWLERS",
      track: "track_b_agentic_readiness",
      pillar: "pillar_3_ai_crawlers_licensing",
      title: "AI Search & Shopping Crawler Policy (robots.txt)",
      maxPoints: 22,
      scope: "RFC 9309 two-bucket evaluation: live AI search/shopping bots scored; model training opt-outs = 0 penalty",
      endpointPath: "/robots.txt",
    },
    {
      id: "P3_LIVE_WAF_REACHABILITY",
      track: "track_b_agentic_readiness",
      pillar: "pillar_3_ai_crawlers_licensing",
      title: "Live Programmatic Agent Reachability",
      maxPoints: 8,
      scope: "Unchallenged HTTP 200 reachability to honest passive discovery probes",
      endpointPath: "/ (canonical HTTPS root)",
    },
    {
      id: "P3_LLMS_TXT",
      track: "track_b_agentic_readiness",
      pillar: "pillar_3_ai_crawlers_licensing",
      title: "AI Storefront Directory (/llms.txt & /llms-full.txt)",
      maxPoints: 10,
      scope: "Valid Markdown H1 + blockquote summary + structured H2 catalog/policy links",
      endpointPath: "/llms.txt & /llms-full.txt",
    },
    {
      id: "P3_CONTENT_LICENSING_GOVERNANCE",
      track: "track_b_agentic_readiness",
      pillar: "pillar_3_ai_crawlers_licensing",
      title: "Machine-Readable Content Governance (Content-Signal / TDMRep / RSL 1.0)",
      maxPoints: 10,
      scope: "Cloudflare Content-Signal, W3C /.well-known/tdmrep.json, and RSL 1.0 licensing directives",
      endpointPath: "/robots.txt & /.well-known/tdmrep.json",
    },
  ] satisfies RubricCheckSpec[],
  nonVerifiableTransparency: [
    {
      id: "P2_PAYMENT_NETWORK_AGENT_PROTOCOLS",
      title: "Visa Trusted Agent Protocol (TAP) & Mastercard Agent Pay",
      maxPoints: 0,
      scope: "Issuer/WAF network rails — transparently marked Not Passively Verifiable (0 pts deducted)",
    },
  ],
} as const;

export function formatGuardrailReason(code: string | null | undefined): string | null {
  if (!code) return null;
  if (code === "TRACK_A_BELOW_50") {
    return "Readiness capped: Live Checkout & Wallet score is below 50/100";
  }
  if (code === "HTTPS_TRANSPORT_FAILED") {
    return "Readiness capped: HTTPS storefront transport did not succeed cleanly";
  }
  if (code === "EDGE_WAF_NEUTRALITY") {
    return "Edge WAF neutrality active: origin not numerically scored";
  }
  if (code.startsWith("SECURITY_ALERT:")) {
    return "Critical notice: Private key or credential pattern detected in public manifest";
  }
  return code.replaceAll("_", " ");
}

export function formatTrackPointsBadge(
  pointsRecoverable: number,
  track?: TrackId
): string {
  if (track === "track_a_checkout_hygiene") {
    const overall = Math.round(pointsRecoverable * 0.65 * 10) / 10;
    return `+${pointsRecoverable} Track A pts (+${overall} overall)`;
  }
  if (track === "track_b_agentic_readiness") {
    const overall = Math.round(pointsRecoverable * 0.35 * 10) / 10;
    return `+${pointsRecoverable} Track B pts (+${overall} overall)`;
  }
  return `+${pointsRecoverable} pts`;
}
