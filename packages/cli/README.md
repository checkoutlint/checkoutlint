# checkoutlint

[![CheckoutLint Live Utility](https://checkoutlint.dev/api/badge/checkoutlint.dev.svg)](https://checkoutlint.dev)
[![License: MIT](https://img.shields.io/badge/License-MIT-06B6D4.svg)](https://github.com/checkoutlint/checkoutlint/blob/main/LICENSE)

**Zero-dependency passive CLI linter for web checkouts, digital wallets, and cross-protocol agentic commerce (`Dual-Track Rubric v2026.4`).**

Web utility & live 470-brand index: **[https://checkoutlint.dev](https://checkoutlint.dev)** · Source: **[github.com/checkoutlint/checkoutlint](https://github.com/checkoutlint/checkoutlint)**

---

## Quick Start

Run a 3-second passive readiness audit (`<= 12` unauthenticated HTTP `GET`/`HEAD` probes, zero cookies, zero login):

```bash
# Instant terminal scorecard with raw findings & top fixes
npx checkoutlint check allbirds.com

# Enforce Checkout & Apple Pay thresholds in CI/CD + Markdown PR summary
npx checkoutlint check yourstore.com --min-track-a 80 --fail-on-apple-pay --markdown

# Generate a ready-to-paste Cursor / Claude Code fix prompt directly to stdout
npx checkoutlint prompt yourstore.com

# Machine-readable canonical JSON output
npx checkoutlint check yourstore.com --json
```

---

## What It Audits (Dual-Track Rubric v2026.4)

- **Track A — Live Checkout & Digital Wallets (65%):**
  - Apple Pay `/.well-known/apple-developer-merchantid-domain-association` (zero redirects, direct HTTP 200, non-HTML payload, apex/www parity)
  - Payment-safe `Content-Security-Policy`, `Permissions-Policy: payment=`, and `Strict-Transport-Security`
  - Server-rendered `Schema.org` (`Product`, `Offer`, `OfferShippingDetails`, `MerchantReturnPolicy`)
  - TLS / HTTPS edge readiness
- **Track B — Agentic Commerce Protocols & AI Crawlers (35%):**
  - Google **UCP & AP2** (`/.well-known/ucp`)
  - OpenAI & Stripe **ACP** (`/.well-known/acp.json`)
  - **A2A v1.0** (`/.well-known/agent-card.json`) & **MCP** (`/.well-known/mcp/server-card.json`)
  - **`/llms.txt`** & **`/llms-full.txt`**
  - **Two-Bucket RFC 9309 AI Crawlers** (`OAI-SearchBot`, `ChatGPT-User`, `Claude-SearchBot`, `PerplexityBot` scored; blocking training bots like `GPTBot`/`ClaudeBot` incurs **0 penalty**)
  - Cloudflare **`Content-Signal`**, **RSL 1.0**, and W3C **`tdmrep.json`**

---

## CLI Options

| Flag | Description |
| :--- | :--- |
| `--json` | Output full canonical `ScanResult` JSON |
| `--markdown`, `--md` | Output GitHub PR comment Markdown table with badge |
| `--min-score <N>` | Exit `1` if combined score `< N` (`0–100`) |
| `--min-track-a <N>` | Exit `1` if Track A (Checkout & Wallets) score `< N` |
| `--fail-on-apple-pay` | Exit `1` if Apple Pay `.well-known` verification is not valid |
| `--strict-waf` | Exit `1` if Edge WAF returns `N/A` (default: neutral pass) |
| `--no-color` | Disable ANSI terminal colors |
| `-h`, `--help` | Show CLI usage |
| `-v`, `--version` | Show CLI & Rubric version |

---

## Ethical & Technical Guardrails

- **Edge WAF Neutrality (`N/A`, never `F`):** If an origin returns an edge bot challenge (`403`/`429`/`503`), scanning halts immediately with zero bypass attempts and passes CI neutrally unless `--strict-waf` is passed.
- **SSRF Firewall:** DNS-resolution-time IP/CIDR validation on every request and redirect hop blocks private RFC 1918, loopback, link-local, and cloud metadata ranges.
- **Free Copy-Paste Fixes & MCP:** Browse 10 platform fix guides at [checkoutlint.dev/fixes](https://checkoutlint.dev/fixes) or connect our read-only MCP server at `https://checkoutlint.dev/api/v1/mcp`.

---

MIT License © 2026 Sohail Digital LLC ([CheckoutLint](https://checkoutlint.dev))
