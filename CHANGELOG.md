# Changelog

All notable changes to **CheckoutLint** (`checkoutlint` CLI, `@checkoutlint/scanner-core`, GitHub Action, Scanner Worker, and Web App) are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the CLI follows [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added
- Three high-intent remediation fix guides published to `/fixes` and `/sitemap.xml`:
  - `apple-pay-not-showing-safari-ios` (7-point HTTP, `.well-known`, TLS, CSP & `Permissions-Policy` checklist)
  - `stripe-3ds-iframe-blocked-csp` (Payment-safe `frame-src` / `script-src` / `Permissions-Policy` configuration)
  - `robots-txt-ai-shopping-bots-shopify` (RFC 9309 Two-Bucket Shopify Liquid & Cloudflare `robots.txt` snippets)
- Repository governance documentation: `SECURITY.md`, `CHANGELOG.md`, and `CONTRIBUTING.md`.

## [0.2.0] - 2026-12-22

### Added
- **Official GitHub Marketplace Action (`action.yml`):** `checkoutlint/checkoutlint@v0.2.0` (*CheckoutLint Readiness Gate*) exposing 8 structured outputs (`grade`, `combined-score`, `track-a-score`, `track-b-score`, `apple-pay-verified`, `waf-active`, `report-url`, `report-markdown`) and automatic `$GITHUB_STEP_SUMMARY` scorecards with safe `env:` input binding.
- **Automated 6-Hour Regression Monitoring:** Activated Cloudflare Workers Cron (`0 */6 * * *`) with Cloudflare Queues fan-out for Pro Monitor (`6h`) and Agency (`24h`/`6h`) domains, plus Slack/Discord/webhook regression alerts.
- **Unbranded White-Label PDF Reports:** Dedicated client-ready print/PDF export for Agency plans without CheckoutLint branding.
- **Edge Caching & Linear HTML Extraction:** Added Cloudflare `caches.default` Edge Cache shield (`X-Edge-Cache: HIT`) across public routes with automatic cache eviction on `/api/v1/rescan/*`, linear `O(n)` HTML/JSON-LD extraction in `@checkoutlint/scanner-core`, and 50-row pagination on `/leaderboard`.
- **Non-Storefront Context Banner:** Automatically notifies users when scanning non-storefront domains (SaaS, payment processors, news sites) so checkout expectations stay accurate.

### Changed
- Curated global benchmark refined to **452 pure consumer retail & DTC storefronts** (`357` evaluated, `95` Edge WAF `N/A`), removing B2B/SaaS/payment-processor domains from leaderboard averages.
- Increased public scan burst rate limits (`15 req/min` burst, `60 req/hr` per IP) with real `CF-Connecting-IP` forwarding.
- Improved copy clarity for Apple Pay `.well-known` hosted-checkout 404 cases and wildcard CSP warnings.
- Published `checkoutlint@0.2.0` to npm via GitHub Actions OIDC Provenance.

## [0.1.0] - 2026-12-19

### Added
- Initial open-source release of **CheckoutLint** under the MIT License (`Dual-Track Rubric v2026.4`).
- **Track A (65%):** Passive HTTP checks for Apple Pay `/.well-known/apple-developer-merchantid-domain-association`, apex/`www` parity, HTTPS/TLS/HSTS, Payment-Safe CSP, `Permissions-Policy: payment`, Schema.org `Offer`/`MerchantReturnPolicy`/`OfferShippingDetails`, and SSR storefront health.
- **Track B (35%):** Passive HTTP checks for Google UCP (`/.well-known/ucp`) & AP2, OpenAI & Stripe ACP (`/.well-known/acp.json`), A2A v1.0 (`/.well-known/agent-card.json`), MCP/WebMCP discovery, RFC 9421 Web Bot Auth, RFC 9309 Two-Bucket AI Shopping Crawlers, `/llms.txt`, Cloudflare `Content-Signal`, RSL 1.0, and W3C `tdmrep.json`.
- Zero-dependency `checkoutlint` CLI (`check`, `prompt`, `--json`, `--markdown`, `--min-track-a`, `--fail-on-apple-pay`), read-only MCP endpoint (`/api/v1/mcp`), dynamic SVG badges, and live Cloudflare Workers web app & benchmark index.
