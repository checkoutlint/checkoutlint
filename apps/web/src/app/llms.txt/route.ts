import { BRAND } from "@checkoutlint/shared";

export async function GET(): Promise<Response> {
  const body = `# ${BRAND.name}

> Independent, passive, 1-click public protocol readiness utility for web checkouts, digital wallets, and cross-protocol agentic commerce (Rubric v${BRAND.rubricVersion}).

${BRAND.name} evaluates publicly reachable storefront endpoints in ~3-6 seconds using strictly passive HTTP GET/HEAD requests (<= 12 probes, zero authentication, zero WAF bypass) and outputs a reproducible Dual-Track Scorecard:
- **Track A (65% weight) — Live Checkout & Digital Wallet Hygiene:** Apple Pay \`/.well-known/apple-developer-merchantid-domain-association\`, HTTPS/TLS/HSTS, Payment-Safe Content-Security-Policy, \`Permissions-Policy: payment\`, Schema.org Commerce JSON-LD (\`Product\`, \`Offer\`, \`MerchantReturnPolicy\`, \`OfferShippingDetails\`, \`Organization\`), and SSR storefront health.
- **Track B (35% weight) — Cross-Protocol Agentic Commerce & AI Crawler Governance:** Google Universal Commerce Protocol (\`/.well-known/ucp\`) & AP2 mandates, OpenAI/Stripe Agentic Commerce Protocol (\`/.well-known/acp.json\`), A2A v1.0 Agent Card (\`/.well-known/agent-card.json\`), MCP/WebMCP signals, RFC 9421 Web Bot Auth / x402, RFC 9309 Two-Bucket AI Crawler Matrix (0 penalty for blocking training bots), \`/llms.txt\` & \`/llms-full.txt\`, Cloudflare \`Content-Signal\`, RSL 1.0, and W3C \`/.well-known/tdmrep.json\`.

## Core Tools & Documentation

- [Live 1-Click Readiness Scanner](${BRAND.origin}/): Test any public storefront domain or product URL with real-time streaming probes and free copy-paste fixes.
- [Open Scoring Methodology (Rubric v${BRAND.rubricVersion})](${BRAND.origin}/methodology): Transparent weights, grade cutoffs (A+ to F + neutral N/A — Edge WAF Active), and passive scope boundaries.
- [Global Storefront Adoption Leaderboard](${BRAND.origin}/leaderboard): Curated benchmark index of major storefronts across platforms and protocols.
- [State of Web Checkout & Agentic Commerce Dataset (CC-BY-4.0)](${BRAND.origin}/reports/state-of-agentic-commerce-2027): Open downloadable JSON & CSV benchmark dataset.
- [Protocol Reference Library](${BRAND.origin}/protocols): Technical specifications and schemas for Apple Pay, Google UCP/AP2, Stripe ACP, A2A v1.0, RSL 1.0, and llms.txt.
- [Checkout & Protocol Fix Guides](${BRAND.origin}/fixes): Copy-paste Cloudflare, Nginx, Vercel, and Shopify remediation templates.
- [REST API, CLI & MCP Server Docs](${BRAND.origin}/api-docs): Programmatic readiness checks via HTTP API, \`npx ${BRAND.cliPackage}\`, and read-only MCP tool \`check_store_readiness\`.
- [Embeddable SVG Readiness Badges](${BRAND.origin}/badges): Live vector readiness badges with Google-compliant \`rel="noopener nofollow"\` embed snippets.

- [Pricing & Pro Monitor Workspace](${BRAND.origin}/pricing): Free forever public scanner plus automated daily/6-hour regression monitoring and encrypted Slack/JSON alerts ([Sign In](${BRAND.origin}/login)).

## Ethics, Privacy & Compliance

- [Support & Contact Directory](${BRAND.origin}/support): Direct engineering, billing, privacy, abuse, and partnership contact channels for ${BRAND.legalEntity.name}.

- [${BRAND.botName} Crawler Policy](${BRAND.origin}/bot): Official User-Agent, passive request budget, and \`robots.txt\` opt-out instructions.
- [Self-Service Domain Opt-Out & Dispute Portal](${BRAND.origin}/opt-out): Free instant DNS TXT / \`/.well-known/\` domain exclusion (HTTP 410 Gone) and technical dispute submission.
- [Privacy Policy (Zero-PII Free Utility)](${BRAND.origin}/privacy): Zero tracking cookies and zero raw IP storage on free public scans.
- [Terms of Service & Acceptable Use](${BRAND.origin}/terms): Independent automated observations disclaimer and acceptable use boundaries.
`;

  return new Response(body, {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
