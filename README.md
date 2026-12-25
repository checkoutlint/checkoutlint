# CheckoutLint

[![npm version](https://img.shields.io/npm/v/checkoutlint.svg?color=06B6D4)](https://www.npmjs.com/package/checkoutlint)
[![GitHub Marketplace](https://img.shields.io/badge/Marketplace-CheckoutLint%20Readiness%20Gate-2563EB?logo=github)](https://github.com/marketplace/actions/checkoutlint-readiness-gate)
[![TensorBlock MCP Index](https://img.shields.io/badge/MCP_Index-TensorBlock-0EA5E9)](https://tensorblock.co/mcp/servers/github-checkoutlint-checkoutlint-7fdede88)
[![CheckoutLint CI](https://github.com/checkoutlint/checkoutlint/actions/workflows/ci.yml/badge.svg)](https://github.com/checkoutlint/checkoutlint/actions/workflows/ci.yml)
[![Spanx Live Readiness](https://checkoutlint.dev/api/badge/spanx.com.svg)](https://checkoutlint.dev/report/spanx.com)
[![License: MIT](https://img.shields.io/badge/License-MIT-10B981.svg)](./LICENSE)

**Catch silent Apple Pay `.well-known`, Payment CSP, and agentic commerce regressions in 3 seconds + CI/CD — zero checkout JS scripts, open Rubric `v2026.4`.**

Live Scanner: **[https://checkoutlint.dev](https://checkoutlint.dev)** · Live Index (452 Storefronts): **[`/leaderboard`](https://checkoutlint.dev/leaderboard)** · Pro Monitor: **[`/pricing`](https://checkoutlint.dev/pricing)** · npm CLI: **[`npx checkoutlint`](https://www.npmjs.com/package/checkoutlint)**

![CheckoutLint State of Web Checkouts & Agentic Commerce — Global Benchmark](./docs/launch-assets/checkoutlint-470-brands-benchmark-2026.png)

---

## Why CheckoutLint Exists

One Cloudflare redirect rule, Managed WAF change, or headless theme deploy can silently disrupt `/.well-known/apple-developer-merchantid-domain-association` or Payment CSP and drop Safari express checkout overnight—without triggering a single build failure.

CheckoutLint audits both today's revenue-critical checkout stack and tomorrow's cross-protocol agentic commerce stack in one neutral, passive 3-second scan (`<= 12` HTTP `GET`/`HEAD` probes, zero checkout JS scripts, zero login):

1. **Track A — Live Checkout & Digital Wallet Hygiene (`65%` weight):** Apple Pay `/.well-known/apple-developer-merchantid-domain-association` (direct HTTP 200, zero redirects, hex-JSON payload, apex/`www` parity), HTTPS/TLS/HSTS, Payment-Safe `Content-Security-Policy`, `Permissions-Policy: payment`, Schema.org `Offer` / `MerchantReturnPolicy` / `OfferShippingDetails`, and SSR storefront health.
2. **Track B — Cross-Protocol Agentic Commerce & AI Crawler Governance (`35%` weight):** Google **UCP / AP2** (`/.well-known/ucp`), OpenAI & Stripe **ACP** (`/.well-known/acp.json`), **A2A v1.0** (`/.well-known/agent-card.json`), **MCP / WebMCP**, **RFC 9421 Web Bot Auth**, **RFC 9309 Two-Bucket AI Shopping Crawlers** (7 live shopping bots scored; blocking model training bots incurs **0 penalty**), **`/llms.txt`**, Cloudflare **`Content-Signal`**, **RSL 1.0**, and W3C **`tdmrep.json`**.

### Live Empirical Global Benchmark (452 Curated Consumer Storefronts, Dec 2026)

Auditing **452** consumer retail & DTC storefronts under open Rubric `v2026.4` ([live leaderboard](https://checkoutlint.dev/leaderboard) · [Shopify cohort](https://checkoutlint.dev/leaderboard/shopify) · [open CC-BY-4.0 dataset](https://checkoutlint.dev/reports/state-of-agentic-commerce-2027) · [comparisons](https://checkoutlint.dev/compare)):

| Metric | Live Observed Result (`2026-12-22`) |
| :--- | :---: |
| **Total Consumer Storefronts Audited** | **452** (**357** evaluated `79.0%` · **95** Edge WAF `N/A`) |
| **Edge WAF Active (`N/A` — Never Scored `F`)** | **21.0%** (95 / 452) — zero bypass attempts |
| **Average Combined Score (Evaluated)** | **63.1 / 100** (`Track A: 70.1` · `Track B: 50.0`) |
| **Apple Pay `.well-known` Valid (Zero Redirects)** | **73%** (262 / 357 evaluated — **27% gap / hosted subdomain**) |
| **Google UCP (`/.well-known/ucp`) Live** | **61%** (217 / 357 evaluated) |
| **OpenAI / Stripe ACP (`/.well-known/acp.json`) Live** | **0%** (0 / 357 evaluated) |
| **`/llms.txt` Structured Directory Valid** | **16%** (57 / 357 evaluated) |
| **AI Search Crawlers Allowed (`robots.txt`)** | **99%** (354 / 357 evaluated) |
| **Top Consumer Storefronts** | **[`spanx.com`](https://checkoutlint.dev/report/spanx.com) (`A- · 85`)**, **[`awaytravel.com`](https://checkoutlint.dev/report/awaytravel.com) (`B+ · 84`)**, **[`fablepets.com`](https://checkoutlint.dev/report/fablepets.com) (`B+ · 83`)** |

---

## Quick Start (Zero-Dependency CLI & CI/CD Gate)

```bash
# Run a 3-second passive scorecard (zero install, zero dependencies, 52 KB)
npx checkoutlint check spanx.com

# Enforce Checkout & Apple Pay thresholds in CI/CD + Markdown PR summary
npx checkoutlint check yourstore.com --min-track-a 80 --fail-on-apple-pay --markdown

# Output a copy-paste Cursor / Claude Code fix prompt directly to stdout
npx checkoutlint prompt yourstore.com
```

### Copy-Paste GitHub Actions Workflow (`.github/workflows/checkoutlint.yml`)

```yaml
name: CheckoutLint Readiness Gate
on:
  push:
    branches: [main]
  schedule:
    - cron: "0 6 * * *"

jobs:
  checkout-readiness:
    runs-on: ubuntu-latest
    steps:
      - name: Run CheckoutLint Passive Gate
        id: checkoutlint
        uses: checkoutlint/checkoutlint@v0.2.0
        with:
          domain: yourstore.com
          min-track-a: "80"
          fail-on-apple-pay: "true"
```

Exposes structured outputs (`grade`, `combined-score`, `track-a-score`, `track-b-score`, `apple-pay-verified`, `waf-active`, `report-url`, `report-markdown`) and automatically writes a scorecard table to `$GITHUB_STEP_SUMMARY`.

### Read-Only MCP Server (Cursor / Claude Code / Gemini CLI)

Listed on the [TensorBlock Awesome MCP Servers Index](https://tensorblock.co/mcp/servers/github-checkoutlint-checkoutlint-7fdede88) (tool: `check_store_readiness`, zero auth, Streamable HTTP):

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

## Free Copy-Paste Fix Guides & Comparisons

- [Fix Cloudflare Apex-to-www 301 Redirects on Apple Pay `.well-known`](https://checkoutlint.dev/fixes/cloudflare-apple-pay-well-known-redirect)
- [Exempt Apple Pay `.well-known` from Cloudflare WAF & Bot Fight Mode](https://checkoutlint.dev/fixes/apple-pay-cloudflare-403-waf)
- [Configure Apple Pay & CSP on Headless Shopify (Hydrogen / Next.js)](https://checkoutlint.dev/fixes/shopify-headless-hydrogen-apple-pay)
- [Google UCP vs. OpenAI & Stripe ACP Comparison](https://checkoutlint.dev/compare/ucp-vs-acp)
- [Passive Pre-Deploy Checkout Linting vs. Enterprise Checkout RUM](https://checkoutlint.dev/compare/checkoutlint-vs-checkout-rum)
- [Automated Daily / 6-Hour Regression Monitoring (`$29/mo` Pro Monitor)](https://checkoutlint.dev/pricing)

---

## Core Engineering & Neutrality Principles

- **100% Passive & Ethical:** Strictly unauthenticated HTTP `GET`/`HEAD` on ports 80/443 (`<= 12` probes, DNS-resolution-time SSRF firewall on every redirect hop).
- **Edge WAF Neutrality (`N/A`, never `F`):** If an origin returns an edge bot challenge (HTTP `403`/`429`/`503`), scanning halts immediately with zero bypass attempts and renders neutral **`N/A — Edge WAF Active`**.
- **Two-Bucket AI Bot Fairness:** Blocking AI model training bots (`GPTBot`, `ClaudeBot`, `Google-Extended`) incurs **0 points penalty**. Only live AI shopping/search retrieval bots (7 bots) are scored.
- **Radical Protocol Honesty:** Network-layer protocols (**Visa TAP**, **Mastercard Agent Pay**) and runtime JS (**WebMCP**) are explicitly displayed as **`Not Passively Verifiable (0 pts deducted)`**.
- **Cookieless Public Utility:** Free public scanning sets zero tracking cookies and persists zero raw IP addresses.
- **Zero Pay-to-Play:** We never sell score boosts or paid removals. Free instant domain opt-out (`HTTP 410 Gone`) is always available at [`/opt-out`](https://checkoutlint.dev/opt-out).

---

## Monorepo Architecture

```text
action.yml                # Official GitHub Marketplace Action (`uses: checkoutlint/checkoutlint@v0.2.0`)
packages/shared/          # Canonical ScanResult schema, RUBRIC_V2026_4 SSOT, brand & legal copy
packages/scanner-core/    # Zero-dependency Web-standard passive protocol engine + SSRF firewall
packages/cli/             # `npx checkoutlint` terminal scorecard, CI gates & AI prompt generator
apps/scanner-worker/      # Cloudflare Worker API (D1, KV, Queues, MCP, Pro Monitor Auth, SVG badges)
apps/web/                 # Next.js App Router (vinext on Cloudflare Workers), SSR reports & OG cards
.github/actions/          # Reusable CheckoutLint CI GitHub Action
```

## Development

```bash
npm install
npm run lint:legal   # Defamation-safe copy guardrail
npm test             # 27 unit & security tests (SSRF, rubric SSOT, hydration, Turnstile, SVG XSS, Paddle HMAC, AES-GCM, PBKDF2 auth, plan gating, CLI)
npm run typecheck    # Strict TypeScript across all 5 packages
npm run build        # Build CLI + Next.js web app
npm run dev:web      # Local web app at http://localhost:3000
```
