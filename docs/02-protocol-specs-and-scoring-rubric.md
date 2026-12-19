# CheckoutLabs — Protocol Specifications, Verification Logic & Scoring Rubric

> **Document ID:** `02-protocol-specs-and-scoring-rubric.md`  
> **Rubric Version:** `2026.4` (Late-2026 Live Specifications)  
> **Owner:** Principal Web Protocols & Standards Engineering  
> **Design Mandate:** Every check MUST be 100% grounded in verified late-2026 specifications, deterministically inspectable via lightweight public HTTP/HTTPS probes (~30–80 KB total payload per scan), free of false positives, and transparently honest about what passive external scanning can and cannot verify.

---

## Table of Contents

1. [Probe Architecture, Ethical Scanning & Bandwidth Budget](#1-probe-architecture-ethical-scanning--bandwidth-budget)
2. [Verified Late-2026 Protocol Checklist & Validation Rules](#2-verified-late-2026-protocol-checklist--validation-rules)
   - [Pillar 1 — Live Checkout & Digital Wallets (Immediate 2026 Value)](#pillar-1--live-checkout--digital-wallets-immediate-2026-value)
   - [Pillar 2 — Cross-Protocol Agentic Commerce (2026–2030 Blue Ocean)](#pillar-2--cross-protocol-agentic-commerce-20262030-blue-ocean)
   - [Pillar 3 — AI Bot Reachability & Content Licensing](#pillar-3--ai-bot-reachability--content-licensing)
3. [Dual-Track Deterministic Scoring Architecture](#3-dual-track-deterministic-scoring-architecture)
4. [Canonical `ScanResult` TypeScript Output Schema](#4-canonical-scanresult-typescript-output-schema)
5. [Top 8 Production-Ready Copy-Paste Fix Templates](#5-top-8-production-ready-copy-paste-fix-templates)
6. [Edge Cases, Anti-False-Positive Guardrails & Security Constraints](#6-edge-cases-anti-false-positive-guardrails--security-constraints)

---

## 1. Probe Architecture, Ethical Scanning & Bandwidth Budget

CheckoutLabs runs entirely via **stateless, passive, read-only HTTP/HTTPS probes** (no headless browser required for baseline scans, no WAF evasion, no CAPTCHA solving, no User-Agent spoofing).

### Ethical Scanner Identity
- **User-Agent:** `CheckoutLabsBot/1.0 (+https://checkoutlabs.dev/bot)`
- **Honesty Principle:** We NEVER spoof `OAI-SearchBot`, `ApplePay`, or residential browser fingerprints to bypass security controls. If an edge WAF challenges our transparent scanner, we report that transparently (`waf_challenged`) and explain its real-world implication for programmatic agents.
- **SSRF & Safety Controls:** Before issuing any request, the target hostname is normalized and validated against a strict public-IP allowlist (blocking RFC 1918 private IPs, loopback `127.0.0.0/8`, link-local `169.254.0.0/16`, IPv6 ULA/link-local `fc00::/7`, `fe80::/10`, and non-standard ports outside `80`/`443`).

### Lightweight Probe Budget (~30–80 KB Typical / 180 KB Hard Cap)

All independent probes execute in parallel via `Promise.allSettled()` with a **3,500 ms per-request timeout** and an **8,000 ms overall scan deadline**. Responses are read via streaming byte-caps (`ReadableStream` reader aborting immediately at cap) so oversized pages never exhaust worker memory.

| # | Probe Target | Method | Redirect Mode | Byte Cap | Condition |
|---|---|---|---|---|---|
| 1 | `http://<host>/` | `HEAD` (fallback `GET`) | `manual` | 0 B (headers) | Always (HTTP→HTTPS hygiene) |
| 2 | `https://<host><path>` | `GET` | `follow` (max 3 hops) | 128 KB | Always (HTML, headers, JSON-LD, WebMCP, x402) |
| 3 | `https://<host>/.well-known/apple-developer-merchantid-domain-association` | `GET` | **`manual`** | 16 KB | Always (Apple Pay primary host) |
| 4 | `https://<sibling-host>/.well-known/apple-developer-merchantid-domain-association` | `GET` | **`manual`** | 16 KB | Always (`www.` ↔ apex mismatch check) |
| 5 | `https://<host>/.well-known/ucp` | `GET` | `follow` (max 2) | 32 KB | Always (Google UCP & AP2) |
| 6 | `https://<host>/.well-known/acp.json` | `GET` | `follow` (max 2) | 32 KB | Always (OpenAI/Stripe ACP) |
| 7 | `https://<host>/.well-known/agent-card.json` | `GET` | `follow` (max 2) | 32 KB | Always (A2A v1.0 Agent Card) |
| 8 | `https://<host>/robots.txt` | `GET` | `follow` (max 2) | 64 KB | Always (AI bots, `Content-Signal`, RSL `License:`) |
| 9 | `https://<host>/.well-known/tdmrep.json` | `GET` | `follow` (max 2) | 16 KB | Always (W3C TDMRep) |
| 10 | `https://<host>/llms.txt` | `GET` | `follow` (max 2) | 32 KB | Always (`llmstxt.org`) |
| 11 | `https://<host>/llms-full.txt` | `HEAD` | `follow` (max 2) | 0 B | Conditional: only if Probe #10 returns `200` |
| 12 | `https://<host>/.well-known/http-message-signatures-directory` | `GET` | `follow` (max 1) | 16 KB | Always (RFC 9421 / Web Bot Auth directory) |
| 13 | `<rsl-license-url>` | `GET` | `follow` (max 1) | 32 KB | Conditional: only if `License:` or `Link: rel="license"; type="application/rsl+xml"` found (same-origin HTTPS only) |
| 14 | `https://<host>/.well-known/mcp/server-card.json` (fallback `servers.json`) | `GET` | `follow` (max 1) | 16 KB | Optional/Informational (emerging MCP draft) |

*Typical non-agentic store response size:* 404/403 bodies on `.well-known/*` are discarded immediately on non-200 status (`res.body?.cancel()`), keeping typical wire transfer to **~30–65 KB total**.

---

## 2. Verified Late-2026 Protocol Checklist & Validation Rules

### Pillar 1 — Live Checkout & Digital Wallets (Immediate 2026 Value)

#### Check `P1_APPLE_PAY_DOMAIN`: Apple Pay Web Domain Verification
- **Specification:** Apple Pay on the Web (`developer.apple.com`) & Stripe/Adyen/Braintree Payment Method Domain Verification.
- **Exact Endpoint:** `https://<host>/.well-known/apple-developer-merchantid-domain-association` (strictly **no file extension** — `.txt` fails verification).
- **Critical Transport Rules:**
  1. **Zero-Redirect Rule:** Apple's verification crawler **refuses all HTTP 3xx redirects** (`301`, `302`, `307`, `308`). Request MUST be issued with `redirect: "manual"`. Any `3xx` response is a **hard `fail`**.
  2. **Exact HTTP Status:** Must return `200 OK` over HTTPS (TLS 1.2 or TLS 1.3 with modern cipher suites).
  3. **WAF Challenge Detection:** Must NOT include `cf-mitigated: challenge`, Cloudflare Turnstile/Managed Challenge HTML, or `403`/`503` bot-block responses.
  4. **MIME / Non-HTML Guard (SPA Trap):** Must NOT return `Content-Type: text/html` or an HTML payload (`<!doctype html>`, `<html`). Acceptable `Content-Type` values include `text/plain`, `application/octet-stream`, `application/pkcs7-mime`, or empty/unspecified (extensionless static file).
  5. **Deterministic Payload Validation:**
     - Trim leading/trailing ASCII whitespace. Length MUST be `>= 100` bytes and `<= 16,384` bytes.
     - **Verified Hex-Encoded JSON Format (Apple/Stripe Standard):** Matches `/^[0-9a-fA-F]+$/` with even byte count. When hex-decoded to UTF-8 (commonly beginning with ASCII hex `7b22` → `{"`), parses as valid JSON containing domain association metadata (e.g., `version`, `pspId`, `merchantIdentifier`, `signature`, or `createdOn`).
     - **Alternative Raw / CMS Format:** If non-HTML, non-empty, valid ASCII/Base64/JSON (some PSP wrappers/legacy Apple certs), classify as `pass` with `format: "raw_or_cms"` and note verification status.
  6. **`www.` vs. Apex Mismatch Detection:**
     - Probe BOTH the canonical checkout host (e.g., `www.example.com`) and its sibling (`example.com`).
     - If the canonical host passes (`200 OK`, valid payload) AND the sibling returns `301`/`302` to canonical (normal canonical redirect) or `404`, classify as:
       - **`pass`** if canonical host is valid AND matches the site's final canonical HTTPS host (add `info` note if sibling lacks a direct `200`, warning merchants if they ever render Apple Pay on the sibling subdomain).
       - **`warn`** if the user explicitly scanned the apex `example.com` where `.well-known` redirects `301` → `www.example.com` (Apple fails domain registration on `example.com` if registered on apex!).
       - **`fail`** if NEITHER canonical nor scanned host serves a direct `200 OK` valid file.

#### Check `P1_HTTPS_TLS_HSTS`: HTTPS, Canonical Redirects & HSTS Hygiene
- **Exact Probes:** `http://<host>/` (`redirect: "manual"`) and `https://<host>/`.
- **Validation Rules:**
  1. **TLS Validity:** HTTPS connection succeeds with valid certificate chain (TLS 1.2/1.3). Handshake/certificate failure = `fail` (triggers critical Track A guardrail).
  2. **Clean HTTP → HTTPS Redirect:** `http://<host>/` returns `301 Moved Permanently` or `308 Permanent Redirect` directly to `https://...` (max 2 total hops to canonical host, zero redirect loops). `302`/`307` = `warn`; serving `200` over plain HTTP = `fail`.
  3. **HSTS Header (`Strict-Transport-Security`):**
     - `pass`: Present on canonical HTTPS response with `max-age >= 31536000` (1 year). Bonus metadata recorded for `includeSubDomains` and `preload`.
     - `warn`: Present with `max-age < 31536000` or missing entirely.

#### Check `P1_CSP_PAYMENT_SAFETY`: Payment-Safe Content Security Policy (CSP)
- **Specification:** W3C CSP Level 3, PCI DSS v4.0 Req 6.4.3 / 11.6.1, Stripe/Apple Pay/Google Pay CSP documentation.
- **Validation Rules:**
  - Parse enforced `Content-Security-Policy` header (also inspect `Content-Security-Policy-Report-Only` for advisory telemetry without penalizing).
  - Detect wallet/PSP SDK presence in the scanned HTML (`js.stripe.com`, `checkout.stripe.com`, `applepay.cdn-apple.com`, `pay.google.com`, `cdn.shopify.com`, `www.paypal.com/sdk/js`).
  - Resolve effective directives (`script-src` falling back to `default-src`, `frame-src` falling back to `child-src` → `default-src`, `connect-src` falling back to `default-src`, `worker-src` falling back to `child-src` → `script-src` → `default-src`).
  - **Known Wallet Origin Matrix:**
    - **Stripe:**
      - `script-src`: `https://js.stripe.com` (+ `https://checkout.stripe.com` for Embedded Checkout)
      - `frame-src`: `https://js.stripe.com`, `https://hooks.stripe.com` (required for 3DS2 SCA!), `https://checkout.stripe.com`
      - `connect-src`: `https://api.stripe.com`, `https://checkout.stripe.com`
      - `worker-src`: `blob:` (Stripe telemetry/fraud workers)
    - **Apple Pay JS:** `script-src` & `connect-src`: `https://applepay.cdn-apple.com`
    - **Google Pay JS:** `script-src`, `frame-src`, `connect-src`: `https://pay.google.com`
  - **Deterministic Outcomes:**
    - **`fail` (Active Wallet Breakage):** Enforced CSP sets `frame-src 'none'` (breaks 3DS2 & embedded payment iframes), OR page loads a detected PSP (e.g., `js.stripe.com`) whose required `script-src`/`frame-src`/`connect-src` origin is blocked by the CSP (e.g., `js.stripe.com` allowed in `script-src` but `hooks.stripe.com` missing from restrictive `frame-src`!).
    - **`warn` (Missing CSP or Minor Gap):** No enforced CSP header present (wallets are NOT blocked, so merchant is NOT falsely failed; advised to add payment-aware CSP for PCI DSS v4.0), OR enforced CSP omits `worker-src blob:` while using Stripe.
    - **`pass`:** Enforced CSP present and permits all detected wallet origins (or permits standard checkout origins cleanly without dangerous misconfigurations).

#### Check `P1_PERMISSIONS_POLICY_PAYMENT`: `Permissions-Policy` Payment Directive
- **Specification:** W3C Permissions Policy (RFC 8941 Structured Fields) — `payment` policy-controlled feature (required by Payment Request API, Apple Pay JS, Google Pay).
- **Validation Rules:**
  - Inspect `Permissions-Policy` (and legacy `Feature-Policy`) header on canonical HTTPS response.
  - **`fail` (Critical Breakage):** `payment=()` explicitly present — completely disables Apple Pay, Google Pay, and Payment Request API in Chromium/Safari!
  - **`pass` (Optimal):** `payment=(self ...)` or `payment=*` explicitly configured (if cross-origin payment iframes like Stripe are detected, verify origin inclusion such as `payment=(self "https://js.stripe.com")` and add advisory note if omitted).
  - **`pass_implicit` (8/10 pts):** Header omits `payment` directive (browser default permits `self`, which works for same-origin checkouts; recommend explicit declaration for cross-origin wallet iframes).

#### Check `P1_STRUCTURED_COMMERCE_SCHEMA`: Schema.org Commerce JSON-LD
- **Specification:** Schema.org & Google Merchant Center 2026 Structured Data requirements.
- **Extraction:** Parse all `<script type="application/ld+json">` tags inside the first 128 KB of HTML; recursively flatten `@graph` arrays and normalize `@type` (string or array).
- **Automatic Page-Type Classification:**
  - `product`: Page contains `@type: "Product"` or `"ProductGroup"`.
  - `storefront`: Root or collection page without `Product` nodes.
- **Validation Fields:**
  1. **`Organization` / `OnlineStore` / `Store`:** `name`, `url`, `logo`, `sameAs`, optional org-level `hasMerchantReturnPolicy`.
  2. **`Product` / `ProductGroup`:** `name`, `image`, identifier (`sku`, `gtin`, `gtin13`, `gtin14`, `mpn`), `brand`, `offers`.
  3. **`Offer` / `AggregateOffer`:** numeric `price` (or `lowPrice`/`highPrice`), valid 3-letter ISO 4217 `priceCurrency`, valid Schema.org `availability` URL (`InStock`, `OutOfStock`, `PreOrder`, `BackOrder`, `LimitedAvailability`).
  4. **`MerchantReturnPolicy`:** `applicableCountry` (ISO 3166-1 alpha-2), `returnPolicyCategory` (e.g., `https://schema.org/MerchantReturnFiniteReturnWindow`, `MerchantReturnNotPermitted`, `MerchantReturnUnlimitedWindow`), `merchantReturnDays` (when finite window), `returnFees` (`FreeReturn`, `ReturnShippingFees`, `ReturnFeesCustomerResponsibility`).
  5. **`OfferShippingDetails` (`shippingDetails`):** `shippingRate` (`MonetaryAmount` with `value` + `currency`), `shippingDestination` (`DefinedRegion` with `addressCountry`), `deliveryTime` (`ShippingDeliveryTime` with `handlingTime` + `transitTime` `QuantitativeValue`).

#### Check `P1_STOREFRONT_SSR_HEALTH`: Reachability & SSR Parseability
- **Validation Rules:**
  - Canonical HTML returns `200 OK` without edge error (`5xx`).
  - Strip `<script>`, `<style>`, `<noscript>`, `<svg>`, HTML comments. Compute `visibleWordCount` and `textToHtmlRatio = cleanTextBytes / rawHtmlBytes`.
  - Detect empty client-rendered SPA shell (`visibleWordCount < 50` AND root mount container like `<div id="root"></div>` or `<div id="__next"></div>` empty).
  - `pass`: `visibleWordCount >= 150` and `textToHtmlRatio >= 0.05`.
  - `warn`: `50 <= visibleWordCount < 150` or low ratio `< 0.05` (heavy DOM bloat degrading agent/LLM token efficiency).
  - `fail`: Empty SPA shell (`< 50` words) or non-200 HTTP error.

---

### Pillar 2 — Cross-Protocol Agentic Commerce (2026–2030 Blue Ocean)

#### Check `P2_GOOGLE_UCP`: Google Universal Commerce Protocol (`/.well-known/ucp`) & AP2 Mandates
- **Specification:** Universal Commerce Protocol (`ucp.dev`, late-2026 date-versioned spec e.g. `2026-08-25`) & Agent Payments Protocol (`ap2-protocol.org`).
- **Exact Endpoint:** `GET https://<host>/.well-known/ucp` (`Accept: application/json`, unauthenticated public `200 OK`, `Content-Type: application/json`).
- **Deterministic Validation Rules:**
  1. **Root Envelope:** Valid JSON object containing top-level `ucp` object.
  2. **Date-Based Protocol Version:** `ucp.version` matches `/^\d{4}-\d{2}-\d{2}$/` (e.g., `"2026-01-11"`, `"2026-08-25"`).
  3. **Services Map (`ucp.services`):** Object containing at least one namespace key (canonical retail namespace: `dev.ucp.shopping`). Each service binding entry must validate:
     - `version`: `YYYY-MM-DD`
     - `transport`: one of `"rest"`, `"mcp"`, `"a2a"`, `"embedded"`
     - `endpoint`: valid absolute `https://` URI (when transport is `"rest"`, `"mcp"`, or `"a2a"`)
     - `spec` and `schema`: valid `https://` URIs
  4. **Capabilities Map (`ucp.capabilities`):** Object declaring granular capabilities (e.g., `dev.ucp.shopping.checkout`, `dev.ucp.shopping.catalog.lookup`, `dev.ucp.shopping.order`, `dev.ucp.shopping.discount`).
  5. **Payment Handlers (`ucp.payment_handlers` or `payment.handlers`):** Validates declared handler definitions (e.g., `com.google.pay`, `dev.shopify.shop_pay`, PSP handlers) containing `id`/`name`, `version`, and `instrument_schemas`.
  6. **AP2 Mandate Extension Detection:** Inspects `ucp.capabilities` for EITHER:
     - `dev.ucp.common.payment.ap2_mandate` *(canonical late-2026 namespace)*, OR
     - `dev.ucp.shopping.ap2_mandate` *(early-2026 spec namespace — accepted with version info note)*.
     - Verifies `extends` references `dev.ucp.shopping.checkout` (when present) and `spec`/`schema` are valid URIs.
  7. **Cryptographic Signing Keys (`signing_keys`) & Secret-Leak Guard:**
     - If top-level `signing_keys` array is present, validate each entry as a valid public JWK (`kty` in `["EC", "RSA", "OKP"]`, `kid`, `use: "sig"`, recommended baseline `alg: "ES256"` or `"RS256"`).
     - **CRITICAL SECURITY CHECK:** Reject and emit `critical` security alert if ANY private JWK parameters (`d`, `p`, `q`, `dp`, `dq`, `qi`) are leaked in `/.well-known/ucp`!

#### Check `P2_STRIPE_OPENAI_ACP`: OpenAI / Stripe Agentic Commerce Protocol (`/.well-known/acp.json`)
- **Specification:** Agentic Commerce Protocol (OpenAI, Stripe, Meta — `agenticcommerce.dev`, date-versioned e.g. `2026-04-17`).
- **Exact Endpoint:** `GET https://<host>/.well-known/acp.json` (unauthenticated public `200 OK`, `Content-Type: application/json`).
- **Deterministic Validation Rules:**
  1. **`protocol` Object (Required):**
     - `protocol.name === "acp"` (exact lowercase match)
     - `protocol.version` matches `/^\d{4}-\d{2}-\d{2}$/`
     - `protocol.supported_versions`: non-empty array of `YYYY-MM-DD` strings (verify sorted oldest→newest; `warn` if unsorted or missing `protocol.version`).
  2. **`api_base_url` (Required):** Valid absolute `https://` URI (no trailing whitespace, no plain `http://`).
  3. **`transports` (Required):** Non-empty array of valid strings (`"rest"`, `"mcp"`).
  4. **`capabilities` Object (Required):**
     - `capabilities.services`: non-empty array of valid service identifiers (`"checkout"`, `"carts"`, `"product_feed"`, `"orders"`).
     - Optional fields validated if present: `extensions` (string[]), `supported_currencies` (ISO 4217 codes), `supported_locales` (BCP 47 tags).
  5. **Secret-Leak Hygiene Guard:** Scan JSON string for accidentally exposed secrets (`sk_live_`, `sk_test_`, `rk_live_`, `whsec_`, `Bearer `) — discovery manifests must NEVER embed credentials or buyer session tokens.

#### Check `P2_A2A_AGENT_CARD`: Agent2Agent (A2A) Discovery (`/.well-known/agent-card.json`)
- **Specification:** Linux Foundation / Google A2A Protocol v1.0 (`a2a-protocol.org`).
- **Exact Endpoint:** `GET https://<host>/.well-known/agent-card.json` (`200 OK`, `Content-Type: application/json`). *(Optional fallback note: if `agent-card.json` returns 404, optionally note legacy `/.well-known/agent.json` without inflating probe budget unless requested).*
- **Deterministic Validation Rules (A2A v1.0 Schema):**
  - Required fields:
    - `name` (non-empty string)
    - `description` (non-empty string)
    - `version` (non-empty string)
    - `supportedInterfaces` (non-empty array of interface objects containing endpoint URL & protocol binding/version) — *Backward compatibility:* if legacy A2A v0.x top-level `url` string is present without `supportedInterfaces`, mark as `warn` (`"Legacy A2A v0.x schema detected; migrate root 'url' to 'supportedInterfaces'"`) and award partial credit.
    - `capabilities` (object — e.g., `streaming`, `pushNotifications`, `extensions`)
    - `defaultInputModes` (non-empty string array, e.g., `["text/plain", "application/json"]`)
    - `defaultOutputModes` (non-empty string array)
    - `skills` (non-empty array of skill objects with `id`/`name`)

#### Check `P2_MCP_WEBMCP_DISCOVERY`: MCP Server & WebMCP Client Tool Signals
- **Specification:** Model Context Protocol (MCP) RFC 8615 community server-card convention (`/.well-known/mcp/server-card.json` or `servers.json`) + W3C Web Machine Learning Community Group **WebMCP** draft (`navigator.modelContext` / `document.modelContext`).
- **Deterministic Inspection (Explicitly Marked as Emerging / Non-Punitive):**
  1. **Protocol-Embedded MCP:** Detects `"mcp"` transport advertised inside `/.well-known/ucp` (`services.*.transport`) or `/.well-known/acp.json` (`transports`). *(Highest-confidence late-2026 MCP commerce signal!)*
  2. **Well-Known MCP Draft Manifest:** Checks `/.well-known/mcp/server-card.json` (valid JSON with server endpoint/capabilities).
  3. **Passive WebMCP HTML Hints:** Scans initial HTML payload for declarative WebMCP draft attributes (`toolname=`, `tooldescription=`) or inline `modelContext.registerTool` calls.
  - **Honest Limitation Note:** External JS bundles executing `navigator.modelContext.registerTool()` at runtime cannot be observed without headless browser execution; reported as `"passive_html_only"` so engineers know the exact inspection boundary.

#### Check `P2_NETWORK_TRUST_AND_X402`: RFC 9421, Web Bot Auth, x402 & Payment Network Trust (Honest Passive Boundaries)
- **What CheckoutLabs CAN Verify Passively (Deterministic HTTP Checks):**
  1. **RFC 9421 / Web Bot Auth Key Directory:** `GET /.well-known/http-message-signatures-directory` — validates `200 OK`, `application/http-message-signatures-directory+json` or `application/json`, valid JWKS `keys` array (typically `Ed25519` / `OKP` keys for agent operators).
  2. **RFC 9421 Response Negotiation Headers:** Inspects `/` and `.well-known/*` responses for `Accept-Signature`, `Signature-Input`, `Signature`, or `WWW-Authenticate` challenge schemes advertising cryptographic bot auth.
  3. **x402 Machine-to-Machine Payment Signals:** Checks if probed endpoints return `HTTP 402 Payment Required` with a valid `PAYMENT-REQUIRED` header (Base64-decoded JSON containing `x402Version` and `accepts` array with scheme, network, asset, recipient) or advertise `x402` headers.
  4. **Edge WAF Signature Compatibility Signal:** Detects edge WAF/CDN vendor headers (`server: cloudflare`, `cf-ray`, `x-akamai-*`, `x-amzn-waf`) and whether programmatic requests to discovery endpoints receive `cf-mitigated: challenge` / `403`.
- **What CheckoutLabs CANNOT Verify Passively (Explicit Engineering Transparency):**
  - **Visa Trusted Agent Protocol (TAP):** TAP uses *outbound* RFC 9421 HTTP Message Signatures (`Signature-Input` carrying agent-intent tags like `agent-browser-auth` / `agent-payer-auth`, `Signature`, and `Signature-Agent`) sent **from a Visa-registered AI agent** to a merchant's origin/WAF, which validates the signature against Visa's Key Directory. A public third-party scanner **cannot** forge a Visa-registered agent key or observe private WAF TAP verification policies without merchant opt-in.
  - **Mastercard Agent Pay:** Relies on issuer/PSP-side Mastercard Agentic Tokens, cryptographically signed Verifiable Intent Artifacts, and back-channel authorization rails during live checkout. Not inspectable from public unauthenticated HTTP responses.
  - **UI & JSON Representation:** Both Visa TAP and Mastercard Agent Pay are emitted with `status: "not_passively_verifiable"` and **0 points deducted**, paired with an honest explainer and link to merchant-verified active testing.

---

### Pillar 3 — AI Bot Reachability & Content Licensing

#### Check `P3_ROBOTS_AI_CRAWLERS`: Deterministic RFC 9309 AI Crawler Matrix
- **Specification:** RFC 9309 (Robots Exclusion Protocol) — **exact longest-path-match-wins** evaluation with `Allow` winning ties over `Disallow`, wildcard `*` and end-anchor `$` support, and fallback to `User-agent: *` only when no matching specific `User-agent` group exists.
- **Exact Endpoint:** `GET https://<host>/robots.txt` (`200 OK`, cap 64 KB). If `404`, RFC 9309 treats all bots as implicitly allowed (`allow_implicit`). If `5xx` or WAF `403`, crawlers treat access as restricted/ambiguous (`fail` / `blocked`).
- **Two-Bucket Commerce Evaluation Matrix (Path `/` and `/products/`):**

| Crawler Token | Operator | Bucket | Commerce Impact | Scoring Impact |
|---|---|---|---|---|
| `OAI-SearchBot` | OpenAI | **AI Search / Shopping** | ChatGPT Search & Shopping product citations | **Scored (3 pts)** |
| `ChatGPT-User` | OpenAI | **AI Live User Fetch** | Real-time ChatGPT user browsing & price checks | **Scored (3 pts)** |
| `Claude-SearchBot` | Anthropic | **AI Search / Shopping** | Claude web search indexing | **Scored (3 pts)** |
| `Claude-User` | Anthropic | **AI Live User Fetch** | Real-time Claude user-triggered page fetches | **Scored (3 pts)** |
| `PerplexityBot` | Perplexity | **AI Search / Shopping** | Perplexity Search & Buy with Pro index | **Scored (3 pts)** |
| `Googlebot` | Google | **Search / AI Mode** | Google Search, Shopping Graph & AI Mode grounding | **Scored (3 pts)** |
| `Perplexity-User` | Perplexity | **AI Live User Fetch** | User-triggered Perplexity fetch (telemetry) | Telemetry / Advisory |
| `GPTBot` | OpenAI | **AI Model Training** | LLM pre-training / fine-tuning | **Neutral (0 penalty to block!)** |
| `ClaudeBot` | Anthropic | **AI Model Training** | LLM training crawler | **Neutral (0 penalty to block!)** |
| `Google-Extended` | Google | **AI Training Opt-Out** | Gemini training / grounding opt-out token | **Neutral (0 penalty to block!)** |
| `Applebot-Extended` | Apple | **AI Training Opt-Out** | Apple Intelligence training opt-out token | **Neutral (0 penalty to block!)** |
| `Meta-ExternalAgent` | Meta | **AI Model Training** | Meta Llama training crawler | **Neutral (0 penalty to block!)** |

> **Why Bucket Separation Matters:** Merchants have every right to block LLM model training (`GPTBot`, `ClaudeBot`, `Meta-ExternalAgent`, `Applebot-Extended`, `Google-Extended`). Blocking training bots while **allowing** live AI search/shopping bots (`OAI-SearchBot`, `ChatGPT-User`, `Claude-SearchBot`, `Claude-User`, `PerplexityBot`, `Googlebot`) is the 2026 gold standard and earns **100% full crawler score**.

#### Check `P3_LIVE_WAF_REACHABILITY`: Live HTTP Programmatic Reachability
- **Validation Rules:** Evaluate HTTP status and edge mitigation headers on `/` and `/robots.txt` using our honest, non-spoofed `CheckoutLabsBot/1.0` client:
  - `open` (`pass`): HTTP `200 OK`, no WAF challenge header or interstitial body.
  - `waf_challenged` (`warn`): HTTP `403`/`503`/`200` containing `cf-mitigated: challenge`, Cloudflare Turnstile/Managed Challenge HTML markers (`__cf_chl_opt`, `Just a moment...`), Akamai Bot Manager, DataDome (`x-datadome`), or PerimeterX challenge. Warns that unauthenticated AI shopping agents may be rejected unless Verified Bot / Web Bot Auth rules are configured.
  - `rate_limited` (`warn`): HTTP `429 Too Many Requests` (capture `Retry-After`).
  - `blocked_or_error` (`fail`): Unconditional `403` without challenge metadata, `5xx`, or connection timeout.

#### Check `P3_LLMS_TXT`: AI Navigation Files (`llms.txt` & `llms-full.txt`)
- **Specification:** `llmstxt.org` Markdown discovery standard.
- **Exact Probes:** `GET https://<host>/llms.txt` (cap 32 KB) + conditional `HEAD https://<host>/llms-full.txt`.
- **Validation Rules (`llms.txt`):**
  1. HTTP `200 OK`, `Content-Type` is NOT `text/html` (reject SPA catch-all!), body does not start with `<!doctype` or `<html`.
  2. **Required H1:** First non-empty line matches `/^#\s+.+/` (exact project/store name).
  3. **Recommended Blockquote Summary:** Immediate blockquote block matching `/^>\s+.+/` summarizing the store/catalog.
  4. **Structured Links:** Contains at least one H2 section (`/^##\s+.+/m`) with Markdown links (`/-\s+\[[^\]]+\]\(https?:\/\/[^)]+\)/`).
  5. **`llms-full.txt` Check:** `HEAD` returns `200 OK` with non-HTML `Content-Type` (and `Content-Length > 0` if provided).

#### Check `P3_CONTENT_LICENSING_GOVERNANCE`: Cloudflare `Content-Signal`, RSL 1.0 & W3C TDMRep
Three interoperable 2026 machine-readable governance standards are inspected:
1. **Cloudflare `Content-Signal` Directive:**
   - Parse `Content-Signal:` lines in `/robots.txt` (and optional `Content-Signal` HTTP response header on `/`).
   - Extract key-value tokens matching `(search|ai-input|ai-train)=(yes|no)`.
   - Flag contradiction warning if `robots.txt` allows `OAI-SearchBot` while `Content-Signal` sets `ai-input=no` (advisory clarity check!).
2. **RSL 1.0 (Really Simple Licensing — `rslstandard.org`):**
   - Detect global `License: https://...` directive in `/robots.txt`, AND/OR HTTP `Link` response header containing `rel="license"` and `type="application/rsl+xml"`.
   - If same-origin HTTPS license URL is found, fetch once (max 32 KB) and validate XML structure:
     - Root element `<rsl` with namespace `https://rslstandard.org/rsl`
     - Contains `<content` and `<license>` containing `<permits>` / `<prohibits>` (taxonomy: `ai-train`, `ai-input`, `ai-index`, `search`) and/or `<payment>`.
3. **W3C TDM Reservation Protocol (`/.well-known/tdmrep.json`):**
   - Probe `GET https://<host>/.well-known/tdmrep.json` (`200 OK`, `Content-Type: application/json`).
   - **Strict W3C Schema Validation:** Root MUST be a **JSON Array** (`Array.isArray(doc) === true`, non-empty). Every rule object MUST contain:
     - `location`: non-empty string path pattern (e.g., `"/"`)
     - `tdm-reservation`: strict integer `0` or `1` (NOT boolean, NOT string `"1"` — per W3C spec, invalid types are ignored by agents!)
     - `tdm-policy` *(optional)*: valid `https://` URI pointing to machine-readable ODRL/JSON-LD policy.
   - Also detect HTTP header `tdm-reservation: 1` / `0` and HTML `<meta name="tdm-reservation" content="1">` on `/`.

---

## 3. Dual-Track Deterministic Scoring Architecture

### Solving the "Everyone Gets an F" Trap
In late 2026, fewer than 2% of live e-commerce stores expose `/.well-known/ucp` or `/.well-known/acp.json`. A naive single weighted average that assigns 40–50% weight to UCP/ACP would hand **98% of healthy, high-converting Shopify and Stripe merchants an "F"**—causing engineers and founders to dismiss the tool immediately.

CheckoutLabs solves this with **two mathematically independent 0–100 tracks** plus a **transparent Combined Readiness Index (`rubricVersion: "2026.4"`)**:

```
┌────────────────────────────────────────────────────────────────────────────┐
│  TRACK A: Live Checkout & Commerce Hygiene (0–100, A+ to F)                │
│  "What protects your checkout conversion & Google Shopping revenue TODAY"  │
│  Weight in 2026 Combined Index: 65%                                        │
├────────────────────────────────────────────────────────────────────────────┤
│  TRACK B: Agentic Commerce & AI Readiness (0–100, A+ to F)                 │
│  "How discoverable & transactable your store is for AI Shopping Agents"    │
│  Weight in 2026 Combined Index: 35%                                        │
│  • 50 pts achievable in 15 min TODAY (AI Search Bots + llms.txt + Policy)  │
│  • 50 pts for live Agentic Protocols (UCP/AP2, ACP, A2A, MCP)              │
└────────────────────────────────────────────────────────────────────────────┘
```

### Track A — Live Checkout & Commerce Hygiene Rubric (`100 pts` Exact)

| Check ID | Component | Max Pts | Deterministic Point Allocation |
|---|---|---:|---|
| `P1_APPLE_PAY_DOMAIN` | Apple Pay `.well-known` Verification | **25** | `25`: Canonical `200 OK` (0 redirects), valid hex-JSON/association payload, no apex/`www.` break.<br>`18`: Canonical valid `200 OK`, but scanned sibling mismatches or redirects.<br>`8`: `200 OK` non-HTML payload of unverified format.<br>`0`: `404`, `3xx` redirect, `cf-mitigated`, or `200 text/html` SPA fallback. |
| `P1_HTTPS_TLS_HSTS` | HTTPS, Clean Redirects & HSTS | **20** | Valid TLS 1.2/1.3 (`8`) + Clean `301`/`308` HTTP→HTTPS ≤2 hops (`6`; `302`/`307` = `3`) + HSTS `max-age >= 31536000` (`6`; shorter HSTS = `3`; missing = `0`). |
| `P1_CSP_PAYMENT_SAFETY` | Payment-Safe CSP | **10** | `10`: Enforced CSP present & allows detected/standard wallet origins cleanly.<br>`7`: No enforced CSP (wallets unaffected; PCI v4.0 hardening advised).<br>`5`: Minor CSP warning (e.g., missing `worker-src blob:` with Stripe).<br>`0`: Active wallet blockage (`frame-src 'none'` or blocked detected PSP origin). |
| `P1_PERMISSIONS_POLICY_PAYMENT` | `Permissions-Policy: payment` | **10** | `10`: Explicitly allows `payment=(self ...)` or `payment=*`.<br>`8`: Omitted (browser defaults to `self`).<br>`0`: Explicitly blocked via `payment=()` (**Critical Wallet Breakage**). |
| `P1_STRUCTURED_COMMERCE_SCHEMA` | Schema.org Commerce JSON-LD | **25** | **If Product Page (`pageType === "product"`):** `Product` core (`7`) + `Offer` (`price`/`priceCurrency`/`availability`) (`8`) + `MerchantReturnPolicy` (`5`) + `OfferShippingDetails` (`5`).<br>**If Storefront (`pageType === "storefront"`):** `Organization`/`OnlineStore` + `WebSite` (`12`) + Store-level `MerchantReturnPolicy` or `OfferCatalog`/`Product` snippet (`8`) + Clean Canonical + OpenGraph commerce tags (`5`). |
| `P1_STOREFRONT_SSR_HEALTH` | Reachability & SSR Parseability | **10** | Clean `200 OK` HTML (`5`) + SSR visible content (`>=150` words & `textToHtmlRatio >= 0.05` = `5`; `50–149` words or `<0.05` ratio = `3`; empty SPA shell = `0`). |
| **TRACK A TOTAL** | | **100** | |

### Track B — Agentic Commerce & AI Readiness Rubric (`100 pts` Exact)

| Check ID | Component | Max Pts | Deterministic Point Allocation |
|---|---|---:|---|
| `P3_ROBOTS_AI_CRAWLERS` | AI Search & Shopping Bot Policy | **22** | Parseable `robots.txt` (`4`) + `3 pts` each for allowing `OAI-SearchBot`, `ChatGPT-User`, `Claude-SearchBot`, `Claude-User`, `PerplexityBot`, `Googlebot` (`18`). *(Blocking training bots incurs **0 penalty**!)* |
| `P3_LIVE_WAF_REACHABILITY` | Programmatic Agent Reachability | **8** | `8`: `open` (HTTP `200` clean response).<br>`2`: `waf_challenged` (e.g., `cf-mitigated: challenge`) or `rate_limited` (`429`).<br>`0`: Unconditional `403` / `5xx` / timeout. |
| `P3_LLMS_TXT` | `llms.txt` & `llms-full.txt` | **10** | Valid `llms.txt` with H1 + blockquote + section links (`7`; H1-only partial = `4`) + `llms-full.txt` `HEAD 200` non-HTML (`3`). |
| `P3_CONTENT_LICENSING_GOVERNANCE` | Content Governance (`Content-Signal` / TDMRep / RSL 1.0) | **10** | `10`: 2+ valid, non-contradictory standards implemented.<br>`7`: 1 valid standard (`Content-Signal` in `robots.txt` OR valid W3C `tdmrep.json` array OR valid RSL 1.0 `<rsl>` XML).<br>`0`: None declared. *(No forced redundancy penalty!)* |
| `P2_AGENTIC_CHECKOUT_CORE` | Primary Agentic Checkout (`UCP` **OR** `ACP`) | **24** | `24`: Either `/.well-known/ucp` OR `/.well-known/acp.json` passes full schema validation.<br>`12`: Manifest exists (`200` valid JSON) with partial/malformed fields.<br>`0`: Neither protocol published. *(No double-jeopardy if a merchant adopts Shopify/Google UCP or Stripe/OpenAI ACP first!)* |
| `P2_AGENTIC_MULTI_PROTOCOL` | Cross-Protocol Interoperability (`UCP` **AND** `ACP`) | **8** | `8`: BOTH `/.well-known/ucp` AND `/.well-known/acp.json` pass full schema validation.<br>`0`: Single or zero checkout protocols. |
| `P2_AGENTIC_TRUST_MANDATES` | Cryptographic Mandates & Machine Trust | **6** | `6`: UCP AP2 mandate (`dev.ucp.common.payment.ap2_mandate` or `dev.ucp.shopping.ap2_mandate`) + valid public `signing_keys` (no private key leak!), **OR** ACP with dual `["rest", "mcp"]` transports + zero credential leaks, **OR** valid RFC 9421 `/.well-known/http-message-signatures-directory` / `x402` header. *(Private key leak forces `0` + critical alert!)* |
| `P2_A2A_AGENT_CARD` | A2A Agent Card (`/.well-known/agent-card.json`) | **8** | `8`: Valid A2A v1.0 schema (`supportedInterfaces`, `skills`, `capabilities`, modes).<br>`5`: Legacy A2A v0.x schema (flat `url` or `/.well-known/agent.json`).<br>`0`: Not present or invalid. |
| `P2_MCP_WEBMCP_DISCOVERY` | MCP / WebMCP Tool Discovery | **4** | `4`: `"mcp"` transport declared in valid UCP/ACP manifest, OR valid `/.well-known/mcp/server-card.json`, OR declarative WebMCP HTML signals.<br>`0`: None detected. |
| **TRACK B TOTAL** | | **100** | |

### Grade Scale, Combined Score Formula & Readiness Tiers

#### Deterministic Grade Mapping (Track A, Track B, and Combined)
| Score Range | Grade | Score Range | Grade | Score Range | Grade |
|---:|:---:|---:|:---:|---:|:---:|
| `95–100` | **A+** | `75–79` | **B** | `55–59` | **C-** |
| `90–94` | **A** | `70–74` | **B-** | `50–54` | **D+** |
| `85–89` | **A-** | `65–69` | **C+** | `40–49` | **D** |
| `80–84` | **B+** | `60–64` | **C** | `0–39` | **F** |

#### Combined Score & Guardrails
```ts
const combinedScore = Math.round(trackA.score * 0.65 + trackB.score * 0.35);
```
- **Critical Hygiene Guardrail:** If `trackA.score < 50` OR HTTPS fails OR a private key/secret leak is detected, the Readiness Tier is capped at `"checkout_at_risk"` regardless of `trackB.score`.

#### Real-World Calibration Verification (Proving Zero "Everyone Gets an F" Distortion)

| Store Archetype (Late 2026) | Track A | Track B | Combined | Readiness Tier Badge |
|---|---:|---:|---:|---|
| **Broken Store** (Apple Pay 301 redirect + `payment=()` + WAF blocks AI) | `42` (**D**) | `10` (**F**) | `31` (**F**) | `checkout_at_risk` — **Checkout At Risk** |
| **Typical Healthy Shopify/Stripe Store** (Apple Pay + Schema + AI Search allowed, no UCP/ACP yet) | `92` (**A**) | `30` (**F**) | `70` (**B-**) | `checkout_ready` — **Checkout Ready · Agentic Opportunity** |
| **AI-Optimized Store** (Above + `llms.txt` + `Content-Signal`/`tdmrep.json`, no UCP/ACP yet) | `92` (**A**) | `50` (**D+**) | `77` (**B**) | `ai_discoverable` — **AI-Discoverable Commerce** |
| **Single-Protocol Agentic Store** (Above + live UCP *or* live ACP) | `94` (**A**) | `78` (**B**) | `88` (**A-**) | `agentic_ready` — **Agentic Checkout Ready** |
| **Full Agentic Pioneer** (UCP+AP2 + ACP + A2A + MCP + impeccable Track A) | `98` (**A+**) | `96` (**A+**) | `97` (**A+**) | `agentic_pioneer` — **Agentic Commerce Pioneer** |

---

## 4. Canonical `ScanResult` TypeScript Output Schema

Designed for drop-in use inside `packages/shared/src/types/scan.ts` (Cloudflare Workers scanner, D1 persistence, JSON API, and Next.js/React scorecard UI).

```ts
export type LetterGrade =
  | "A+" | "A" | "A-"
  | "B+" | "B" | "B-"
  | "C+" | "C" | "C-"
  | "D+" | "D" | "F";

export type CheckStatus =
  | "pass"
  | "warn"
  | "fail"
  | "info"
  | "not_applicable"
  | "not_passively_verifiable";

export type Severity = "critical" | "high" | "medium" | "low" | "info";

export type TrackId = "track_a_checkout_hygiene" | "track_b_agentic_readiness";

export type PillarId =
  | "pillar_1_live_checkout"
  | "pillar_2_agentic_protocols"
  | "pillar_3_ai_crawlers_licensing";

export type ReadinessTier =
  | "agentic_pioneer"      // Track A >= 85 && Track B >= 85
  | "agentic_ready"        // Track A >= 75 && Track B >= 65
  | "ai_discoverable"      // Track A >= 70 && Track B >= 45
  | "checkout_ready"       // Track A >= 70 && Track B < 45
  | "needs_attention"      // Track A 50..69
  | "checkout_at_risk";    // Track A < 50 or critical security/TLS failure

export interface ProbeTelemetry {
  id: string;
  url: string;
  method: "GET" | "HEAD";
  redirectMode: "manual" | "follow";
  statusCode: number | null;
  finalUrl: string | null;
  redirectHops: number;
  contentType: string | null;
  bytesRead: number;
  durationMs: number;
  wafMitigated: boolean;
  error: string | null;
}

export interface EvidenceRecord {
  label: string;
  value: string;
  url?: string;
  snippet?: string; // Truncated <= 512 chars, strictly sanitized
}

export interface FixRecommendation {
  fixId: string; // Maps to template registry e.g. "FIX_CF_WAF_APPLE_PAY"
  title: string;
  impactSummary: string;
  estimatedMinutes: number;
  platforms: Array<"cloudflare" | "nginx" | "vercel" | "shopify" | "generic">;
  codeLanguage: "json" | "nginx" | "text" | "html" | "xml" | "hcl";
  codeSnippet: string;
  docUrl?: string;
}

export interface CheckResult {
  id: string; // e.g., "P1_APPLE_PAY_DOMAIN"
  pillar: PillarId;
  track: TrackId;
  title: string;
  status: CheckStatus;
  severity: Severity;
  score: number;
  maxScore: number;
  summary: string;
  details: string;
  evidence: EvidenceRecord[];
  remediation?: FixRecommendation;
}

export interface TrackScore {
  id: TrackId;
  label: string;
  score: number;    // 0..100 integer
  maxScore: 100;
  grade: LetterGrade;
  passedCount: number;
  warnCount: number;
  failedCount: number;
}

export interface CrawlerPolicyEntry {
  userAgent: string;
  operator: string;
  bucket: "ai_search_shopping" | "ai_live_user" | "ai_training_opt_out";
  scored: boolean;
  rootAllowed: boolean;
  productsAllowed: boolean;
  matchedRule: string | null; // e.g., "Allow: /" or "Disallow: /" or "implicit_allow"
  matchedGroup: string;       // e.g., "OAI-SearchBot" or "*"
}

export interface DetectedSignals {
  pageType: "product" | "storefront";
  detectedPlatform: "shopify" | "woocommerce" | "magento" | "bigcommerce" | "stripe_custom" | "unknown";
  detectedWallets: Array<"stripe" | "apple_pay" | "google_pay" | "shop_pay" | "paypal">;
  cdnOrWaf: "cloudflare" | "fastly" | "akamai" | "cloudfront" | "vercel" | "unknown";
  reachability: "open" | "waf_challenged" | "rate_limited" | "blocked_or_error";
  protocols: {
    applePayDomainVerified: boolean;
    applePaySiblingMismatch: boolean;
    ucpVersion: string | null;
    ucpAp2Mandate: boolean;
    acpVersion: string | null;
    acpTransports: Array<"rest" | "mcp">;
    a2aVersion: "1.0" | "0.x_legacy" | null;
    mcpDiscovered: boolean;
    webMcpHintDetected: boolean;
    rfc9421Directory: boolean;
    x402Detected: boolean;
    llmsTxtValid: boolean;
    llmsFullTxtPresent: boolean;
    contentSignal: {
      raw: string | null;
      search: "yes" | "no" | "unset";
      aiInput: "yes" | "no" | "unset";
      aiTrain: "yes" | "no" | "unset";
    };
    tdmRepValid: boolean;
    tdmReservation: 0 | 1 | null;
    rslLicenseUrl: string | null;
    rslXmlValid: boolean;
  };
  schemaOrg: {
    hasOrganization: boolean;
    hasProduct: boolean;
    hasOffer: boolean;
    hasPriceAndCurrency: boolean;
    hasAvailability: boolean;
    hasMerchantReturnPolicy: boolean;
    hasOfferShippingDetails: boolean;
  };
  ssrMetrics: {
    rawHtmlBytes: number;
    visibleWordCount: number;
    textToHtmlRatio: number;
    emptySpaShellDetected: boolean;
  };
  securityAlerts: string[]; // e.g., "PRIVATE_JWK_LEAK_IN_UCP", "SECRET_KEY_IN_ACP"
}

export interface ScanResult {
  scanId: string;
  rubricVersion: "2026.4";
  scannedAt: string; // ISO 8601 UTC timestamp
  inputUrl: string;
  canonicalUrl: string;
  hostname: string;
  siblingHostname: string; // apex <-> www.
  durationMs: number;
  totalBytesTransferred: number;

  scores: {
    combined: number;          // round(0.65 * trackA + 0.35 * trackB)
    combinedGrade: LetterGrade;
    readinessTier: ReadinessTier;
    readinessLabel: string;
    trackA: TrackScore;
    trackB: TrackScore;
    weights: { trackA: 0.65; trackB: 0.35 };
    guardrailTriggered: string | null;
  };

  signals: DetectedSignals;
  crawlerMatrix: CrawlerPolicyEntry[];
  checks: CheckResult[];
  topFixes: FixRecommendation[]; // Sorted by (pointsRecoverable DESC, estimatedMinutes ASC)
  probes: ProbeTelemetry[];

  transparencyNotice: {
    passiveOnly: true;
    scannerUserAgent: string;
    nonVerifiableProtocols: Array<{
      protocol: "visa_tap" | "mastercard_agent_pay" | "webmcp_runtime_js";
      reason: string;
    }>;
  };
}
```

---

## 5. Top 8 Production-Ready Copy-Paste Fix Templates

### Fix 1 (`FIX_CF_WAF_APPLE_PAY`): Cloudflare WAF Skip Rule for Apple Pay `.well-known`
*Fixes silent Apple Pay verification failures caused by Cloudflare Managed Challenges, Bot Fight Mode, or Geo-Blocking.*

**Cloudflare Dashboard → Security → WAF → Custom Rules → Create Rule (Action: `Skip`):**
- **Expression (Copy-Paste):**
```text
(http.request.uri.path eq "/.well-known/apple-developer-merchantid-domain-association")
```
- **WAF components to skip:** `All remaining custom rules`, `All Super Bot Fight Mode Rules` (or `Bot Management` bypass), `All managed rules`, `Security Level`, `Browser Integrity Check`.
- **Important:** Place this rule at **Priority #1** and verify no Redirect Rule redirects `/.well-known/apple-developer-merchantid-domain-association` across `www.` ↔ apex.

**Cloudflare Terraform (`cloudflare_ruleset`) Equivalent:**
```hcl
rules {
  action = "skip"
  action_parameters {
    ruleset = "current"
    phases  = [
      "http_request_sbfm",
      "http_request_firewall_managed"
    ]
    products = ["bic", "securityLevel", "waf"]
  }
  expression  = "(http.request.uri.path eq \"/.well-known/apple-developer-merchantid-domain-association\")"
  description = "Allow Apple Pay domain association verification without WAF challenge"
  enabled     = true
}
```

---

### Fix 2 (`FIX_NGINX_VERCEL_APPLE_PAY_HEADERS`): Nginx & Vercel Config (Apple Pay + Payment-Safe CSP + Permissions-Policy)
*Prevents SPA catch-all HTML fallbacks, eliminates redirects on `.well-known`, enforces HSTS, and whitelists Stripe, Apple Pay, and Google Pay.*

**Nginx (`server {}` block):**
```nginx
# 1. Serve extensionless Apple Pay verification directly (ZERO redirects, non-HTML)
location = /.well-known/apple-developer-merchantid-domain-association {
    root /var/www/html;
    default_type text/plain;
    add_header Cache-Control "public, max-age=3600" always;
    try_files $uri =404;
}

# 2. Enforce HSTS, Payment-Safe CSP, and Permissions-Policy on storefront/checkout
add_header Strict-Transport-Security "max-age=31536000; includeSubDomains; preload" always;
add_header Permissions-Policy 'payment=(self "https://js.stripe.com" "https://checkout.stripe.com" "https://pay.google.com")' always;
add_header Content-Security-Policy "default-src 'self'; script-src 'self' https://js.stripe.com https://checkout.stripe.com https://applepay.cdn-apple.com https://pay.google.com; frame-src 'self' https://js.stripe.com https://hooks.stripe.com https://checkout.stripe.com https://pay.google.com; connect-src 'self' https://api.stripe.com https://checkout.stripe.com https://applepay.cdn-apple.com https://pay.google.com; worker-src 'self' blob:;" always;
```

**Vercel (`vercel.json` — place file at `public/.well-known/apple-developer-merchantid-domain-association`):**
```json
{
  "headers": [
    {
      "source": "/.well-known/apple-developer-merchantid-domain-association",
      "headers": [
        { "key": "Content-Type", "value": "text/plain; charset=utf-8" },
        { "key": "Cache-Control", "value": "public, max-age=3600" }
      ]
    },
    {
      "source": "/(.*)",
      "headers": [
        { "key": "Strict-Transport-Security", "value": "max-age=31536000; includeSubDomains; preload" },
        { "key": "Permissions-Policy", "value": "payment=(self \"https://js.stripe.com\" \"https://checkout.stripe.com\" \"https://pay.google.com\")" }
      ]
    }
  ]
}
```

---

### Fix 3 (`FIX_GOOGLE_UCP_MANIFEST`): Starter Google UCP + AP2 Mandate Profile (`/.well-known/ucp`)
*Serve at `https://yourdomain.com/.well-known/ucp` with `HTTP 200 OK` and `Content-Type: application/json`. NEVER place private JWK fields (`d`) in `signing_keys`.*

```json
{
  "ucp": {
    "version": "2026-08-25",
    "services": {
      "dev.ucp.shopping": [
        {
          "version": "2026-08-25",
          "spec": "https://ucp.dev/2026-08-25/specification/overview",
          "transport": "rest",
          "schema": "https://ucp.dev/2026-08-25/services/shopping/rest.openapi.json",
          "endpoint": "https://api.yourdomain.com/ucp"
        }
      ]
    },
    "capabilities": {
      "dev.ucp.shopping.checkout": [
        {
          "version": "2026-08-25",
          "spec": "https://ucp.dev/2026-08-25/specification/shopping/checkout",
          "schema": "https://ucp.dev/2026-08-25/schemas/shopping/checkout.json"
        }
      ],
      "dev.ucp.common.payment.ap2_mandate": [
        {
          "version": "2026-08-25",
          "spec": "https://ucp.dev/2026-08-25/specification/payment/extensions/ap2-mandates",
          "schema": "https://ucp.dev/2026-08-25/schemas/common/payment_ap2_mandate.json",
          "extends": "dev.ucp.shopping.checkout"
        }
      ]
    },
    "payment_handlers": {
      "com.google.pay": [
        {
          "id": "gpay_stripe_primary",
          "version": "2026-08-25",
          "spec": "https://ucp.dev/2026-08-25/specification/payment-handler",
          "instrument_schemas": [
            "https://ucp.dev/2026-08-25/schemas/instruments/card.json"
          ],
          "config": {
            "gateway": "stripe",
            "merchant_id": "REPLACE_WITH_MERCHANT_ID"
          }
        }
      ]
    }
  },
  "signing_keys": [
    {
      "kid": "merchant-es256-2026-01",
      "kty": "EC",
      "crv": "P-256",
      "use": "sig",
      "alg": "ES256",
      "x": "REPLACE_WITH_PUBLIC_X_BASE64URL",
      "y": "REPLACE_WITH_PUBLIC_Y_BASE64URL"
    }
  ]
}
```

---

### Fix 4 (`FIX_STRIPE_OPENAI_ACP_MANIFEST`): Starter OpenAI / Stripe ACP Manifest (`/.well-known/acp.json`)
*Serve publicly (unauthenticated) at `https://yourdomain.com/.well-known/acp.json` with `HTTP 200 OK` and `Content-Type: application/json`.*

```json
{
  "protocol": {
    "name": "acp",
    "version": "2026-04-17",
    "supported_versions": [
      "2026-01-30",
      "2026-04-17"
    ]
  },
  "api_base_url": "https://api.yourdomain.com/acp",
  "transports": [
    "rest",
    "mcp"
  ],
  "capabilities": {
    "services": [
      "checkout",
      "carts",
      "product_feed",
      "orders"
    ],
    "extensions": [
      "discount"
    ],
    "supported_currencies": [
      "usd",
      "eur"
    ],
    "supported_locales": [
      "en-US"
    ]
  }
}
```

---

### Fix 5 (`FIX_ROBOTS_AI_SEARCH_VS_TRAINING`): Commerce-Smart `robots.txt` + `Content-Signal` + RSL 1.0
*Allows live AI shopping search crawlers while explicitly opting out of LLM model training, declaring Cloudflare `Content-Signal`, and linking an RSL 1.0 license.*

```text
# Really Simple Licensing (RSL 1.0) machine-readable license declaration
License: https://yourdomain.com/license.xml

# Cloudflare Content-Signals (Allow search & AI shopping citations; block model training)
Content-Signal: search=yes, ai-input=yes, ai-train=no

# --- ALLOW: Live AI Search & Shopping Retrieval Bots ---
User-agent: OAI-SearchBot
Allow: /

User-agent: ChatGPT-User
Allow: /

User-agent: Claude-SearchBot
Allow: /

User-agent: Claude-User
Allow: /

User-agent: PerplexityBot
Allow: /

User-agent: Perplexity-User
Allow: /

User-agent: Googlebot
Allow: /

# --- BLOCK: AI Model Training & Opt-Out Tokens ---
User-agent: GPTBot
Disallow: /

User-agent: ClaudeBot
Disallow: /

User-agent: Google-Extended
Disallow: /

User-agent: Applebot-Extended
Disallow: /

User-agent: Meta-ExternalAgent
Disallow: /

# --- DEFAULT CRAWLER POLICY ---
User-agent: *
Allow: /
Disallow: /cart
Disallow: /checkout
Disallow: /account

Sitemap: https://yourdomain.com/sitemap.xml
```

---

### Fix 6 (`FIX_W3C_TDMREP`): W3C TDM Reservation Protocol (`/.well-known/tdmrep.json`)
*Serve at `https://yourdomain.com/.well-known/tdmrep.json` with `Content-Type: application/json`. Per W3C spec, the root MUST be a JSON array and `tdm-reservation` MUST be integer `1` (reserved) or `0` (open).*

```json
[
  {
    "location": "/",
    "tdm-reservation": 1,
    "tdm-policy": "https://yourdomain.com/.well-known/tdm-policy.json"
  }
]
```
*(Optional HTTP header reinforcement on storefront responses: `tdm-reservation: 1` and `Link: <https://yourdomain.com/license.xml>; rel="license"; type="application/rsl+xml"`.)*

---

### Fix 7 (`FIX_LLMS_TXT`): E-Commerce `llms.txt` (`https://yourdomain.com/llms.txt`)
*Follows the exact `llmstxt.org` specification: required H1, immediate blockquote summary, and structured Markdown links to high-signal commerce pages.*

```markdown
# Acme Running Co.

> Direct-to-consumer performance running footwear and apparel store shipping across the US, UK, and EU with free 30-day returns and carbon-neutral ground delivery.

## Core Storefront & Catalog
- [Best Sellers](https://yourdomain.com/collections/best-sellers): Core footwear and apparel lines with live pricing and stock.
- [Men's Footwear](https://yourdomain.com/collections/mens-shoes): Road, trail, and marathon racing shoes.
- [Women's Footwear](https://yourdomain.com/collections/womens-shoes): Road, trail, and marathon racing shoes.
- [Sizing & Fit Guide](https://yourdomain.com/pages/sizing): Exact US/UK/EU millimeter sizing charts.

## Shipping, Returns & Policies
- [Shipping Rates & Delivery Windows](https://yourdomain.com/pages/shipping): Handling times, free shipping thresholds, and international duties.
- [30-Day Return & Exchange Policy](https://yourdomain.com/pages/returns): Return window, free prepaid labels, and refund timelines.
- [Warranty & Support](https://yourdomain.com/pages/support): Contact email, live hours, and defect coverage.

## Machine-Readable Commerce & Discovery
- [UCP Merchant Profile](https://yourdomain.com/.well-known/ucp): Universal Commerce Protocol discovery document.
- [ACP Discovery Manifest](https://yourdomain.com/.well-known/acp.json): Agentic Commerce Protocol endpoints and capabilities.
- [Product Sitemap](https://yourdomain.com/sitemap_products_1.xml): Canonical list of active SKU URLs.
```

---

### Fix 8 (`FIX_SCHEMA_PRODUCT_OFFER_RETURNS`): Google Merchant Center & Agent-Ready Product JSON-LD
*Embed inside `<head>` on every product detail page (PDP). Keep prices, shipping rates, and return windows strictly synchronized with your Google Merchant Center feed.*

```html
<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "Product",
  "name": "Apex Carbon Marathon Shoe",
  "image": [
    "https://yourdomain.com/images/apex-carbon-front.jpg",
    "https://yourdomain.com/images/apex-carbon-side.jpg"
  ],
  "description": "Ultra-lightweight carbon-plated marathon racing shoe with nitrogen-infused midsole foam.",
  "sku": "ACM-2026-BLK-10",
  "gtin13": "0195432109876",
  "brand": {
    "@type": "Brand",
    "name": "Acme Running Co."
  },
  "offers": {
    "@type": "Offer",
    "url": "https://yourdomain.com/products/apex-carbon-marathon-shoe",
    "priceCurrency": "USD",
    "price": "225.00",
    "priceValidUntil": "2026-12-31",
    "itemCondition": "https://schema.org/NewCondition",
    "availability": "https://schema.org/InStock",
    "hasMerchantReturnPolicy": {
      "@type": "MerchantReturnPolicy",
      "applicableCountry": "US",
      "returnPolicyCategory": "https://schema.org/MerchantReturnFiniteReturnWindow",
      "merchantReturnDays": 30,
      "returnMethod": "https://schema.org/ReturnByMail",
      "returnFees": "https://schema.org/FreeReturn"
    },
    "shippingDetails": {
      "@type": "OfferShippingDetails",
      "shippingRate": {
        "@type": "MonetaryAmount",
        "value": "0.00",
        "currency": "USD"
      },
      "shippingDestination": {
        "@type": "DefinedRegion",
        "addressCountry": "US"
      },
      "deliveryTime": {
        "@type": "ShippingDeliveryTime",
        "handlingTime": {
          "@type": "QuantitativeValue",
          "minValue": 0,
          "maxValue": 1,
          "unitCode": "DAY"
        },
        "transitTime": {
          "@type": "QuantitativeValue",
          "minValue": 2,
          "maxValue": 5,
          "unitCode": "DAY"
        }
      }
    }
  }
}
</script>
```

---

## 6. Edge Cases, Anti-False-Positive Guardrails & Security Constraints

1. **Shopify Hosted Checkout Nuance:** Standard Shopify stores host Apple Pay verification automatically on their custom domain (`/.well-known/apple-developer-merchantid-domain-association`), while some headless storefronts delegate checkout to `checkout.example.com` or `shop.app`. When Shopify headers/signals (`x-shopid`, `cdn.shopify.com`) are detected, clearly note if checkout runs on a separate subdomain and suggest scanning the checkout subdomain directly if the storefront apex returns `404`.
2. **SPA Catch-All `200 OK` Trap (Huge Real-World Bug):** Many React/Next.js/Vue deployments return `200 OK` + `index.html` for unknown `/.well-known/*` paths and `/llms.txt`. Every non-HTML probe (`apple-developer-merchantid-domain-association`, `ucp`, `acp.json`, `agent-card.json`, `tdmrep.json`, `llms.txt`, `robots.txt`) MUST explicitly check `contentType` and sniff the first 64 bytes for `<!doctype` / `<html` so SPA fallback pages NEVER produce false passes.
3. **JSON-LD Size & Malformed JSON Safety:** Many e-commerce sites embed unescaped newlines or trailing commas inside `<script type="application/ld+json">`. Wrap each block independently in `try/catch` so one malformed `<script>` block never wipes out valid `Product`/`Organization` blocks elsewhere on the page, and report malformed JSON-LD blocks as an explicit `warn`!
4. **Canonicalization & Sibling Host Computation:** Only compute apex ↔ `www.` sibling when the scanned hostname is an apex domain (`example.com` → `www.example.com`) or starts with `www.` (`www.example.com` → `example.com`). Do NOT synthesize `www.checkout.example.com` for arbitrary deep subdomains (use Public Suffix List / eTLD+1 check).
5. **RFC 9309 `robots.txt` Parser Precision:** Always strip `#` inline comments, normalize case-insensitive `User-agent` tokens, handle multiple `User-agent:` lines sharing one rule block, evaluate longest pattern length (`Allow` breaks exact length ties), and treat empty `Disallow:` as allow-all per RFC 9309 §2.2.2.
6. **Zero-Tolerance Secret Leak Detection:** If `/.well-known/ucp`, `/.well-known/acp.json`, or `/.well-known/agent-card.json` exposes private JWK parameters (`"d":`) or live API keys (`sk_live_`, `rk_live_`, `whsec_`), immediately trigger a `critical` security alert, redact the leaked value from `evidence.snippet` before persisting to D1, and cap the Readiness Tier at `checkout_at_risk`.
