# CheckoutLint CLI & GitHub Action

Neutral, passive 1-click protocol readiness linter for **Apple Pay `.well-known`**, **Checkout CSP**, **HTTPS/HSTS**, **Schema.org Commerce**, **Google UCP/AP2**, **OpenAI/Stripe ACP**, **A2A v1.0**, **MCP**, **RFC 9309 AI Shopping Crawlers**, **`/llms.txt`**, and **Content-Signal / RSL 1.0 / TDMRep** (`Rubric v2026.4`).

## Quick Start

```bash
# Run a 6-second passive audit in your terminal
npx checkoutlint check yourstore.com

# Enforce Checkout & Apple Pay guardrails in CI/CD
npx checkoutlint check yourstore.com --min-track-a 80 --fail-on-apple-pay

# Generate a copy-paste Cursor / Claude Code fix prompt
npx checkoutlint prompt yourstore.com
```

## GitHub Action Example

```yaml
name: Checkout & Agentic Protocol Guard
on:
  push:
    branches: [main]
  schedule:
    - cron: "0 8 * * *" # Daily morning check

jobs:
  checkoutlint:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: ./.github/actions/checkoutlint-action
        with:
          domain: yourstore.com
          min-track-a: "80"
          fail-on-apple-pay: "true"
```
