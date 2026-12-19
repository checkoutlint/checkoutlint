# CheckoutLint Cloudflare Production Provisioning & Deploy Script (PowerShell 5.1)
# Prerequisites:
#   1. Run `npx wrangler login` once to authenticate your Cloudflare account.
#   2. Replace placeholder resource IDs in `apps/scanner-worker/wrangler.jsonc` after Step 1.
#   3. Run with `-DryRun` first to preview commands safely.

param(
  [switch]$DryRun
)

$ErrorActionPreference = "Stop"

function Invoke-Step {
  param([string]$Title, [string]$Command)
  Write-Host "`n==> $Title" -ForegroundColor Cyan
  if ($DryRun) {
    Write-Host "[DRY RUN] $Command" -ForegroundColor Yellow
  } else {
    Invoke-Expression $Command
    if ($LASTEXITCODE -ne 0) {
      throw "Step failed ($LASTEXITCODE): $Title"
    }
  }
}

Write-Host "CheckoutLint Production Deployment Helper (Cloudflare Workers + D1 + KV + R2 + Queues)" -ForegroundColor Green

Invoke-Step "1. Run pre-deploy legal copy guardrail, tests, build, and typecheck" `
  "npm run lint:legal; if (`$LASTEXITCODE -ne 0) { exit `$LASTEXITCODE }; npm test; if (`$LASTEXITCODE -ne 0) { exit `$LASTEXITCODE }; npm run typecheck; if (`$LASTEXITCODE -ne 0) { exit `$LASTEXITCODE }; npm run build"

Invoke-Step "2. Generate latest curated Tier-1 SQL seed migration" `
  "npm run seed:sql"

Invoke-Step "3. Apply D1 migrations remotely to checkoutlint-db" `
  "npx --prefix apps/scanner-worker wrangler d1 migrations apply checkoutlint-db --remote"

Invoke-Step "4. Deploy @checkoutlint/scanner-worker to Cloudflare edge" `
  "npx --prefix apps/scanner-worker wrangler deploy"

Write-Host "`nDone! Next: set SCANNER_API_URL on apps/web and deploy apps/web to checkoutlint.dev." -ForegroundColor Green
