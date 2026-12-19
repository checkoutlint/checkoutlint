import { BRAND } from "@checkoutlint/shared";

export async function GET(): Promise<Response> {
  const body = `# ${BRAND.name} — Complete Technical Reference (Rubric v${BRAND.rubricVersion})

> Neutral 1-click public protocol readiness utility for web checkouts, digital wallets, and cross-protocol agentic commerce.

## Scoring Model (Dual-Track Rubric v${BRAND.rubricVersion})

- **Combined Score:** \`round(0.65 * Track A + 0.35 * Track B)\`
- **Edge WAF Neutrality:** When an origin returns an edge WAF challenge (HTTP 403/429/503 challenge signature), scanning halts immediately with zero bypass attempts and displays \`N/A — Edge WAF Active (Not Evaluated)\` (never F).
- **Track A (Live Checkout & Digital Wallet Hygiene — 100 pts, 65% weight):**
  1. \`P1_APPLE_PAY_DOMAIN\` (25 pts): \`/.well-known/apple-developer-merchantid-domain-association\` direct HTTP 200, zero redirects, valid hex-JSON payload, apex/www sibling parity.
  2. \`P1_HTTPS_TLS_HSTS\` (20 pts): HTTPS reachability, HTTP -> HTTPS 301/308 redirect, HSTS (\`max-age >= 31536000\`).
  3. \`P1_CSP_PAYMENT_SAFETY\` (10 pts): Payment-safe \`Content-Security-Policy\` headers without blocking wallet/3DS2 origins.
  4. \`P1_PERMISSIONS_POLICY_PAYMENT\` (10 pts): Non-restrictive \`Permissions-Policy: payment\` header.
  5. \`P1_STRUCTURED_COMMERCE_SCHEMA\` (25 pts): Schema.org JSON-LD (\`Organization\`, \`Product\`, \`Offer\`, price/currency, availability, \`MerchantReturnPolicy\`, \`OfferShippingDetails\`).
  6. \`P1_STOREFRONT_SSR_HEALTH\` (10 pts): Non-empty server-rendered storefront HTML readable by crawlers and shopping agents.
- **Track B (Cross-Protocol Agentic Commerce & AI Crawlers — 100 pts, 35% weight):**
  1. \`P2_GOOGLE_UCP_AP2\` (24 pts): \`/.well-known/ucp\` manifest + capabilities + AP2 payment mandate extension.
  2. \`P2_STRIPE_OPENAI_ACP\` (20 pts): \`/.well-known/acp.json\` manifest + REST/MCP transport declarations.
  3. \`P2_A2A_AGENT_CARD\` (10 pts): \`/.well-known/agent-card.json\` (A2A v1.0).
  4. \`P2_MCP_WEBMCP_SIGNALS\` (4 pts): \`/.well-known/mcp/server-card.json\` or WebMCP declarative hints.
  5. \`P2_AGENT_AUTH_RFC9421_X402\` (2 pts): \`/.well-known/http-message-signatures-directory\` or \`Payment-Required\` (x402).
  6. \`P3_AI_SEARCH_CRAWLERS\` (22 pts): RFC 9309 Two-Bucket matrix. Only live AI search/shopping bots are scored; blocking AI model training bots incurs **0 pts penalty**.
  7. \`P3_LLMS_TXT\` (10 pts): Valid Markdown \`/llms.txt\` and \`/llms-full.txt\`.
  8. \`P3_CONTENT_LICENSING_GOV\` (8 pts): Cloudflare \`Content-Signal\`, RSL 1.0, or W3C \`/.well-known/tdmrep.json\`.

## Honest Non-Verifiable Protocol Boundaries (0 pts deducted)

- **Visa Trusted Agent Protocol (TAP):** Requires outbound signed Visa-registered agent requests verified at the merchant WAF.
- **Mastercard Agent Pay:** Operates via issuer/PSP back-channel tokenized authorization rails.
- **WebMCP Runtime JS:** Runtime \`navigator.modelContext.registerTool()\` registration requires headless JS execution.

## Ethical Scanning & Zero-PII Architecture

- Bot User-Agent: \`${BRAND.botUserAgent}\`
- Strictly passive HTTP GET/HEAD on ports 80/443, <= 12 logical probes per scan, strict SSRF DNS-time IP/CIDR firewall.
- Free utility sets zero tracking cookies and persists zero raw user IP addresses.
- Instant self-service domain opt-out at ${BRAND.origin}/opt-out (returns HTTP 410 Gone).
`;

  return new Response(body, {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
