# CheckoutLint

[![npm version](https://img.shields.io/npm/v/checkoutlint.svg?color=06B6D4)](https://www.npmjs.com/package/checkoutlint)
[![CheckoutLint CI](https://github.com/checkoutlint/checkoutlint/actions/workflows/ci.yml/badge.svg)](https://github.com/checkoutlint/checkoutlint/actions/workflows/ci.yml)
[![CheckoutLint Live Utility](https://checkoutlint.dev/api/badge/checkoutlint.dev.svg)](https://checkoutlint.dev)
[![License: MIT](https://img.shields.io/badge/License-MIT-10B981.svg)](./LICENSE)

**Neutral, passive 1-click protocol readiness linter for web checkouts, digital wallets, and cross-protocol agentic commerce (`Rubric v2026.4`).**

Live utility: **[https://checkoutlint.dev](https://checkoutlint.dev)** · Public API & MCP: **[https://api.checkoutlint.dev](https://api.checkoutlint.dev)** · npm CLI: **[`npx checkoutlint`](https://www.npmjs.com/package/checkoutlint)**

![CheckoutLint State of Web Checkouts & Agentic Commerce — 470 Global Brands](./docs/launch-assets/checkoutlint-470-brands-benchmark-2026.png)

---

## Why CheckoutLint Exists

In late 2026, e-commerce teams face two simultaneous protocol problems with no neutral diagnostic tool:
1. **Silent Checkout & Wallet Regressions Today (Track A — 65%):** One CDN redirect rule or WAF skip-rule mistake on `/.well-known/apple-developer-merchantid-domain-association`, a restrictive `Content-Security-Policy` blocking `hooks.stripe.com` 3DS2 frames, or `Permissions-Policy: payment=()` silently degrades express checkout conversion.
2. **Fragmented Cross-Protocol Agentic Commerce (Track B — 35%):** Google **UCP / AP2** (`/.well-known/ucp`), OpenAI & Stripe **ACP** (`/.well-known/acp.json`), **A2A v1.0** (`/.well-known/agent-card.json`), **MCP**, **RFC 9309 Two-Bucket AI Shopping Crawlers**, **`/llms.txt`**, Cloudflare **`Content-Signal`**, **RSL 1.0**, and W3C **`tdmrep.json`**—with no vendor-neutral validator auditing all of them side by side.

### Empirical Global Benchmark (470 Curated Global Brands, Dec 2026)

Auditing **470** major commercial storefronts under open Rubric `v2026.4` ([live index](https://checkoutlint.dev/leaderboard) · [vertical & platform cohorts](https://checkoutlint.dev/leaderboard/shopify) · [CC-BY-4.0 dataset](https://checkoutlint.dev/reports/state-of-agentic-commerce-2027)):

| Metric | Live Observed Result |
| :--- | :---: |
| **Total Curated Brands Audited** | **470** (232 evaluated · 238 Edge WAF `N/A`) |
| **Edge WAF Active (`N/A` — Never Scored `F`)** | **50.6%** (238 / 470) — *The Agentic WAF Paradox* |
| **Average Combined Score (Evaluated)** | **55.5 / 100** (`Track A: 63.2` · `Track B: 41.0`) |
| **Apple Pay `.well-known` Valid (Zero Redirects)** | **52.0%** (121 / 232 evaluated) |
| **Google UCP (`/.well-known/ucp`) Live** | **34.0%** (80 / 232 evaluated) |
| **OpenAI / Stripe ACP (`/.well-known/acp.json`) Live** | **0.0%** (0 / 232 evaluated) |
| **`/llms.txt` Structured Directory Valid** | **20.0%** (47 / 232 evaluated) |
| **AI Search Crawlers Allowed (`robots.txt`)** | **99.0%** (229 / 232 evaluated) |
| **Top Overall Storefront** | **`spanx.com` — `A- (85/100)`** (`Track A: 94`, `Track B: 68`) |

---

## Quick Start (CLI & GitHub Action)

```bash
# Run a 6-second passive audit (<= 12 GET/HEAD probes, zero login)
npx checkoutlint check allbirds.com

# Enforce Checkout & Apple Pay thresholds in CI/CD + Markdown PR summary
npx checkoutlint check yourstore.com --min-track-a 80 --fail-on-apple-pay --markdown

# Output a copy-paste Cursor / Claude Code fix prompt directly to stdout
npx checkoutlint prompt yourstore.com
```

### Read-Only MCP Server (Cursor / Claude Code / Gemini CLI)

```json
{
  "mcpServers": {
    "checkoutlint": {
      "url": "https://checkoutlint.dev/api/v1/mcp"
    }
  }
}
```

---

## Core Engineering & Neutrality Principles

- **100% Passive & Ethical:** Strictly unauthenticated HTTP `GET`/`HEAD` on ports 80/443 (`<= 12` probes, DNS-resolution-time SSRF firewall on every redirect hop).
- **Edge WAF Neutrality (`N/A`, never `F`):** If an origin returns an edge bot challenge (HTTP `403`/`429`/`503`), scanning halts immediately with zero bypass attempts and renders neutral **`N/A — Edge WAF Active`**.
- **Two-Bucket AI Bot Fairness:** Blocking AI model training bots (`GPTBot`, `ClaudeBot`, `Google-Extended`) incurs **0 points penalty**. Only live AI shopping/search retrieval bots are scored.
- **Radical Protocol Honesty:** Network-layer protocols (**Visa TAP**, **Mastercard Agent Pay**) and runtime JS (**WebMCP**) are explicitly displayed as **`Not Passively Verifiable (0 pts deducted)`**.
- **Zero-PII & Cookieless:** Free public scanning sets zero tracking cookies and persists zero raw IP addresses.
- **Zero Pay-to-Play:** We never sell score boosts or paid removals. Free instant domain opt-out (`HTTP 410 Gone`) is always available at [`/opt-out`](https://checkoutlint.dev/opt-out).

---

## Monorepo Architecture

```text
packages/shared/          # Canonical ScanResult schema, brand & legal copy constants
packages/scanner-core/    # Zero-dependency Web-standard passive protocol engine + SSRF firewall
packages/cli/             # `npx checkoutlint` terminal scorecard, CI gates & AI prompt generator
apps/scanner-worker/      # Cloudflare Worker API (D1, KV, Queues, MCP, dynamic SVG badges)
apps/web/                 # Next.js App Router (vinext on Cloudflare Workers), SSR reports & OG cards
.github/actions/          # Reusable CheckoutLint CI GitHub Action
```

## Development

```bash
npm install
npm run lint:legal   # Defamation-safe copy guardrail
npm test             # 24 unit & security tests (SSRF, rubric, Turnstile, SVG XSS, Paddle HMAC, AES-GCM, CLI)
npm run typecheck    # Strict TypeScript across all 5 packages
npm run build        # Build CLI + Next.js web app
npm run dev:web      # Local web app at http://localhost:3000
```
