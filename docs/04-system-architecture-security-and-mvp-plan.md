# 04 — System Architecture, Edge Security (SSRF Firewall), Database Schema & 14-Day MVP Plan

> **Document ID:** `04-system-architecture-security-and-mvp-plan.md`  
> **Owner:** `systems-security-architect`  
> **Status:** Phase 0 — Production Engineering Blueprint (Single Source of Truth)  
> **Last Verified:** December 2026 (Cloudflare Workers Paid Pricing, `vinext` 1.0, D1/KV/R2/Queues, Workers Rate Limiting Binding, Turnstile Siteverify)  
> **Cross-Spec Alignment (Zero Contradictions Verified):**
> - **Legal & Compliance (`01`):** Nominative fair use (zero third-party logos), objective telemetry tone, Edge WAF Neutrality (`N/A` instead of `F`), passive-only `GET`/`HEAD` (`≤ 12` requests/scan), dual-mode `robots.txt` compliance, Zero-PII ephemeral salted IP hashing (`≤ 24h` TTL), free 10-min re-scan throttle, permanent Opt-Out Blocklist (`HTTP 410` + `X-Robots-Tag: noindex, nofollow`), `.gov`/`.mil` exclusion.
> - **Protocol Engine (`02`):** Rubric `2026.4`, Dual-Track `0–100` scoring (`65%` Track A / `35%` Track B), canonical `ScanResult` TypeScript schema, ~30–80 KB typical transfer via streaming byte caps, secret/JWK leak redaction, non-passively-verifiable honesty flags (`visa_tap`, `mastercard_agent_pay`, `webmcp_runtime_js`).
> - **SEO, GEO & Viral Growth (`03`):** 4-Layer Crawl-Budget Shield, Dual-Tier Indexation (`index, follow` ONLY for curated Tier-1 domains passing 5 SQL gates; `noindex, follow` for arbitrary Tier-2 domains), chunked sitemaps, `rel="noopener nofollow"` SVG badges, R2-cached 1200×630 dark-mode OG cards, `Accept: text/markdown` negotiation, dogfooded `/llms.txt` + `/.well-known/ucp` + MCP Server Card, Lighthouse CWV `≥ 98`.

---

## Cross-Document Reconciliation Rules (Enforced in Code)

Before writing a single line of application code, four subtle intersections across Specs `01`, `02`, and `03` are permanently locked down as hard engineering invariants:

| Intersection | Spec Alignment | Enforced Engineering Invariant |
|---|---|---|
| **1. Edge WAF Neutrality (`01 §2.2` ↔ `02 §3–4`)** | Doc `01` forbids assigning `F` when a site's edge WAF (`403`/`429`/`503`/`cf-mitigated`) blocks passive probes; Doc `02` records `reachability: "waf_challenged" | "rate_limited"`. | Extend `LetterGrade` to `DisplayGrade = LetterGrade \| "N/A"`. Whenever the root probe returns an edge WAF challenge, `403`, `429`, or `503`, `scanner-core` **halts remaining probes immediately** (zero retries/evasion), sets `wafActive: true`, sets `scores.combinedGrade = "N/A"` and `scores.readinessLabel = "Unverified — Edge WAF Active"`, and persists `waf_active = 1`. UI, SVG badges, and OG cards render neutral Slate **`N/A · Edge WAF Active`** — never a red `F`. |
| **2. Request Cap & Concurrency (`01 §3.5` ↔ `02 §1`)** | Doc `01` caps scans at `≤ 12` HTTP requests and `≤ 2` concurrent connections per host (`1` sequential + `≥ 500ms` spacing in batch mode); Doc `02` lists 11 core + 3 conditional probes. | Hard budget counter in `ProbeBudget` = **`12` logical probes max**. Core wave = **10 probes** (Phase 0: `robots.txt`; Phase 1: HTTP→HTTPS, HTTPS `/`, Apple Pay primary + sibling, `ucp`, `acp.json`, `agent-card.json`, `tdmrep.json`, `llms.txt`, `http-message-signatures-directory` — note `robots.txt` is #1, so 10 core total; `http-message-signatures-directory` is #11 if budget allows, leaving 1–2 slots for conditional `llms-full.txt`, same-origin `rsl-license-url`, or `mcp/server-card.json`). On-demand concurrency semaphore = **`2`** (HTTP/2 multiplexed over 1–2 sockets, completing in `1.8s–4.8s`); Batch crawl semaphore = **`1`** with `≥ 500ms` inter-request pause. |
| **3. Redirect Handling (`01 §3.6` ↔ `02 §1`)** | Doc `02` notes logical `follow (max 2–3)` for non-Apple-Pay probes; Doc `01` mandates DNS/IP validation on **every redirect hop**. | **ZERO native `redirect: "follow"` calls anywhere in `scanner-core`.** Every `fetch()` uses `redirect: "manual"`. Our `safeFetch()` wrapper follows up to `maxRedirects` (`0` for Apple Pay & HTTP→HTTPS; `2–3` for others) manually, re-running full URL normalization, Opt-Out check, and DoH IPv4/IPv6 CIDR validation on **every single hop**. |
| **4. Swappable Brand Configuration (`01 §1.1` ↔ `03`)** | Final trademark-cleared brand is finalized in Doc `05`. | All brand strings (`BRAND_NAME`, `BRAND_DOMAIN`, `BOT_UA`, `OPT_OUT_TXT_PREFIX`, `OPT_OUT_WELL_KNOWN_PATH`, `LEGAL_EMAILS`) live in ONE file: `packages/shared/src/config/brand.ts`. Swapping brands is a 10-line atomic edit with zero scattered hardcoded strings. |

---

## 1. Recommended Stack, System Topology & Monthly Cost Model

### 1.1 Architectural Decision: 100% Unified Cloudflare Platform vs. Hybrid Vercel + Worker

We evaluated two production topologies for a solo founder targeting **near-$0 unit economics** and **maximum shipping velocity**:

| Criterion | **RECOMMENDED: Unified Cloudflare (`vinext` Web Worker + Dedicated Scanner Worker + D1/KV/R2/Queues)** | Alternative: Hybrid (Vercel Next.js + Cloudflare Scanner Worker) |
|---|---|---|
| **Commercial Hosting Cost** | **$5/mo flat** covers BOTH web SSR/ISR and scanner API (10M reqs + 30M CPU ms + 0 egress fees!). Commercial SaaS/Paddle fully allowed from Day 1. | Vercel Hobby is **strictly non-commercial** → forces **$20/mo Pro** the moment Paddle/sponsors go live, PLUS bandwidth/ISR/Edge Middleware overages + $5/mo Cloudflare = **$25–$80+/mo**. |
| **Web ↔ Scanner Latency & Auth** | **Zero-cost Service Binding RPC** (`env.SCANNER_SERVICE.scanDomain()`): in-process memory handoff inside Cloudflare's edge, **0 ms internet RTT**, zero cross-cloud API secrets or CORS headaches. | Extra public HTTPS hop across Vercel → Cloudflare (~40–120 ms added latency), shared HMAC secret management, split logs. |
| **Next.js App Router Support** | **`vinext` 1.0** (Cloudflare's official 2026 default for Next.js on Workers): Vite-powered RSC, App Router, Route Handlers, Middleware, `generateMetadata`, native bindings access (`env.DB`, `env.SCAN_CACHE`), ~4x faster builds & smaller client JS bundles. | Native Next.js (supports Partial Prerendering / `use cache` slightly ahead of `vinext`, neither of which is required for our architecture). |
| **Solo-Founder Operations & Billing** | **1 dashboard, 1 CLI (`wrangler`), 1 unified Logs/Traces view, 1 invoice** (ideal for Moroccan SARL AU *compte en devises* accounting!). | 2 cloud accounts, 2 CI pipelines, 2 observability dashboards, 2 invoices. |
| **Portability / Escape Hatch** | `packages/scanner-core` is **0-dependency pure TypeScript** (runs on Node.js 22+, Workers, CLI, GitHub Actions). `apps/web` talks to `ScannerClient` interface (swappable to HTTP fetch in 20 LOC if ever moved). | Same portability for `scanner-core`. |

**Verdict:** Build **100% on Cloudflare Workers** using **two cleanly decoupled Workers** inside one pnpm monorepo connected by a **Service Binding**:
1. **`apps/web` (`checkoutlabs-web`):** Next.js App Router compiled with **`vinext`** to Cloudflare Workers + Static Assets. Handles SSR/ISR SEO pages, 4-Layer Crawl-Budget Shield middleware, interactive streaming scanner UI, legal pages, and chunked sitemaps. Reads D1 (`DB`) and KV (`OPT_OUT_KV`, `SCAN_CACHE`) directly for sub-50ms SSR TTFB.
2. **`apps/scanner-worker` (`checkoutlabs-scanner`):** Dedicated Cloudflare Worker exposing:
   - **Typed RPC (`WorkerEntrypoint`)** for zero-hop calls from `apps/web`.
   - **Public/Interactive REST + SSE HTTP API** (`/api/v1/*`, `/api/badge/*`, `/api/og/*`, `/api/opt-out/*`, `/api/mcp`).
   - **Cloudflare Queue Consumer (`CRAWL_QUEUE`)** for polite Top-1,000 → Top-10,000 batch crawling.
   - **Cron Triggers** for weekly Top-10K batch scheduling, daily `daily_aggregates` SQL rollups, Tier-2 30-day scan pruning, and daily CSV/JSON dataset exports to R2.

### 1.2 End-to-End System Architecture Diagram

```mermaid
flowchart TB
    subgraph Clients["Clients & Crawlers"]
        Browser["Browser UI (Zero Cookies / Cookieless CF Web Analytics)"]
        Bots["Search & AI Bots (Googlebot, OAI-SearchBot, PerplexityBot)"]
        DevCI["CLI / GitHub Action / IDE MCP / External Badges"]
    end

    subgraph CFEdge["Cloudflare Global Edge (Single $5/mo Workers Paid Account)"]
        Turnstile["Cloudflare Turnstile (Managed Bot Verification)"]

        subgraph WebWorker["apps/web — Next.js App Router (vinext on Workers)"]
            MW["Edge Middleware: Layer 1–4 Crawl-Budget Shield\n(301 Canonical, 410 Opt-Out, X-Robots-Tag)"]
            SSR["SSR / ISR Routes:\n/, /report/[domain], /leaderboard/*, /protocols/*, /fixes/*"]
            Dogfood["Static/Edge Dogfood:\n/llms.txt, /.well-known/ucp, /sitemap.xml, Accept: text/markdown"]
        end

        subgraph ScannerWorker["apps/scanner-worker — Edge Scanner, API & Batch Engine"]
            RateShield["Burst Limiter Binding (0 KV Cost)\n+ Zero-PII HMAC-SHA256 Hourly Quota"]
            ScanAPI["HTTP + SSE Streaming API\n& WorkerEntrypoint RPC"]
            Core["packages/scanner-core (Zero-Dep Pure TS)\nSSRF DoH Firewall + Manual Redirect Loop\n+ Streaming Byte-Cap + Dual-Track Scorer"]
            MediaGen["Badge SVG Renderer + Satori/Resvg OG PNG Worker"]
            QueueConsumer["Queue Consumer (Polite Batch Crawler)\n+ Cron Aggregator & Pruner"]
        end

        subgraph Storage["Cloudflare Native Storage Bindings (Zero Egress Fees)"]
            KV_OptOut[("KV: OPT_OUT_KV\nPermanent Blocklist")]
            KV_Cache[("KV: SCAN_CACHE\n24h Reports + 10m Rescan Lock\n+ <=24h Salted IP Quotas")]
            D1[("D1 SQLite: DB\ndomains, scans, opt_out_requests,\nmonitoring_subscriptions, daily_aggregates")]
            R2[("R2 Bucket: ASSETS_R2\nCached 1200x630 OG PNGs\n+ Open CSV/JSON Datasets")]
            Queue[["Queue: CRAWL_QUEUE\nTop-1K -> Top-10K Batch Jobs"]]
        end
    end

    subgraph External["Public Internet Targets (Ports 80/443 GET/HEAD Only)"]
        DoH["Cloudflare DoH (1.1.1.1/dns-query)\nA / AAAA / TXT Validation"]
        Merchant["Target Storefront Origin\n(/robots.txt, /, /.well-known/*)"]
    end

    Browser -->|"HTTPS + Turnstile Token"| MW
    Bots -->|"HTTPS"| MW
    DevCI -->|"HTTPS"| ScanAPI
    MW --> SSR
    MW -.->|"Fast Read"| KV_OptOut
    SSR -->|"Service Binding RPC / SSE"| ScanAPI
    SSR -->|"Direct Read"| D1
    SSR -->|"Direct Read"| KV_Cache

    ScanAPI --> Turnstile
    ScanAPI --> RateShield
    RateShield --> KV_Cache
    ScanAPI --> KV_OptOut
    ScanAPI --> Core
    Core -->|"Pre-Flight DNS Check"| DoH
    Core -->|"Safe GET/HEAD <=12 Reqs"| Merchant
    ScanAPI -->|"ctx.waitUntil()"| D1
    ScanAPI -->|"ctx.waitUntil()"| KV_Cache
    MediaGen --> R2
    QueueConsumer --> Queue
    QueueConsumer --> Core
    QueueConsumer --> D1
    QueueConsumer --> R2
```

### 1.3 Verified Monthly Infrastructure Cost Model (Zero to 1,000,000 Scans/Month)

All pricing below is grounded in **verified Cloudflare Workers Paid Plan ($5.00/mo)** quotas:
- **Workers:** 10M requests & 30M CPU ms included ($0.30/M req, $0.02/M CPU ms overage; **128 MB RAM**, **10,000 subrequests/req**, **$0 egress**).
- **D1 SQLite:** 25B rows read, 50M rows written, 5 GB storage included ($0.001/M read, $1.00/M write, $0.75/GB overage).
- **Workers KV:** 10M reads, 1M writes, 1M deletes, 1M lists, 1 GB included ($0.50/M read, $5.00/M write overage).
- **R2 Object Storage:** 10 GB storage, 1M Class A ops, 10M Class B ops free/mo ($0.0185/GB-mo, $4.50/M Class A, $0.36/M Class B; **$0 egress**).
- **Queues:** 1M operations/mo included ($0.40/M overage; 1 message = 3 ops: write + read + delete).
- **Workers Rate Limiting Binding (`ratelimits`), Turnstile, Cloudflare Web Analytics:** **$0.00 add-on cost**.
- **Key Cost-Engineering Tricks Built Into Our Architecture:**
  1. Network wait time during `fetch()` uses **0 ms of billable CPU**. Active parsing/scoring CPU averages **~12 ms/fresh scan** and **~3 ms/SSR page**.
  2. Native `ratelimits` binding handles Layer-7 burst throttling at **$0 KV writes**. KV hourly quota writes fire **ONLY on cache-miss fresh scans** (not on cached report views!).
  3. Cloudflare Cache API (`caches.default`) sits in front of KV & R2 for badges (`24h`), OG PNGs (`24h`), and leaderboard queries (`1h`), slashing KV/D1 reads by 80%+.
  4. Tier-2 arbitrary scan rows expire after 30 days via Cron (`< 1.5 GB` D1 total even at scale); only compact `ScanResult` JSON (~8 KB, zero raw HTML) is stored.

| Resource / Cost Driver | **10,000 Scans/mo** *(Launch / Month 1)* | **100,000 Scans/mo** *(Growth / Month 3)* | **1,000,000 Scans/mo** *(Viral — Realistic 70% Cache Hit)* | **1,000,000 FRESH Scans/mo** *(Worst-Case 0% Cache Hit Stress Test)* |
|---|---:|---:|---:|---:|
| **Cloudflare Workers Paid Base** | $5.00 | $5.00 | $5.00 | $5.00 |
| **Workers Requests** *(scans + 2× web/badge/OG views)* | 35K req ($0.00) | 350K req ($0.00) | 3.2M req ($0.00) | 3.2M req ($0.00) |
| **Workers CPU Time** *(~12ms/fresh scan, 3ms/SSR)* | 0.2M ms ($0.00) | 1.8M ms ($0.00) | 10.5M ms ($0.00) | 19.0M ms ($0.00) |
| **Workers KV Reads** *(opt-out + cache + quota)* | 50K ($0.00) | 500K ($0.00) | 4.5M ($0.00) | 4.5M ($0.00) |
| **Workers KV Writes** *(fresh cache + hourly IP quota)* | 12K ($0.00) | 85K ($0.00) | 620K ($0.00) | 2.02M (**$5.10**) |
| **D1 Rows Read / Written / Storage** | 0.5M / 25K / 0.1 GB ($0.00) | 5M / 250K / 0.4 GB ($0.00) | 35M / 1.5M / 2.2 GB ($0.00) | 40M / 3.0M / 6.5 GB (**$1.13**) |
| **R2 (OG PNGs + Open Datasets)** | 0.1 GB ($0.00) | 0.8 GB ($0.00) | 4.5 GB ($0.00) | 12 GB + 200K Class A (**$0.04**) |
| **Queues (Top-10K Weekly Crawl = 40K/mo = 120K ops)** | 15K ops ($0.00) | 60K ops ($0.00) | 120K ops ($0.00) | 120K ops ($0.00) |
| **Workers Observability Logs/Traces** *(5% trace sample)* | Included ($0.00) | Included ($0.00) | ~22M logs (**$1.20**) | ~25M logs (**$3.00**) |
| **Turnstile + CF Web Analytics + Rate Limiting Binding** | $0.00 | $0.00 | $0.00 | $0.00 |
| **Domain Registrar (Amortized `.dev`/`.com` at-cost)** | $1.00 | $1.00 | $1.00 | $1.00 |
| **TOTAL MONTHLY INFRASTRUCTURE COST** | **$6.00 / mo** | **$6.00 / mo** | **$7.20 / mo** | **$15.27 / mo** |
| **Unit Economics (Cost per 1,000,000 Scans)** | — | — | **$7.20 / 1M scans** | **$15.27 / 1M fresh scans** |

> **Result:** Even under an extreme **1,000,000 100%-uncached scans/month** load, total infrastructure cost stays at **$15.27/mo** (and **$7.20/mo** at normal 70% cache hit rates) with **zero egress shock risk**.

---

## 2. Exact Monorepo Folder Structure

Designed as a clean **pnpm + Turborepo TypeScript monorepo** where `packages/scanner-core` has **zero external runtime dependencies** so the exact same scanning & scoring engine powers our Cloudflare Edge Worker, the future open-source CLI (`npx checkoutlabs`), and the GitHub Action (`readiness-check-action`).

```text
checkoutlabs/
├── package.json                          # pnpm workspaces + turbo scripts + root lint/typecheck
├── pnpm-workspace.yaml                   # packages: ["apps/*", "packages/*"]
├── turbo.json                            # Build/test/typecheck dependency DAG
├── tsconfig.base.json                    # Strict TS 5.7+ (noUncheckedIndexedAccess, exactOptionalPropertyTypes)
├── .gitignore                            # Ignores .env*, .dev.vars, .wrangler/, dist/, .next/
├── docs/                                 # Phase 0 Architecture Specs (01..05)
│   ├── 01-legal-compliance-and-trademark-guide.md
│   ├── 02-protocol-specs-and-scoring-rubric.md
│   ├── 03-seo-geo-architecture-and-growth-plan.md
│   ├── 04-system-architecture-security-and-mvp-plan.md
│   └── 05-brand-ux-monetization-and-partnerships.md
│
├── packages/
│   ├── shared/                           # Canonical types, Zod >=4.5 schemas, brand & legal constants
│   │   ├── package.json
│   │   └── src/
│   │       ├── index.ts
│   │       ├── config/
│   │       │   ├── brand.ts              # SINGLE SOURCE OF TRUTH: BRAND_NAME, BRAND_DOMAIN, BOT_UA, OPT_OUT_TXT_PREFIX
│   │       │   └── legal-copy.ts         # Sitewide/Per-report disclaimers + BANNED_DEFAMATION_WORDS linter list
│   │       ├── schemas/
│   │       │   ├── api.ts                # Zod >=4.5.0 request/response contracts (ScanRequest, OptOutRequest, etc.)
│   │       │   └── scan-result.ts        # Canonical ScanResult, TrackScore, CheckResult, ProbeTelemetry (Spec 02 §4)
│   │       └── utils/
│   │           └── svg-escape.ts         # Strict XML/SVG entity escaper for zero-XSS badges & OG templates
│   │
│   ├── scanner-core/                     # ZERO-DEPENDENCY PURE TS ENGINE (Workers + Node.js + CLI + GH Action!)
│   │   ├── package.json                  # "dependencies": {} (Zero runtime deps!)
│   │   └── src/
│   │       ├── index.ts                  # Public API: runDomainScan(input, options, onProgress?)
│   │       ├── security/
│   │       │   ├── domain-normalizer.ts  # Strip proto/port/creds, IDNA Punycode, raw IP reject, TLD blocklists
│   │       │   ├── psl.ts                # Compact embedded Public Suffix List (eTLD+1 & apex<->www sibling calc)
│   │       │   ├── ip-cidr-firewall.ts   # Full IPv4 & IPv6 reserved/private/metadata/NAT64/mapped CIDR matcher
│   │       │   ├── doh-resolver.ts       # DNS-over-HTTPS A/AAAA/TXT resolver + pluggable Node DNS adapter
│   │       │   ├── safe-fetch.ts         # Manual redirect loop (max 3), hop re-validation, 3.5s timeout, byte-cap reader
│   │       │   └── secret-redactor.ts    # Detects & redacts leaked JWK private params ('d') & sk_live_/whsec_ keys
│   │       ├── transport/
│   │       │   ├── probe-budget.ts       # Hard <=12 request cap, semaphore (2 on-demand / 1 batch + 500ms delay)
│   │       │   └── waf-detector.ts       # Detects Cloudflare/Akamai/DataDome/PerimeterX 403/429/503 challenges
│   │       ├── parsers/
│   │       │   ├── robots-rfc9309.ts     # Strict RFC 9309 longest-path-wins parser + Content-Signal + RSL License:
│   │       │   ├── html-extract.ts       # Streaming/bounded HTML stripper, SSR ratio, JSON-LD blocks, WebMCP hints
│   │       │   ├── csp-parser.ts         # CSP Level 3 directive resolver + Stripe/Apple/Google Pay origin matrix
│   │       │   └── permissions-policy.ts # RFC 8941 Structured Fields payment=() parser
│   │       ├── checks/
│   │       │   ├── pillar1-apple-pay.ts  # P1_APPLE_PAY_DOMAIN (0-redirect, non-HTML, hex-JSON + sibling check)
│   │       │   ├── pillar1-transport.ts  # P1_HTTPS_TLS_HSTS
│   │       │   ├── pillar1-headers.ts    # P1_CSP_PAYMENT_SAFETY + P1_PERMISSIONS_POLICY_PAYMENT
│   │       │   ├── pillar1-schema.ts     # P1_STRUCTURED_COMMERCE_SCHEMA (Product/Offer/Return/Shipping)
│   │       │   ├── pillar1-ssr.ts        # P1_STOREFRONT_SSR_HEALTH
│   │       │   ├── pillar2-ucp-ap2.ts    # P2_GOOGLE_UCP (dev.ucp.shopping, AP2 mandate, JWK leak check)
│   │       │   ├── pillar2-acp.ts        # P2_STRIPE_OPENAI_ACP (protocol/transports/services + secret check)
│   │       │   ├── pillar2-a2a-mcp.ts    # P2_A2A_AGENT_CARD + P2_MCP_WEBMCP_DISCOVERY
│   │       │   ├── pillar2-trust-x402.ts # P2_NETWORK_TRUST_AND_X402 (RFC 9421, x402, honest Visa TAP / MC Agent Pay)
│   │       │   ├── pillar3-crawlers.ts   # P3_ROBOTS_AI_CRAWLERS (two-bucket scoring) + P3_LIVE_WAF_REACHABILITY
│   │       │   ├── pillar3-llms-txt.ts   # P3_LLMS_TXT (H1/blockquote/H2 links + llms-full.txt)
│   │       │   └── pillar3-licensing.ts  # P3_CONTENT_LICENSING_GOVERNANCE (Content-Signal, RSL 1.0 XML, W3C TDMRep)
│   │       ├── scoring/
│   │       │   ├── rubric-2026-4.ts      # Dual-track 65/35 math, A+..F cutoffs, WAF -> "N/A", security guardrails
│   │       │   └── fix-registry.ts       # Top 8 copy-paste FixRecommendation templates (Spec 02 §5)
│   │       └── __tests__/
│   │           ├── ssrf-firewall.test.ts # Red-team SSRF / DNS-rebinding / IPv6-mapped / tarpit suite
│   │           ├── parsers.test.ts       # RFC 9309, CSP, TDMRep, UCP/ACP, Apple Pay hex-JSON tests
│   │           └── fixtures/             # 20 anonymized HTML/JSON/robots fixture snapshots
│   │
│   └── cli/                              # Phase 1.5 / Week 3 Open-Source CLI & GitHub Action wrapper
│       ├── package.json                  # Bin: "checkoutlabs" -> wraps @checkoutlabs/scanner-core
│       └── src/index.ts                  # `npx checkoutlabs check example.com --fail-below B`
│
├── apps/
│   ├── scanner-worker/                   # Dedicated Cloudflare Worker: Scanner API, RPC, Badges, OG, Queues, Crons
│   │   ├── package.json
│   │   ├── wrangler.jsonc                # Bindings: DB, SCAN_CACHE, OPT_OUT_KV, ASSETS_R2, CRAWL_QUEUE, BURST_LIMITER
│   │   ├── worker-configuration.d.ts     # AUTO-GENERATED via `wrangler types` (NEVER hand-written!)
│   │   ├── vitest.config.ts              # Uses `@cloudflare/vitest-plugin` (real workerd runtime tests!)
│   │   ├── migrations/
│   │   │   └── 0001_init.sql             # Exact D1 schema (domains, scans, opt_out_requests, monitoring, daily_aggregates)
│   │   └── src/
│   │       ├── index.ts                  # Exports default ExportedHandler<Env> + ScannerService (WorkerEntrypoint)
│   │       ├── router.ts                 # Strict typed route dispatcher + structured JSON error handler
│   │       ├── security/
│   │       │   ├── turnstile.ts          # Fail-closed Siteverify (success + action + hostname allowlist)
│   │       │   ├── rate-limit.ts         # Native BURST_LIMITER + Zero-PII daily-salted HMAC-SHA256 KV quota
│   │       │   └── opt-out-guard.ts      # Instant KV + D1 blocklist check (exact + wildcard eTLD+1)
│   │       ├── handlers/
│   │       │   ├── scan.ts               # POST /api/v1/scan (JSON + SSE TransformStream + ctx.waitUntil persistence)
│   │       │   ├── report.ts             # GET /api/v1/report/:domain (cache-first, zero unauthenticated scans)
│   │       │   ├── rescan.ts             # POST /api/v1/rescan/:domain (Turnstile + 10-min global KV lock)
│   │       │   ├── opt-out.ts            # POST /api/opt-out/initiate & /verify (DoH TXT / .well-known + timingSafeEqual)
│   │       │   ├── leaderboard.ts        # GET /api/leaderboard (D1 indexed queries + daily_aggregates)
│   │       │   ├── badge-svg.ts          # GET /api/badge/:domain.svg (24h edge cache, XSS-safe, N/A WAF support)
│   │       │   ├── og-image.ts           # GET /api/og/:domain (satori + @resvg/resvg-wasm + R2 24h cache)
│   │       │   └── mcp.ts                # POST /api/mcp (Read-only MCP tool: check_store_readiness)
│   │       ├── jobs/
│   │       │   ├── queue-consumer.ts     # Top-1K -> Top-10K polite batch crawler (mode: "batch", concurrency 1)
│   │       │   ├── cron-scheduler.ts     # Weekly Top-10K enqueue + daily aggregate SQL rollup + 30d Tier-2 pruner
│   │       │   └── dataset-exporter.ts   # Writes open CC-BY-4.0 CSV & JSON snapshots to R2
│   │       └── db/
│   │           └── repository.ts         # Parameterized D1 prepared statements (zero SQL string interpolation!)
│   │
│   └── web/                              # Next.js App Router on Cloudflare Workers via `vinext`
│       ├── package.json
│       ├── next.config.ts                # Security headers, strict trailingSlash: false
│       ├── vite.config.ts                # vinext() + @cloudflare/vite-plugin
│       ├── wrangler.jsonc                # Service Binding SCANNER_SERVICE + read bindings DB, SCAN_CACHE, OPT_OUT_KV
│       ├── worker-configuration.d.ts     # AUTO-GENERATED via `wrangler types`
│       ├── public/
│       │   ├── .well-known/
│       │   │   ├── ucp                   # Dogfooded valid UCP reference profile
│       │   │   ├── tdmrep.json           # Dogfooded valid W3C TDMRep array
│       │   │   └── mcp/server-card.json  # Dogfooded MCP Server Card
│       │   ├── llms.txt                  # Dogfooded llmstxt.org directory
│       │   └── llms-full.txt             # Generated full Markdown corpus
│       └── src/
│           ├── middleware.ts             # 4-Layer Crawl-Budget Shield (301/410/X-Robots-Tag) + Accept: text/markdown
│           ├── lib/
│           │   ├── scanner-client.ts     # Calls env.SCANNER_SERVICE (Service Binding RPC) or HTTP fallback
│           │   ├── reports-data.ts       # Direct D1/KV read helpers + 5-gate isCuratedIndexable() evaluator
│           │   └── seo-schema.ts         # JSON-LD builders (WebApplication, TechArticle, Dataset, FAQPage, Breadcrumb)
│           ├── components/
│           │   ├── scanner/              # Client islands ONLY: DomainSearchForm (Turnstile), LiveScanProgress (SSE)
│           │   ├── report/               # Pure Server Components: DualTrackScorecard, EvidenceDrawer, FixTabs, ShareModal
│           │   └── layout/               # Header, Footer (with Mandatory Legal Disclaimer!), neutral Lucide icons ONLY
│           └── app/
│               ├── layout.tsx            # Preloaded font, cookieless CF Web Analytics, zero tracking cookies
│               ├── page.tsx              # / — 1-click utility, live benchmark ticker (curated ONLY!), protocol overview
│               ├── report/[domain]/page.tsx          # SSR/ISR Dual-Tier Scorecard + dynamic generateMetadata
│               ├── leaderboard/page.tsx              # Global Top-1,000 / 10,000 Index Hub
│               ├── leaderboard/[slug]/page.tsx       # Curated platform/category/region indexes
│               ├── compare/[slug]/page.tsx           # Curated platform & protocol comparisons (live SQL stats)
│               ├── protocols/page.tsx                # Protocol directory
│               ├── protocols/[slug]/page.tsx         # 12 deep spec guides + embedded live mini-checker
│               ├── fixes/page.tsx                    # Troubleshooting hub
│               ├── fixes/[slug]/page.tsx             # 15–40 error fix guides + copy-paste patches
│               ├── reports/state-of-agentic-commerce-2027/page.tsx  # Flagship PR report + Dataset JSON-LD
│               ├── badges/page.tsx                   # Compliant rel="nofollow" SVG badge builder
│               ├── api-docs/page.tsx                 # REST API, CLI, GH Action & MCP docs
│               ├── methodology/page.tsx              # Mandatory Legal Page #3 (Open Rubric v2026.4)
│               ├── bot/page.tsx                      # Mandatory Legal Page #4 (User-Agent, rate limits, robots snippet)
│               ├── opt-out/page.tsx                  # Mandatory Legal Page #5 (DNS TXT / .well-known / Dispute portal)
│               ├── terms/page.tsx                    # Mandatory Legal Page #1 (ToS + AUP)
│               ├── privacy/page.tsx                  # Mandatory Legal Page #2 (Zero-PII + GDPR/CCPA/Law 09-08/Paddle)
│               ├── robots.txt/route.ts               # Exact SEO Spec 03 §1.2 robots.txt (allows /report/, welcomes AI bots)
│               ├── sitemap.xml/route.ts              # Dynamic Sitemap Index
│               └── sitemaps/[shard]/route.ts         # static.xml, protocols.xml, fixes.xml, leaderboards.xml, reports-N.xml
│
└── scripts/
    ├── seed-top-1000.ts                  # Curated Tranco/CrUX e-commerce seeder (auto-strips .gov/.mil/.local!)
    └── lint-defamation-copy.ts           # CI check failing build if ANY banned word from Legal Spec 01 §2.2 appears in UI
```

---

## 3. Zero-Compromise Security & SSRF Defense Architecture

### 3.1 Domain Normalization & Input Validation Pipeline (`domain-normalizer.ts`)

Every untrusted string entering `/api/v1/scan`, `/api/v1/report/:domain`, `/api/opt-out/*`, or `/report/[domain]` passes through a deterministic 8-step validation funnel **before any DNS or HTTP operation occurs**:

```ts
// packages/scanner-core/src/security/domain-normalizer.ts
export interface NormalizedTarget {
  canonicalHost: string;          // e.g. "nike.com" or "shop.tesla.com"
  etldPlusOne: string;            // e.g. "nike.com" or "tesla.com"
  siblingHost: string | null;     // apex <-> www. ONLY when scanning apex or www. (Spec 02 §6.4)
  scanPath: string;               // "/" default, or validated product path "/products/shoe"
  isSensitiveTld: boolean;        // .gov, .mil, .int, .gov.uk, .gouv.fr, .gov.ma (excluded from leaderboards)
}
```

1. **Length & Control-Char Guard:** Trim whitespace; reject empty inputs, length `> 2048` chars, null bytes (`\x00`), CR/LF (`\r`, `\n`), or embedded whitespace (anti-ReDoS & header injection).
2. **Scheme & Credential Guard:** If no scheme prefix exists, prepend `https://` solely for WHATWG `new URL()` parsing. Reject any parsed `protocol` other than `"http:"` or `"https:"`. Immediately reject if `url.username !== ""` or `url.password !== ""` (blocks `https://user@127.0.0.1`).
3. **Strict Port Allowlist:** Reject if `url.port !== ""` and not matching default (`"80"` for `http:`, `"443"` for `https:`). Zero probing of ports `8080`, `8443`, `22`, `3306`, `6379`, `2375`, etc.
4. **WHATWG Canonicalization + Raw IP Literal Rejection:** `new URL()` automatically converts Unicode IDNs to ASCII Punycode (`münchen.de` → `xn--mnchen-3ya.de`) **and** canonicalizes sneaky hex/octal/integer IPv4 encodings (`0x7f000001`, `0177.0.0.1`, `2130706433` → `127.0.0.1`). Immediately reject:
   - Any hostname matching IPv4 dotted-quad (`/^\d{1,3}(\.\d{1,3}){3}$/`), pure integer, or containing `:` or brackets `[...]` (IPv6 literals).
5. **Strict RFC 1035 Hostname Grammar:** Strip a single trailing dot if present, lowercase, require total length `<= 253`, require at least 2 labels (`host.includes(".")`), and require every label to match `/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/`.
6. **Hard-Blocked Non-Public / Internal TLDs (Rejected Everywhere — HTTP 400):**
   ```ts
   const HARD_BLOCKED_TLDS = new Set([
     "local", "localhost", "internal", "arpa", "onion", "corp", "lan",
     "home", "localdomain", "intranet", "private", "invalid", "test", "example",
   ]);
   const HARD_BLOCKED_HOSTS = new Set([
     "localhost", "metadata.google.internal", "metadata", "instance-data",
   ]);
   ```
7. **Sovereign / Government Exclusion List (`isSensitiveTld = true` — Excluded from All Automated Leaderboards & Sitemaps per Spec `01 §3.6`):**
   - Exact TLD or multi-label suffix match against: `.gov`, `.mil`, `.int`, `.gov.uk`, `.gouv.fr`, `.gov.ma`, `.gov.au`, `.gov.ca`, `.gc.ca`, `.gob.es`, `.gov.de`, `.bund.de`, `.europa.eu`, `.edu` (batch leaderboard excludes non-commercial `.gov`/`.mil`/`.int` unconditionally).
8. **Public Suffix List (`eTLD+1`) & Sibling Host Calculation:**
   - Extract `etldPlusOne` via embedded PSL table (handles multi-part TLDs like `.co.uk`, `.com.au`, `.co.jp`, `.ma`).
   - Compute `siblingHost` **strictly** if `canonicalHost === etldPlusOne` (`"www." + canonicalHost`) OR `canonicalHost === "www." + etldPlusOne` (`etldPlusOne`). Deep subdomains (`checkout.example.com`) set `siblingHost = null` (Spec `02 §6.4`).

### 3.2 DNS-Rebinding & Redirect-Hop SSRF Firewall (Cloudflare Workers + Portable Engine)

#### How Cloudflare Workers' `fetch()` Behaves on Private IPs — And Why We Still Build Defense-in-Depth

In production Cloudflare Workers, the edge runtime intercepts outbound `fetch()` connections to private/loopback/reserved IP literals and hostnames resolving to private IP ranges, rejecting them with **HTTP 403 (Error 1003)**. **However, relying solely on platform `fetch()` is unacceptable for a Principal Security Architecture** for three concrete reasons:
1. `packages/scanner-core` must also run securely in **Node.js 22+, local `wrangler dev`, CLI, and self-hosted GitHub Actions**, where standard `fetch()` happily connects to `http://169.254.169.254/latest/meta-data/` or `http://127.0.0.1:6379/`.
2. Native `redirect: "follow"` silently follows a merchant's `302 Location: https://opted-out-domain.com/` or `302 Location: http://internal.corp:8080/`, bypassing our Opt-Out Blocklist, TLD rules, and port allowlist!
3. A malicious hostname returning **dual DNS records** (`A: 93.184.216.34` + `A: 10.0.0.5`) can slip past naive single-record checks.

Therefore, `safeFetch()` enforces a **4-Layer SSRF & Anti-Tarpit Shield** on **every single initial request AND every single redirect hop**:

```mermaid
sequenceDiagram
    participant Caller as scanner-core Probe
    participant SF as safeFetch() Loop (max 3 hops)
    participant Opt as Opt-Out & TLD Guard
    participant DoH as DoH Resolver (A + AAAA)
    participant CIDR as IPv4/IPv6 CIDR Firewall
    participant Net as Worker fetch(redirect: "manual")

    Caller->>SF: safeFetch(url, { method, maxRedirects, maxBytes, timeoutMs: 3500 })
    loop hop = 0 to maxRedirects (<= 3)
        SF->>Opt: Validate scheme (http/https), port (80/443), no raw IP, TLD & Opt-Out Blocklist
        alt Blocked Host / Opted Out / Loop Detected
            Opt-->>Caller: Throw SsrfBlockedError / OptOutBlockedError (0 packets sent!)
        end
        SF->>DoH: Parallel GET dns-query?type=A & type=AAAA (2s timeout)
        DoH-->>SF: All resolved IPv4 & IPv6 addresses
        SF->>CIDR: Validate EVERY returned IP against blocked CIDRs
        alt Any IP in Private/Loopback/Metadata/NAT64/Mapped Range OR 0 IPs
            CIDR-->>Caller: Reject Entire Host Immediately (0 HTTP packets sent!)
        end
        SF->>Net: fetch(url, { method, redirect: "manual", signal: AbortSignal.any([3.5s, scanSignal]) })
        Note over Net: CF Edge Runtime ALSO enforces socket-level private IP block (anti-DNS-rebinding!)
        Net-->>SF: Response Headers
        alt Status is 301/302/303/307/308
            SF->>Net: response.body?.cancel() (free socket immediately)
            SF->>SF: Resolve Location header -> nextUrl; increment hop; continue loop
        else Non-2xx (404/403/429/5xx) on non-HTML probe
            SF->>Net: response.body?.cancel() (0 body bytes read!)
            SF-->>Caller: Return headers + status + bytesRead: 0
        else 200 OK
            SF->>Net: readBodyWithCap(response.body, maxBytes) via ReadableStream reader
            Note over SF: Calls reader.cancel() immediately at exact maxBytes (128KB–512KB ceiling!)
            SF-->>Caller: Return BoundedBytes + ProbeTelemetry
        end
    end
```

#### Complete Blocked CIDR Matrix (`ip-cidr-firewall.ts`)

Every `A` and `AAAA` answer MUST pass bitwise CIDR masking (fail-closed on any parse error):

| Family | Blocked CIDR | Purpose / Attack Mitigated |
|---|---|---|
| **IPv4** | `0.0.0.0/8` | "This host" / RFC 1122 unspecified routing |
| **IPv4** | `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16` | RFC 1918 private corporate & VPC networks |
| **IPv4** | `100.64.0.0/10` | RFC 6598 Carrier-Grade NAT (Tailscale / cloud internal VPCs) |
| **IPv4** | `127.0.0.0/8` | IPv4 loopback (`localhost`) |
| **IPv4** | `169.254.0.0/16` | Link-local & AWS/GCP/Azure/DigitalOcean IMDS (`169.254.169.254`) |
| **IPv4** | `192.0.0.0/24`, `192.0.2.0/24`, `198.51.100.0/24`, `203.0.113.0/24`, `192.88.99.0/24`, `198.18.0.0/15` | IETF protocol assignments, TEST-NET, 6to4 anycast, benchmarking |
| **IPv4** | `224.0.0.0/4`, `240.0.0.0/4`, `255.255.255.255/32` | Multicast, reserved Class E, broadcast |
| **IPv6** | `::/128`, `::1/128` | Unspecified & IPv6 loopback |
| **IPv6** | `fc00::/7` | Unique Local Addresses (`fc00::` / `fd00::` internal networks) |
| **IPv6** | `fe80::/10` | Link-local |
| **IPv6** | `ff00::/8` | Multicast |
| **IPv6** | `::ffff:0:0/96`, `::ffff:0:0:0/96`, `64:ff9b::/96`, `64:ff9b:1::/48`, `2002::/16` | **IPv4-mapped, IPv4-translated, NAT64, and 6to4 tunnels** — extract embedded 32-bit IPv4 address and reject if it hits ANY IPv4 blocked CIDR (or unconditionally block `2002::/16` / `64:ff9b::/96`!). |
| **IPv6** | `100::/64`, `2001:db8::/32`, `2001::/32` | Discard-only, Documentation, Teredo |

*(Node.js / CLI Adapter Note: In Node.js/GitHub Action environments, `packages/cli` supplies a custom `undici` dispatcher with a pinned `lookup` callback returning the exact pre-validated public IP from `ip-cidr-firewall.ts`, closing the TOCTOU DNS-rebinding window 100% even outside Cloudflare's edge!)*

#### Anti-Tarpit Streaming Byte-Cap Reader (Anti-OOM on 128 MB Workers)

Following Cloudflare's `workers-best-practices` rule (**never call unbounded `await response.text()` or `await response.arrayBuffer()` on untrusted responses!**), every probe body flows through `readBodyWithCap()`:

```ts
// packages/scanner-core/src/security/safe-fetch.ts
export const HARD_BYTE_CEILINGS = {
  HTML_MAX_BYTES: 512 * 1024,      // 512 KB absolute security ceiling (default operational read: 128 KB)
  JSON_ROBOTS_MAX_BYTES: 128 * 1024, // 128 KB absolute security ceiling (default operational read: 16–64 KB)
  TOTAL_SCAN_MAX_BYTES: 1024 * 1024, // 1 MB hard cap across all <=12 probes combined (< Legal 2 MB limit)
} as const;

export async function readBodyWithCap(
  body: ReadableStream<Uint8Array> | null,
  maxBytes: number,
  signal: AbortSignal
): Promise<{ bytes: Uint8Array; truncated: boolean; bytesRead: number }> {
  if (!body || maxBytes <= 0) {
    await body?.cancel().catch(() => {});
    return { bytes: new Uint8Array(0), truncated: false, bytesRead: 0 };
  }

  const reader = body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  let truncated = false;

  try {
    while (true) {
      if (signal.aborted) {
        await reader.cancel("timeout").catch(() => {});
        throw new Error("PROBE_TIMEOUT_ABORTED");
      }
      const { done, value } = await reader.read();
      if (done) break;
      if (!value || value.byteLength === 0) continue;

      const remaining = maxBytes - total;
      if (value.byteLength >= remaining) {
        chunks.push(value.subarray(0, remaining));
        total += remaining;
        truncated = value.byteLength > remaining;
        await reader.cancel("byte_cap_reached").catch(() => {});
        break;
      }
      chunks.push(value);
      total += value.byteLength;
    }
  } finally {
    reader.releaseLock();
  }

  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return { bytes: out, truncated, bytesRead: total };
}
```

- **Why this defeats 5 GB tarpits AND gzip bombs:** Because `fetch()` decompresses `gzip`/`br`/`zstd` as it feeds `response.body`, `reader.read()` counts **decompressed bytes in flight** and calls `reader.cancel()` at the exact `maxBytes` ceiling (`128 KB` / `512 KB`), paired with `AbortSignal.timeout(3_500)`. Peak memory per concurrent probe never exceeds `~1 MB`.

### 3.3 Zero-PII Rate Limiting, Turnstile & Abuse Shield

Strictly aligned with **Legal Spec `01 §3.5 & §4.1`** and the **Cloudflare Turnstile Spin specification**:

1. **Cloudflare Turnstile (Fail-Closed Server-Side Siteverify):**
   - Required on all browser-initiated mutations: `POST /api/v1/scan` (when triggering a fresh cache-miss scan), `POST /api/v1/rescan/:domain`, and `POST /api/opt-out/initiate`.
   - Each surface sends a dedicated `data-action` (`"scan_domain"`, `"rescan_domain"`, `"opt_out_initiate"`).
   - `apps/scanner-worker/src/security/turnstile.ts` calls `https://challenges.cloudflare.com/turnstile/v0/siteverify` with `AbortSignal.timeout(10_000)` and **fails closed (`403`)** unless ALL THREE hold:
     - `result.success === true`
     - `result.action === expectedAction`
     - `expectedHostnames.has(result.hostname)` (where `env.TURNSTILE_HOSTNAMES` in production strictly contains ONLY our production domain — **never** `localhost` or `127.0.0.1`!).
   - Frontend resets the Turnstile widget (`window.turnstile.reset(widgetId)`) after every attempt because tokens are single-use.
   - **API / CLI / MCP Access:** Authenticated API keys (Phase 2) bypass browser Turnstile and use stricter per-key token buckets; unauthenticated public REST bulk scanning is **hard-blocked** (Spec `01 §3.5`).

2. **Zero-PII Daily-Rotating Salted HMAC-SHA256 IP Hashing (`≤ 24h` TTL):**
   - **Hard Privacy Invariant:** Raw `CF-Connecting-IP` is **NEVER** written to D1, KV, R2, Analytics, or `console.log`.
   - At request time, derive a daily ephemeral HMAC key using Web Crypto:
     ```ts
     // Daily rotating key = HMAC-SHA256(env.RATE_LIMIT_MASTER_SECRET, utcDateYYYYMMDD)
     // Ephemeral IP hash  = base64url(HMAC-SHA256(dailyKey, cfConnectingIp)).slice(0, 24)
     ```
   - Even if KV were dumped, hashes from yesterday are cryptographically un-correlatable with today's hashes and automatically evaporate via strict KV TTLs!

3. **4-Tier Rate-Limiting & Anti-Stampede Controls:**

| Control Layer | Mechanism | Limit / Window | Storage & TTL | Cost Impact |
|---|---|---|---|---|
| **L1: Edge Burst Shield** | Cloudflare Workers native `BURST_LIMITER` binding (`ratelimits`) | `6` requests / `60s` per salted IP hash | Ephemeral PoP RAM (no disk persistence) | **$0.00** (0 KV writes!) |
| **L2: Anonymous Hourly Scan Quota** | KV key `rl:h:<YYYYMMDDHH>:<ipHash>` *(incremented ONLY on cache-miss fresh scans!)* | **`10` unique fresh scans / hour** (Spec `01 §3.5`) | KV `expirationTtl: 3600` (1 hour, strictly `<= 24h`) | Only fires on cache misses! |
| **L3: Global Per-Domain Cooldown & Cache** | KV `scan:v1:<domain>` (`24h`) + KV `rescan:lock:<domain>` (`10m`) | **24h default cache**; max **1 manual re-scan per domain every 10 minutes** globally (Spec `01 §2.3`) | KV `expirationTtl: 86400` / `600` | Prevents viral stampede against target merchants! |
| **L4: Permanent Opt-Out Blocklist** | KV `optout:<exactHost>` & `optout:<etldPlusOne>` backed by D1 `domains` | **0 network packets sent**; `/report/:domain` returns **`HTTP 410 Gone`** + `X-Robots-Tag: noindex, nofollow` | Permanent until owner revocation | Zero wasted crawl compute |

---

## 4. Production Database Schema (Cloudflare D1 / SQLite)

File: `apps/scanner-worker/migrations/0001_init.sql` (applied cleanly via `wrangler d1 migrations apply checkoutlabs-db`).

- **Design Principles:**
  - Hot leaderboard, filter, and sitemap queries run **100% against indexed columns on `domains` and `daily_aggregates`** (zero `json_extract()` scans at read time!).
  - `scans.result_json` stores the canonical `ScanResult` (Spec `02 §4`, ~6–12 KB, all snippets ≤ 512 chars and secret-redacted; raw HTML is **never** persisted).
  - Arbitrary Tier-2 scan rows auto-set `expires_at = +30 days` for automatic daily Cron cleanup, preserving infinite longitudinal history for Curated Tier-1 Top-10,000 stores inside D1's free 5 GB tier.
  - Zero raw PII stored anywhere in free-tier tables (`domains`, `scans`, `daily_aggregates`).

```sql
-- apps/scanner-worker/migrations/0001_init.sql
-- Cloudflare D1 (SQLite) Production Schema — Rubric v2026.4

PRAGMA foreign_keys = ON;

-- ============================================================================
-- 1. DOMAINS: Master Registry, Curation Tier, Opt-Out Status & Latest Snapshot
-- ============================================================================
CREATE TABLE IF NOT EXISTS domains (
  domain                  TEXT PRIMARY KEY,              -- Normalized lowercase host (e.g., "nike.com", "shop.tesla.com")
  etld_plus_one           TEXT NOT NULL,                 -- Registrable root via PSL (e.g., "nike.com", "tesla.com")
  curated_tier            INTEGER NOT NULL DEFAULT 0     -- 0=Arbitrary Tier-2, 1=Launch Top-1K, 2=Top-5K, 3=Top-10K
                          CHECK (curated_tier IN (0, 1, 2, 3)),
  tranco_rank             INTEGER,                       -- Optional external global rank for curation ordering
  platform_tag            TEXT NOT NULL DEFAULT 'unknown'
                          CHECK (platform_tag IN (
                            'shopify', 'woocommerce', 'magento', 'bigcommerce',
                            'sfcc', 'stripe_custom', 'custom_headless', 'unknown'
                          )),
  category_slug           TEXT,                          -- e.g., 'apparel', 'electronics', 'beauty-cosmetics', 'home-goods', 'luxury'
  region_code             TEXT,                          -- e.g., 'US', 'EU', 'UK', 'APAC', 'GLOBAL'
  opt_out_status          TEXT NOT NULL DEFAULT 'active'
                          CHECK (opt_out_status IN ('active', 'opted_out', 'robots_disallowed')),
  opt_out_scope           TEXT NOT NULL DEFAULT 'exact'
                          CHECK (opt_out_scope IN ('exact', 'wildcard_subdomains')),
  is_sensitive_tld        INTEGER NOT NULL DEFAULT 0     -- 1 for .gov/.mil/.int (strictly excluded from leaderboards & sitemaps)
                          CHECK (is_sensitive_tld IN (0, 1)),
  index_eligible          INTEGER NOT NULL DEFAULT 0     -- 1 ONLY when ALL 5 SEO Tier-1 gates pass (Spec 03 §1.2)
                          CHECK (index_eligible IN (0, 1)),

  -- Denormalized latest scan pointers for O(1) leaderboard, compare, & sitemap queries
  latest_scan_id          TEXT,
  latest_rubric_version   TEXT,
  latest_http_status      INTEGER,
  latest_track_a_score    INTEGER,
  latest_track_b_score    INTEGER,
  latest_combined_score   INTEGER,
  latest_grade            TEXT                           -- 'A+'..'F' or 'N/A' (Edge WAF Active)
                          CHECK (latest_grade IS NULL OR latest_grade IN (
                            'A+', 'A', 'A-', 'B+', 'B', 'B-', 'C+', 'C', 'C-', 'D+', 'D', 'F', 'N/A'
                          )),
  latest_readiness_tier   TEXT,
  latest_waf_active       INTEGER NOT NULL DEFAULT 0 CHECK (latest_waf_active IN (0, 1)),
  latest_signal_count     INTEGER NOT NULL DEFAULT 0,

  -- Boolean protocol adoption flags for fast SQL filtering & adoption rate metrics
  has_apple_pay           INTEGER NOT NULL DEFAULT 0 CHECK (has_apple_pay IN (0, 1)),
  has_ucp                 INTEGER NOT NULL DEFAULT 0 CHECK (has_ucp IN (0, 1)),
  has_acp                 INTEGER NOT NULL DEFAULT 0 CHECK (has_acp IN (0, 1)),
  has_ap2                 INTEGER NOT NULL DEFAULT 0 CHECK (has_ap2 IN (0, 1)),
  has_a2a                 INTEGER NOT NULL DEFAULT 0 CHECK (has_a2a IN (0, 1)),
  has_mcp                 INTEGER NOT NULL DEFAULT 0 CHECK (has_mcp IN (0, 1)),
  has_llms_txt            INTEGER NOT NULL DEFAULT 0 CHECK (has_llms_txt IN (0, 1)),
  has_content_licensing   INTEGER NOT NULL DEFAULT 0 CHECK (has_content_licensing IN (0, 1)),
  allows_ai_search_bots   INTEGER NOT NULL DEFAULT 0 CHECK (allows_ai_search_bots IN (0, 1)),

  -- SEO & Scheduler timestamps (ISO-8601 UTC)
  sitemap_lastmod         TEXT,                          -- Updated ONLY when grade or protocol flags materially change!
  last_scanned_at         TEXT,
  next_crawl_after        TEXT,
  created_at              TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  updated_at              TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_domains_etld ON domains(etld_plus_one);
CREATE INDEX IF NOT EXISTS idx_domains_optout ON domains(opt_out_status, etld_plus_one);
CREATE INDEX IF NOT EXISTS idx_domains_sitemap ON domains(index_eligible, curated_tier, domain);
CREATE INDEX IF NOT EXISTS idx_domains_leaderboard_global
  ON domains(curated_tier, opt_out_status, latest_waf_active, latest_combined_score DESC);
CREATE INDEX IF NOT EXISTS idx_domains_leaderboard_platform
  ON domains(platform_tag, curated_tier, opt_out_status, latest_combined_score DESC);
CREATE INDEX IF NOT EXISTS idx_domains_leaderboard_category
  ON domains(category_slug, curated_tier, opt_out_status, latest_combined_score DESC);
CREATE INDEX IF NOT EXISTS idx_domains_crawl_queue
  ON domains(curated_tier, opt_out_status, next_crawl_after ASC);

-- ============================================================================
-- 2. SCANS: Immutable Timestamped Telemetry & Longitudinal History
-- ============================================================================
CREATE TABLE IF NOT EXISTS scans (
  id                      TEXT PRIMARY KEY,              -- Time-ordered UUIDv7 / ULID
  domain                  TEXT NOT NULL REFERENCES domains(domain) ON DELETE CASCADE,
  scan_mode               TEXT NOT NULL
                          CHECK (scan_mode IN ('on_demand', 'rescan', 'batch_crawl', 'api', 'monitor')),
  rubric_version          TEXT NOT NULL,                 -- e.g., '2026.4'
  http_status             INTEGER,                       -- Canonical HTTPS root HTTP status
  track_a_score           INTEGER NOT NULL CHECK (track_a_score BETWEEN 0 AND 100),
  track_b_score           INTEGER NOT NULL CHECK (track_b_score BETWEEN 0 AND 100),
  combined_score          INTEGER NOT NULL CHECK (combined_score BETWEEN 0 AND 100),
  grade                   TEXT NOT NULL
                          CHECK (grade IN ('A+', 'A', 'A-', 'B+', 'B', 'B-', 'C+', 'C', 'C-', 'D+', 'D', 'F', 'N/A')),
  readiness_tier          TEXT NOT NULL,
  waf_active              INTEGER NOT NULL DEFAULT 0 CHECK (waf_active IN (0, 1)),
  signal_count            INTEGER NOT NULL DEFAULT 0,    -- Must be >= 15 for Tier-1 indexation gate
  duration_ms             INTEGER NOT NULL,
  total_bytes_transferred INTEGER NOT NULL,
  result_json             TEXT NOT NULL,                 -- Complete sanitized ScanResult JSON (Spec 02 §4)
  scanned_at              TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  expires_at              TEXT                           -- NULL for curated Tier-1 history; +30d for arbitrary Tier-2
);

CREATE INDEX IF NOT EXISTS idx_scans_domain_history ON scans(domain, scanned_at DESC);
CREATE INDEX IF NOT EXISTS idx_scans_expiry ON scans(expires_at) WHERE expires_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_scans_rubric_date ON scans(rubric_version, scanned_at DESC);

-- ============================================================================
-- 3. OPT_OUT_REQUESTS: Self-Service DNS TXT / .well-known & Legal Audit Trail
-- ============================================================================
CREATE TABLE IF NOT EXISTS opt_out_requests (
  id                      TEXT PRIMARY KEY,              -- UUIDv4 via crypto.randomUUID()
  domain                  TEXT NOT NULL,                 -- Normalized target domain
  scope                   TEXT NOT NULL DEFAULT 'exact'
                          CHECK (scope IN ('exact', 'wildcard_subdomains')),
  request_type            TEXT NOT NULL
                          CHECK (request_type IN ('opt_out', 'false_positive_dispute', 'subdomain_correction', 'reactivation')),
  verification_method     TEXT NOT NULL
                          CHECK (verification_method IN ('dns_txt', 'well_known_file', 'robots_txt', 'verified_role_email', 'legal_counsel')),
  verification_token      TEXT NOT NULL,                 -- 32-byte crypto.getRandomValues() hex token
  status                  TEXT NOT NULL DEFAULT 'pending'
                          CHECK (status IN ('pending', 'verified_removed', 'rejected', 'resolved_dispute', 'revoked')),
  contact_role_email      TEXT,                          -- NULL for Zero-PII self-service DNS TXT opt-outs; corporate role email only for human tickets
  notes                   TEXT,                          -- Sanitized technical dispute or legal verification note
  verified_at             TEXT,
  token_expires_at        TEXT NOT NULL,                 -- Pending verification tokens expire after 48h
  created_at              TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  updated_at              TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_optout_domain_status ON opt_out_requests(domain, status);
CREATE INDEX IF NOT EXISTS idx_optout_pending_expiry ON opt_out_requests(status, token_expires_at);

-- ============================================================================
-- 4. MONITORING_SUBSCRIPTIONS: Phase 2 Paddle MoR & Regression Alerts
--    (ZERO payment card PANs/CVVs ever stored — Paddle is Merchant of Record)
-- ============================================================================
CREATE TABLE IF NOT EXISTS monitoring_subscriptions (
  id                          TEXT PRIMARY KEY,
  paddle_customer_id          TEXT NOT NULL,
  paddle_subscription_id      TEXT UNIQUE,
  plan_tier                   TEXT NOT NULL
                              CHECK (plan_tier IN ('pro_monitor', 'agency', 'api_growth', 'enterprise')),
  subscription_status         TEXT NOT NULL
                              CHECK (subscription_status IN ('active', 'past_due', 'paused', 'canceled')),
  domain                      TEXT NOT NULL,
  check_cadence_hours         INTEGER NOT NULL DEFAULT 24 CHECK (check_cadence_hours IN (1, 6, 12, 24, 168)),
  alert_channel               TEXT NOT NULL CHECK (alert_channel IN ('webhook', 'slack', 'email')),
  alert_destination_encrypted TEXT NOT NULL,             -- AES-256-GCM encrypted webhook URL or corporate email
  alert_on_grade_drop         INTEGER NOT NULL DEFAULT 1 CHECK (alert_on_grade_drop IN (0, 1)),
  alert_on_apple_pay_fail     INTEGER NOT NULL DEFAULT 1 CHECK (alert_on_apple_pay_fail IN (0, 1)),
  alert_on_protocol_regress   INTEGER NOT NULL DEFAULT 1 CHECK (alert_on_protocol_regress IN (0, 1)),
  last_score_snapshot         INTEGER,
  last_notified_at            TEXT,
  next_check_at               TEXT,
  created_at                  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  updated_at                  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_monitor_active_due
  ON monitoring_subscriptions(subscription_status, next_check_at ASC);
CREATE INDEX IF NOT EXISTS idx_monitor_paddle_customer
  ON monitoring_subscriptions(paddle_customer_id);

-- ============================================================================
-- 5. DAILY_AGGREGATES: Pre-Computed Rollups for Leaderboards, Compare & PR Data
-- ============================================================================
CREATE TABLE IF NOT EXISTS daily_aggregates (
  snapshot_date           TEXT NOT NULL,                 -- 'YYYY-MM-DD' UTC
  segment_type            TEXT NOT NULL
                          CHECK (segment_type IN ('global', 'platform', 'category', 'region', 'curated_tier')),
  segment_key             TEXT NOT NULL,                 -- e.g., 'all', 'shopify', 'apparel', 'US', 'tier_1'
  rubric_version          TEXT NOT NULL,                 -- e.g., '2026.4'
  domains_total           INTEGER NOT NULL,
  domains_evaluated       INTEGER NOT NULL,              -- Excludes waf_active = 1 so adoption rates aren't distorted
  domains_waf_active      INTEGER NOT NULL,
  avg_combined_score      REAL NOT NULL,
  median_combined_score   REAL NOT NULL,
  avg_track_a_score       REAL NOT NULL,
  avg_track_b_score       REAL NOT NULL,
  pct_apple_pay_valid     REAL NOT NULL,
  pct_ucp_valid           REAL NOT NULL,
  pct_acp_valid           REAL NOT NULL,
  pct_ap2_valid           REAL NOT NULL,
  pct_a2a_valid           REAL NOT NULL,
  pct_mcp_valid           REAL NOT NULL,
  pct_llms_txt_valid      REAL NOT NULL,
  pct_content_licensing   REAL NOT NULL,
  pct_ai_search_allowed   REAL NOT NULL,
  grade_distribution_json TEXT NOT NULL,                 -- {"A+":14,"A":82,...,"F":31,"N/A":96}
  computed_at             TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  PRIMARY KEY (snapshot_date, segment_type, segment_key, rubric_version)
);

CREATE INDEX IF NOT EXISTS idx_aggregates_lookup
  ON daily_aggregates(segment_type, segment_key, snapshot_date DESC);
```

### Key `wrangler.jsonc` Configuration Blueprint (`apps/scanner-worker/wrangler.jsonc`)

Enforces every requirement in `.gemini/config/plugins/cloudflare/rules/workers.md`: JSONC format, current `compatibility_date`, `nodejs_compat`, Logs **and** Traces explicitly enabled, native bindings, and `wrangler types` generation.

```jsonc
// apps/scanner-worker/wrangler.jsonc
{
  "$schema": "node_modules/wrangler/config-schema.json",
  "name": "checkoutlabs-scanner",
  "main": "src/index.ts",
  "compatibility_date": "2026-12-18",
  "compatibility_flags": ["nodejs_compat"],
  "observability": {
    "enabled": true,
    "logs": { "enabled": true, "head_sampling_rate": 1 },
    "traces": { "enabled": true, "head_sampling_rate": 0.05 }
  },
  "vars": {
    "TURNSTILE_HOSTNAMES": "checkoutlabs.dev,www.checkoutlabs.dev",
    "RUBRIC_VERSION": "2026.4",
    "ENVIRONMENT": "production"
  },
  // Secrets managed strictly via `wrangler secret put` (NEVER in config!):
  // TURNSTILE_SECRET, RATE_LIMIT_MASTER_SECRET, ALERT_ENCRYPTION_KEY, PADDLE_WEBHOOK_SECRET
  "d1_databases": [
    { "binding": "DB", "database_name": "checkoutlabs-db", "database_id": "<PROVISIONED_D1_ID>" }
  ],
  "kv_namespaces": [
    { "binding": "SCAN_CACHE", "id": "<PROVISIONED_CACHE_KV_ID>" },
    { "binding": "OPT_OUT_KV", "id": "<PROVISIONED_OPTOUT_KV_ID>" }
  ],
  "r2_buckets": [
    { "binding": "ASSETS_R2", "bucket_name": "checkoutlabs-assets" }
  ],
  "queues": {
    "producers": [{ "binding": "CRAWL_QUEUE", "queue": "checkoutlabs-batch-crawl" }],
    "consumers": [
      {
        "queue": "checkoutlabs-batch-crawl",
        "max_batch_size": 5,
        "max_batch_timeout": 10,
        "max_concurrency": 4,
        "max_retries": 2,
        "dead_letter_queue": "checkoutlabs-batch-dlq"
      }
    ]
  },
  "unsafe": {
    "bindings": [
      {
        "name": "BURST_LIMITER",
        "type": "ratelimit",
        "namespace_id": "1001",
        "simple": { "limit": 6, "period": 60 }
      }
    ]
  },
  "triggers": {
    "crons": [
      "0 2 * * *",    // Daily 02:00 UTC: compute daily_aggregates, prune >30d Tier-2 scans, refresh R2 dataset
      "0 4 * * 1"     // Weekly Monday 04:00 UTC: enqueue curated Top-1K/10K domains into CRAWL_QUEUE
    ]
  }
}
```
*(After editing `wrangler.jsonc`, always run `pnpm --filter scanner-worker exec wrangler types` so `Env` stays 100% synchronized with zero hand-written interfaces.)*

---

## 5. Streaming Scan UX & Public REST / SSE API Contract

### 5.1 Live Progressive Streaming UX (Sub-5s Interactive Feedback)

To deliver an instant, high-trust live telemetry feel without heavy client JS bundles:
1. User enters `shopify.com` (or `https://shop.example.com/products/shoe`) into the homepage search island (`< 18 KB` gzipped client island including Turnstile invisible widget).
2. Browser fires `POST /api/v1/scan` with `Accept: text/event-stream` and `{ "target": "shopify.com", "turnstileToken": "..." }`.
3. **Cache Hit (`< 50 ms`):** Worker checks `SCAN_CACHE` KV first. If fresh (`< 24h`), immediately flushes `event: cache_hit` + `event: complete` and smoothly redirects/hydrates `/report/shopify.com`.
4. **Live Fresh Scan (`1.8s–4.8s` typical):** Worker opens a `TransformStream` SSE response and passes `onProgress` into `runDomainScan()`. As each phase/check completes, the Worker writes an SSE frame (`0 ms` buffering) while persisting to D1 + KV asynchronously via **`ctx.waitUntil(...)`** after emitting `event: complete`!

#### Exact SSE Event Stream Sequence (`Content-Type: text/event-stream; charset=utf-8`)

```text
event: init
data: {"scanId":"019b32c4-8e2a-7000-8a12-f821c0a3e101","canonicalHost":"shopify.com","cached":false,"rubricVersion":"2026.4"}

event: stage
data: {"step":"ssrf_dns","status":"ok","durationMs":44,"label":"Public DNS verified (A/AAAA validated)"}

event: stage
data: {"step":"robots_preflight","status":"ok","durationMs":195,"label":"robots.txt parsed — AI crawler matrix ready"}

event: check
data: {"checkId":"P1_APPLE_PAY_DOMAIN","track":"track_a_checkout_hygiene","status":"pass","score":25,"maxScore":25,"durationMs":410}

event: check
data: {"checkId":"P1_HTTPS_TLS_HSTS","track":"track_a_checkout_hygiene","status":"pass","score":20,"maxScore":20,"durationMs":460}

event: check
data: {"checkId":"P2_GOOGLE_UCP","track":"track_b_agentic_readiness","status":"pass","score":24,"maxScore":24,"durationMs":720}

event: check
data: {"checkId":"P3_ROBOTS_AI_CRAWLERS","track":"track_b_agentic_readiness","status":"pass","score":22,"maxScore":22,"durationMs":730}

event: complete
data: {"scanId":"019b32c4-8e2a-7000-8a12-f821c0a3e101","reportUrl":"/report/shopify.com","cached":false,"scanResult":{...}}
```

*(If an edge WAF blocks `/` mid-scan, the stream emits `event: waf_detected` followed immediately by `event: complete` with `combinedGrade: "N/A"` and `wafActive: true` — zero delay and zero false `F`.)*

### 5.2 Complete REST API Endpoint Specification

All JSON endpoints enforce `Content-Type: application/json; charset=utf-8`, `X-Content-Type-Options: nosniff`, `X-Robots-Tag: noindex, nofollow`, and consistent structured error payloads `{ "error": "<code_snake_case>", "message": "...", "retryAfterSeconds"?: number }`.

| Endpoint | Method | Auth / Anti-Abuse | Behavior, Caching & Status Codes |
|---|---|---|---|
| **`/api/v1/scan`** | `POST` | Turnstile (`action: "scan_domain"`) + `BURST_LIMITER` + Hourly IP Quota (`10/hr` on cache miss) | Body: `{ "target": string, "turnstileToken": string }`. Supports `Accept: application/json` (returns `200 OK` + `ScanResult`) and `Accept: text/event-stream` (progressive SSE). Checks Opt-Out (`451`/`403 domain_opted_out`), checks 24h KV cache first. Persists to D1 + KV via `ctx.waitUntil()`. Statuses: `200`, `400 invalid_domain`, `403 turnstile_failed`, `422 ssrf_blocked`, `429 rate_limited`, `451 domain_opted_out`. |
| **`/api/v1/report/:domain`** | `GET` | `BURST_LIMITER` only (Zero Turnstile; **NEVER triggers live scans!**) | Read-only cached report retrieval. Normalizes `:domain`. Returns `410 Gone` (`X-Robots-Tag: noindex, nofollow`) if opted out; `404 Not Found` if never scanned (prevents GET-bot compute burn); `200 OK` (`Cache-Control: public, max-age=300, s-maxage=3600`) returning `{ scanResult, meta: { isCurated, peerPercentile, platformMedian, history: [{ scannedAt, combined, trackA, trackB, grade }] } }`. |
| **`/api/v1/rescan/:domain`** | `POST` | Turnstile (`action: "rescan_domain"`) + `BURST_LIMITER` + **10-min Global Per-Domain Cooldown** | Free 1-click refresh button on `/report/:domain` (Spec `01 §2.3`). Checks Opt-Out (`451`), checks `rescan:lock:<domain>` KV key — if locked, returns `429 Too Many Requests` with `Retry-After` seconds. Sets 600s KV lock, runs fresh live scan (supports JSON or SSE), overwrites `SCAN_CACHE`, purges old R2 OG card via `ctx.waitUntil()`, inserts new D1 row, updates `domains`. |
| **`/api/badge/:domain.svg`** | `GET` | Edge Cache (`24h`) | Query params: `?style=flat\|compact&theme=dark\|light&track=combined\|checkout\|agentic`. Returns `200 OK` (`Content-Type: image/svg+xml; charset=utf-8`, `X-Content-Type-Options: nosniff`, `X-Robots-Tag: noindex`, `Cache-Control: public, max-age=3600, s-maxage=86400, stale-while-revalidate=86400`). Strictly XML-escapes all interpolated text. Opted-out domain returns `410 Gone`. WAF-blocked renders Slate `N/A · Edge WAF`. Unscanned renders neutral Slate `Not Scanned`. |
| **`/api/og/:domain`** | `GET` | Edge Cache + R2 Cache (`24h`) | Renders dark-mode `1200×630` PNG via `satori` + `@resvg/resvg-wasm` (`Content-Type: image/png`, `X-Robots-Tag: noindex`). Checks R2 key `og/v1/<rubricVersion>/<domain>/<scanId>.png`; on miss, generates PNG in ~180 ms and writes to R2 via `ctx.waitUntil()`. Zero banned subjective copy; always stamps ISO-8601 UTC date & `Public Endpoint Telemetry`. Opted-out returns `410 Gone`. |
| **`/api/opt-out/initiate`** | `POST` | Turnstile (`action: "opt_out_initiate"`) + `BURST_LIMITER` | Body: `{ "domain": string, "scope": "exact" \| "wildcard_subdomains", "method": "dns_txt" \| "well_known_file", "turnstileToken": string }`. Generates 32-byte crypto token, stores `pending` row in `opt_out_requests` (48h expiry), returns exact DNS TXT record (`_checkoutlabs-optout.<domain> TXT "cl-optout=<token>"`) and `https://<domain>/.well-known/checkoutlabs-optout.txt` instructions. |
| **`/api/opt-out/verify`** | `POST` | Turnstile (`action: "opt_out_verify"`) + `BURST_LIMITER` | Body: `{ "requestId": string, "domain": string, "turnstileToken": string }`. Looks up pending `opt_out_requests`, performs live DoH TXT lookup (`_checkoutlabs-optout.<domain>` OR apex) or `safeFetch` `/.well-known/checkoutlabs-optout.txt`, compares token with **`crypto.subtle.timingSafeEqual`**. On match: atomically updates D1 (`opt_out_status='opted_out'`, `index_eligible=0`), writes permanent key to `OPT_OUT_KV`, purges `SCAN_CACHE` + R2 OG PNGs, returns `200 OK { "status": "verified_removed" }`. |
| **`/api/leaderboard`** | `GET` | Edge Cache (`1h`) | Query: `?platform=&category=&region=&tier=1&sort=combined\|trackA\|trackB&page=1&limit=50` (`limit <= 100`). Reads `domains` (`WHERE curated_tier > 0 AND opt_out_status = 'active' AND is_sensitive_tld = 0`) + latest `daily_aggregates` summary card. Returns `{ aggregates, items, pagination }` in `< 25 ms`. |
| **`/api/mcp`** | `POST` | `BURST_LIMITER` + Per-IP MCP Quota (`20/hr`) | Read-only MCP Streamable HTTP endpoint advertised in `/.well-known/mcp/server-card.json` (Spec `03 §3.2`). Exposes `check_store_readiness(domain)` returning cached `ScanResult` (or running 1 bounded live scan if within quota, honoring Opt-Out & SSRF firewall). |

---

## 6. Core Web Vitals 98+ & Zero-Bloat Frontend Architecture

Every rendering choice in `apps/web` is engineered to pass **Lighthouse Performance `≥ 98`, SEO `100`, Accessibility `≥ 98`, Best Practices `100`** on 4G mobile throttling:

1. **Server Components by Default (`< 25 KB` JS on Content/Report Pages):**
   - `/report/[domain]`, `/leaderboard/*`, `/protocols/*`, `/fixes/*`, `/compare/*`, `/methodology`, `/bot`, `/terms`, `/privacy` render **100% complete semantic HTML + JSON-LD on the server** (zero blank shells, zero client data waterfalls!).
   - Interactive client islands are strictly scoped to tiny leaf components: `DomainSearchForm` (with Turnstile), `LiveScanProgress` (SSE listener), `CopyCodeButton`, `RescanButton`, and `ShareBadgeModal`.
2. **Instant Edge TTFB (`≤ 150 ms` p95):**
   - `apps/web` holds read bindings to `DB`, `SCAN_CACHE`, and `OPT_OUT_KV` plus a Service Binding to `checkoutlabs-scanner`.
   - Curated Tier-1 reports and leaderboards set `Cache-Control: public, s-maxage=3600, stale-while-revalidate=86400` with explicit purge on manual re-scan or opt-out.
3. **Zero Third-Party Bloat & Zero Cookie Banners:**
   - **Zero** GA4, **Zero** Meta Pixel, **Zero** Intercom/Hotjar, **Zero** external third-party logo SVGs/PNGs.
   - Single self-hosted variable font (`Inter` / `JetBrains Mono` subset WOFF2 preloaded with `font-display: swap`), explicit `width`/`height` on all containers (`CLS <= 0.01`), and cookieless Cloudflare Web Analytics.
4. **Edge Middleware Enforcement (`apps/web/src/middleware.ts`):**
   - Enforces the exact 4-Layer Crawl-Budget Shield from Spec `03 §1.2`: `301` canonical normalization, `410 Gone` + `X-Robots-Tag: noindex, nofollow` for `OPT_OUT_KV` hits, `X-Robots-Tag: index, follow` ONLY for verified Tier-1 domains without query params, `X-Robots-Tag: noindex, follow` for Tier-2 arbitrary scans, and `Accept: text/markdown` clean Markdown serving (`Vary: Accept`) on `/protocols/*`, `/fixes/*`, and `/methodology`.

---

## 7. Phased 14-Day MVP Build Sequence & `qa-redteam-auditor` Gates

Every milestone ends with a concrete, verifiable **Binary QA Gate** executed by `qa-redteam-auditor` before advancing.

| Days | Phase & Engineering Deliverables | Key Files Shipped | Binary QA Gate (`qa-redteam-auditor`) |
|---|---|---|---|
| **Day 1–2** | **Monorepo Scaffold, Shared Contracts & D1 Provisioning:** Initialize pnpm + Turborepo workspace, `packages/shared` (canonical `ScanResult`, Zod `>=4.5.0` schemas, single-source `brand.ts`, legal disclaimers), `apps/scanner-worker` `wrangler.jsonc` (Logs + Traces enabled), `migrations/0001_init.sql`, `wrangler types`, CI `lint-defamation-copy.ts` script, and `@cloudflare/vitest-plugin` test runner. | `pnpm-workspace.yaml`, `packages/shared/src/**`, `apps/scanner-worker/wrangler.jsonc`, `migrations/0001_init.sql`, `scripts/lint-defamation-copy.ts` | **Gate 1 (Build & Schema):** `pnpm typecheck` passes with 0 errors; local D1 migration applies cleanly; `wrangler types` matches bindings; `lint-defamation-copy` catches seeded test banned word (`"scam"`, `"broken"`, `"unsafe"`). |
| **Day 3–4** | **Zero-Dep `scanner-core` Transport & SSRF Firewall:** Implement `domain-normalizer.ts`, compact PSL `eTLD+1` + sibling calculator, full IPv4/IPv6/mapped/NAT64 `ip-cidr-firewall.ts`, DoH `A`/`AAAA`/`TXT` resolver, `safe-fetch.ts` (mandatory manual redirect loop max 3 hops, hop re-validation, `3.5s` timeout, streaming `readBodyWithCap`), `probe-budget.ts` (hard `<= 12` cap, concurrency `2` on-demand / `1` + `500ms` batch), `waf-detector.ts`, and `secret-redactor.ts`. | `packages/scanner-core/src/security/**`, `packages/scanner-core/src/transport/**`, `__tests__/ssrf-firewall.test.ts` | **Gate 2 (Red-Team SSRF Audit — HARD BLOCKER):** Unit & workerd tests confirm 100% block on `127.0.0.1`, `0177.0.0.1`, `2130706433`, `169.254.169.254`, `10.0.0.1`, `[::1]`, `[::ffff:127.0.0.1]`, dual-A-record bypass, `302 -> http://169.254.169.254`, port `:8080`, `.local`/`.internal`, 5GB mock stream & gzip bomb capped cleanly at `maxBytes` with `< 5 MB` heap delta. |
| **Day 5–6** | **Protocol Parsers, Dual-Track `2026.4` Rubric & Fix Templates:** Build RFC 9309 `robots.txt` parser, bounded HTML/JSON-LD/WebMCP extractor, CSP Level 3 & Permissions-Policy parsers, all Pillar 1/2/3 checks (Apple Pay 0-redirect hex-JSON + sibling, TLS/HSTS, Schema.org, UCP+AP2 + JWK `d` leak alert, ACP + `sk_live_` alert, A2A v1.0, MCP, RFC 9421/x402, `llms.txt`, `Content-Signal`/RSL 1.0/W3C `tdmrep.json`), Dual-Track `65/35` scorer, **WAF Neutrality (`N/A`)** override, and Top 8 copy-paste fix templates. | `packages/scanner-core/src/parsers/**`, `checks/**`, `scoring/**`, `__tests__/fixtures/**` | **Gate 3 (Protocol Accuracy & Anti-False-Positive Audit):** 20-fixture regression suite passes 100%: SPA `200 text/html` catch-all rejected on all `.well-known/*` & `llms.txt`; Apple Pay `301` fails; Cloudflare WAF `403`/`cf-mitigated` outputs **`N/A`** (NOT `F`); blocking `GPTBot` incurs `0` penalty; W3C `tdmrep.json` string `"1"` rejected; private JWK `d` redacted and caps tier at `checkout_at_risk`. |
| **Day 7–8** | **`apps/scanner-worker` Edge API, SSE Streaming, Turnstile, Opt-Out, Badges & OG:** Implement `WorkerEntrypoint` RPC + HTTP router, `POST /api/v1/scan` (JSON + SSE `TransformStream` + `ctx.waitUntil`), `GET /api/v1/report/:domain`, `POST /api/v1/rescan/:domain` (10m lock), fail-closed Turnstile Siteverify, `BURST_LIMITER` + Zero-PII HMAC-SHA256 hourly KV quota, `/api/opt-out/initiate` & `/verify` (DoH TXT / `.well-known` + `timingSafeEqual`), XSS-escaped `/api/badge/:domain.svg`, and `satori` + `@resvg/resvg-wasm` `/api/og/:domain` cached in R2. | `apps/scanner-worker/src/**` | **Gate 4 (Abuse, Zero-PII & Opt-Out Audit):** Workerd integration tests verify: replayed Turnstile token rejected (`403`); 11th fresh scan in 1h returns `429`; 2nd rescan in 10m returns `429 Retry-After`; **0 raw IPs** in KV/D1/logs; SVG escapes `<script>` in domain parameter; OG PNG returns valid `1200×630` image; end-to-end opt-out immediately purges cache and returns `HTTP 410` + `X-Robots-Tag: noindex, nofollow`. |
| **Day 9–10** | **`apps/web` (`vinext` Next.js App Router), Streaming UI & Mandatory Legal Pages:** Scaffold `apps/web` with `vinext`, Service Binding to `scanner-worker`, 4-Layer Crawl-Budget Shield `middleware.ts`, Homepage 1-click scanner with live SSE check ticker, SSR `/report/[domain]` (Dual-Track scorecard, Timestamped Evidence Drawer, 1-click Re-scan, Copy-Paste Fixes, Share/Slack/Cursor prompt buttons, `rel="nofollow"` badge modal), plus **ALL 5 mandatory legal pages** (`/terms`, `/privacy`, `/methodology`, `/bot`, `/opt-out`) + sitewide/per-report disclaimers (zero third-party logos!). | `apps/web/src/middleware.ts`, `apps/web/src/app/page.tsx`, `report/[domain]/page.tsx`, `terms/`, `privacy/`, `methodology/`, `bot/`, `opt-out/` | **Gate 5 (Legal Copy, Cookieless & SSR Audit):** Fresh Incognito DevTools check confirms **0 tracking cookies**, **0 `localStorage` tracking IDs**, **0 third-party ad/GA4 requests**; `curl -s /report/shopify.com` contains full telemetry HTML without JS; all 5 legal routes live & footer-linked; zero prohibited trademarks or third-party logos in DOM. |
| **Day 11–12** | **pSEO Hubs, Dogfooding & Top-1,000 Polite Batch Crawler:** Ship `/leaderboard`, 10 `/leaderboard/[slug]` hubs, 12 `/protocols/[slug]` & 15 `/fixes/[slug]` guides (each with embedded mini-checker + `TechArticle`/`FAQPage` JSON-LD), `/badges`, `/api-docs`, `/reports/state-of-agentic-commerce-2027` (`Dataset` JSON-LD), dynamic chunked `/sitemap.xml`, `Accept: text/markdown` negotiation, dogfood `/llms.txt` + `/.well-known/ucp` + `/.well-known/mcp/server-card.json` + `/.well-known/tdmrep.json`, Cloudflare Queue batch crawler (`mode: "batch"`, strict RFC 9309, 500ms spacing, `.gov`/`.mil` stripped), and daily aggregate Cron + R2 CSV/JSON exporter. | `apps/web/src/app/leaderboard/**`, `protocols/**`, `fixes/**`, `sitemaps/**`, `public/.well-known/**`, `apps/scanner-worker/src/jobs/**`, `scripts/seed-top-1000.ts` | **Gate 6 (SEO Crawl-Budget & Batch Ethics Audit):** Execute all `curl` assertions from Spec `03 §6.3`: arbitrary Tier-2 URL returns `X-Robots-Tag: noindex, follow` & is absent from sitemaps; `HTTPS://WWW.Nike.com/` returns `301`; opted-out returns `410`; curated Tier-1 returns `200 index, follow`; batch crawler honors `robots.txt` `Disallow: /` and `Crawl-delay` with 0 `.gov`/`.mil` targets seeded. |
| **Day 13–14** | **Production Top-1,000 Seeding, CWV 98+ Tuning, Dogfooding & Launch Cutover:** Deploy both Workers to production, configure DNS/Turnstile production widget (without `localhost`), run curated Top-1,000 polite crawl via `CRAWL_QUEUE`, generate `daily_aggregates` + open R2 CSV/JSON dataset, audit top failures & WAF classifications for false positives, tune Lighthouse mobile performance to `≥ 98`, verify self-scan of our own domain = **A+ (100/100)**, wire GSC + Bing IndexNow, and complete final Go/No-Go sign-off. | Production deployment, live Top-1,000 dataset, GSC/IndexNow live | **Gate 7 (Final Launch Go/No-Go — ALL 3 SPECS):** Pass 100% of **Legal Spec `01 §6`** (10 binary gates) + **SEO Spec `03 §6`** (Lighthouse Perf `≥ 95` target `98+`, SEO `100`, Schema Validator `0` errors, OG unfurls verified on X/LinkedIn/Slack) + self-scan **A+ (100/100)**. Remove staging lock & launch! |

---

## 8. Operational Runbook & Day-1 Production Guardrails

- **Observability & Alerting (Zero-PII):** Both Workers emit structured JSON logs (`console.log(JSON.stringify({ event, domain, durationMs, wafActive, cacheHit, status }))`) with `observability.enabled: true` and `observability.traces.enabled: true` (`5%` trace head sampling). Never log `request.headers.get("cf-connecting-ip")`, `turnstileToken`, or raw `Authorization` headers.
- **Secret Hygiene:** Rotate `RATE_LIMIT_MASTER_SECRET`, `TURNSTILE_SECRET`, `ALERT_ENCRYPTION_KEY`, and `PADDLE_WEBHOOK_SECRET` strictly via `wrangler secret put` — never in `.env` committed to git or `wrangler.jsonc` `vars`.
- **Circuit Breaker for Viral Spikes:** If hourly D1 writes or KV writes ever spike anomalously, flip `vars.ALLOW_ANON_FRESH_SCANS = "false"` via a 5-second `wrangler deploy` — instantly serving 100% cached reports, leaderboards, badges, and curated SEO pages at near-$0 compute while pausing new anonymous scans without downtime!
- **Phase 1.5 Ready (Day 15–21):** Because `packages/scanner-core` is already pure zero-dependency TypeScript, shipping `npx checkoutlabs check <domain>` and the open-source GitHub Action (`checkoutlabs/readiness-check-action`) requires only a thin ~150-LOC Node.js CLI wrapper (`packages/cli`) using pinned-IP `undici` transport — zero rewrite of any protocol check or scoring logic!
