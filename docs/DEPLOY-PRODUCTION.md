# CheckoutLint — Production Deployment Runbook (`checkoutlint.dev`)

This guide takes CheckoutLint from local verification to live global production on Cloudflare (`~$6–$7.20/mo` baseline up to 1M scans/month).

---

## 1. Authenticate Cloudflare CLI (Once)

```powershell
cd C:\Users\souha\.gemini\antigravity\scratch\checkoutlint
npx wrangler login
```

---

## 2. Provision Cloudflare Resources (D1, KV, R2, Queues)

Run once and copy the printed resource IDs into `apps/scanner-worker/wrangler.jsonc`:

```powershell
# D1 Database
npx --prefix apps/scanner-worker wrangler d1 create checkoutlint-db

# KV Namespaces (24h scan cache + instant O(1) opt-out guard)
npx --prefix apps/scanner-worker wrangler kv namespace create SCAN_CACHE
npx --prefix apps/scanner-worker wrangler kv namespace create OPT_OUT_KV

# R2 Bucket (open datasets & long-term snapshot exports)
npx --prefix apps/scanner-worker wrangler r2 bucket create checkoutlint-assets

# Queues (polite weekly curated crawl + DLQ)
npx --prefix apps/scanner-worker wrangler queues create checkoutlint-batch-crawl
npx --prefix apps/scanner-worker wrangler queues create checkoutlint-batch-dlq
```

Update `database_id` and KV `id` values in `apps/scanner-worker/wrangler.jsonc`, then regenerate exact bindings:

```powershell
npm --workspace=@checkoutlint/scanner-worker run cf-typegen
```

---

## 3. Configure Production Secrets (NEVER commit secrets in git!)

Generate a 32-byte random hex secret for daily Zero-PII IP HMAC hashing and create a **Cloudflare Turnstile** site (`checkoutlint.dev`, `www.checkoutlint.dev`) in the Cloudflare Dashboard:

```powershell
npx --prefix apps/scanner-worker wrangler secret put TURNSTILE_SECRET
npx --prefix apps/scanner-worker wrangler secret put RATE_LIMIT_MASTER_SECRET
# Phase 2 paid monitoring (when Paddle MoR is activated):
npx --prefix apps/scanner-worker wrangler secret put ALERT_ENCRYPTION_KEY
npx --prefix apps/scanner-worker wrangler secret put PADDLE_WEBHOOK_SECRET
```

---

## 4. Apply D1 Schema + Curated Seed Migration & Deploy Scanner Worker

```powershell
# Preview deployment pipeline safely first:
.\scripts\deploy-cloudflare.ps1 -DryRun

# Execute live migrations + deploy checkoutlint-scanner Worker:
.\scripts\deploy-cloudflare.ps1
```

Verify Worker health:
```powershell
curl https://checkoutlint-scanner.<your-subdomain>.workers.dev/api/v1/health
```

---

## 5. Deploy `apps/web` (`checkoutlint.dev`)

Set the environment variable on your web host (Cloudflare Workers via OpenNext / Vercel / Node container):

- `SCANNER_API_URL=https://checkoutlint-scanner.<your-subdomain>.workers.dev`

Bind custom domain `checkoutlint.dev` (plus `www.checkoutlint.dev` 301 → apex `checkoutlint.dev`), verify SSL Strict mode, and verify the live SEO Crawl-Budget Shield before launching:

1. `curl -I https://checkoutlint.dev/report/allbirds.com` → `X-Robots-Tag: index, follow`
2. `curl -I https://checkoutlint.dev/report/random-unlisted-site.example` → `X-Robots-Tag: noindex, follow`
3. `curl https://checkoutlint.dev/robots.txt` → welcomes AI search bots, links `sitemap.xml`
4. `curl https://checkoutlint.dev/sitemap.xml` → contains ONLY static guides + curated Tier-1 domains
5. `curl https://checkoutlint.dev/llms.txt` and `/.well-known/ucp` → HTTP 200 valid manifests

---

## 6. Day-1 Compliance & Launch Checklist (All 10 Gates)

- [ ] Domain emails active & routed to monitored inbox (`abuse@`, `legal@`, `privacy@`, `partners@checkoutlint.dev`)
- [ ] Google Search Console & Bing Webmaster Tools verified (`sitemap.xml` submitted)
- [ ] Cookieless Cloudflare Web Analytics enabled (zero GA4 / zero tracking cookies)
- [ ] `npm run lint:legal`, `npm test`, `npm run typecheck`, and `npm run build` all pass
- [ ] US LLC annual reminder calendared: **IRS Form 5472 + Pro Forma 1120** (due April 15 each year)
- [ ] Publish `packages/cli` (`npm publish --access public`) once `checkoutlint` npm package name is claimed!
