# Contributing to CheckoutLint

Thank you for helping improve **CheckoutLint** — an open-source, passive HTTP protocol readiness linter for web checkouts, digital wallets, and cross-protocol agentic commerce (`Dual-Track Rubric v2026.4`).

## Monorepo Layout

```text
packages/
  shared/          # Shared TypeScript types, Dual-Track Rubric weights, grade scale
  scanner-core/    # Pure passive HTTP check engine, SSRF firewall, O(n) HTML/JSON-LD parsers
  cli/             # Zero-dependency npm CLI (`npx checkoutlint`)
apps/
  scanner-worker/  # Cloudflare Worker API, D1/KV storage, 6-hour Queues monitor cron, MCP endpoint
  web/             # Next.js / vinext web app deployed to Cloudflare Workers
scripts/           # Legal copy linter, curated seed helpers, IndexNow ping script
```

## Local Development Setup

Requirements: **Node.js 20+** and **npm 10+**.

```bash
# 1. Install workspace dependencies
npm install

# 2. Run all unit tests (scanner-core, scanner-worker, CLI)
npm test

# 3. Run strict TypeScript typechecking across all 5 workspaces
npm run typecheck

# 4. Run the Legal Neutrality Copy Guardrail
npm run lint:legal

# 5. Build CLI and Web workspaces
npm run build
```

You can test the CLI locally against any public domain without installing globally:

```bash
npm run cli -- check spanx.com
```

## Engineering & Legal Neutrality Guardrails

Every pull request **must** uphold these core principles:

1. **100% Passive & Ethical Probes:** Never add authenticated checks, headless browser execution, form submissions, port scanning, or WAF bypass logic. Total probes per scan must remain `<= 12` standard HTTP `GET`/`HEAD` requests.
2. **Edge WAF Neutrality:** Never score an Edge WAF challenge (`HTTP 403`/`429`/`503`) as an `F`. Scanning must halt and return neutral `N/A — Edge WAF Active`.
3. **Objective, Factual Copy Only (`npm run lint:legal`):** All UI copy, scanner findings, CLI messages, and fix guides must describe observable HTTP/protocol facts (e.g., `"HTTP 301 redirect"`, `"not detected"`, `"restricted by CSP"`) rather than subjective or pejorative adjectives. CI runs `npm run lint:legal` (`scripts/lint-defamation-copy.mjs`) and fails on any banned subjective word.
4. **No Third-Party Brand Logos:** Use plain text nominative references only—never commit third-party merchant or payment network trademarks/logos.
5. **Two-Bucket AI Bot Fairness:** Disallowing AI model training crawlers (`GPTBot`, `ClaudeBot`, `Google-Extended`, `CCBot`) must always incur **0 points penalty**.

## Great First Contributions

- **New Remediation Fix Guides:** Add copy-paste configurations for Magento, WooCommerce, BigCommerce, Fastly, Akamai, or AWS CloudFront in `apps/web/src/lib/protocols-data.ts` (automatically added to `/fixes` and `/sitemap.xml`).
- **Protocol Spec Updates:** Keep Google UCP, Stripe ACP, A2A v1.0, RFC 9421, and Apple Pay domain verification parsers aligned with upstream spec revisions in `packages/scanner-core/src/checks/`.
- **Test Fixtures:** Add unit tests under `packages/scanner-core/src/__tests__/` for edge-case CSP headers, `Permissions-Policy` syntax, or JSON-LD `Offer` graphs.

## Pull Request Checklist

- [ ] `npm run lint:legal` passes with zero violations
- [ ] `npm test` passes across all packages
- [ ] `npm run typecheck` passes across all 5 workspaces
- [ ] New checks include unit tests and respect the `<= 12` passive probe budget
- [ ] Changes to scoring weights or rubric rules also update `/methodology` and `CHANGELOG.md`
