# 01 — Day-1 Legal, Trademark, Defamation Shield & Global Compliance Blueprint

> **Document Owner:** `legal-compliance-counsel`  
> **Applies To:** Global 1-Click Utility for Web Checkouts, Digital Wallets & Cross-Protocol Agentic Commerce (Working Directory: `checkoutlabs`; replace `[BrandName]` and `[brand.tld]` with the final trademark-cleared brand selected in `docs/05-brand-ux-monetization-and-partnerships.md`)  
> **Verification Date:** December 2026 (reflects verified late-2026 U.S., EU/UK, and Moroccan regulatory rules)  
> **Scope & Counsel Notice:** This blueprint establishes strict engineering, UX copy, crawling, privacy, and billing compliance guardrails for Phase 0–3 execution. It is operational legal-compliance guidance, **not** formal attorney-client legal representation. Obtain formal review and sign-off from a licensed technology/IP attorney (and a Moroccan *expert-comptable* for local tax and Office des Changes compliance) prior to corporate incorporation, enterprise MSA/DPA execution, or commercial launch.

---

## 1. Trademark & Brand Naming Guardrails (Nominative Fair Use)

Because our utility inspects public checkout and agentic-commerce endpoints defined by major payment networks, cloud platforms, and AI ecosystems, **trademark discipline is existential**. One sloppy brand name, borrowed logo, or implied endorsement can trigger a UDRP domain seizure or cease-and-desist letter on Launch Week.

### 1.1 Hard Blacklist — Words & Marks NEVER Allowed in Our Brand Name, Domain, or Subdomains

The following registered trademarks and brand identifiers are **strictly prohibited** in our company name, product name, root domain, subdomains (e.g., `applepay.[brand.tld]` is forbidden; use `[brand.tld]/checks/apple-pay` instead), social handles, browser extension titles, GitHub org name, and paid search ad headlines implying official ownership:

| Prohibited Term / Mark | Trademark Owner | Why Prohibited / Enforcement Risk |
|---|---|---|
| `Google`, `Google Pay`, `UCP` *(as our brand)*, `AP2` *(as our brand)* | Google LLC | Aggressive global trademark & domain enforcement; implies official Google tool. |
| `Apple`, `Apple Pay`, `ApplePay`, `iPay` | Apple Inc. | Among the world's strictest brand & UDRP enforcers; forbids any "Apple" prefix/suffix in third-party product names or domains. |
| `Stripe`, `StripePay` | Stripe, Inc. | Registered financial-services trademark; strictly forbids confusingly similar brand/domain names. |
| `Visa`, `Visa TAP` *(as our brand)* | Visa International Service Association | Famous global mark (dilution liability even without confusion under Lanham Act § 43(c)). |
| `Mastercard`, `MasterCard`, `Agent Pay` *(as our brand)* | Mastercard International Incorporated | Famous global mark; Mastercard filed dedicated trademark applications for **Mastercard Agent Pay** (2025). |
| `Cloudflare`, `CF` *(if styled like Cloudflare)* | Cloudflare, Inc. | Core web infrastructure trademark; implies official Cloudflare diagnostic tool. |
| `Shopify`, `Shop Pay` | Shopify Inc. | Strictly enforces domain and app naming restrictions against "Shopify" in third-party brand names. |
| `OpenAI`, `ChatGPT`, `GPT` *(in brand name)* | OpenAI, Inc. | Active trademark enforcement across AI developer tools and agentic commerce apps. |
| `SSL Labs`, `SSLLabs`, `Qualys` | Qualys, Inc. | Direct industry benchmark name. Never use `SSL` + `Labs` or copy Qualys SSL Labs visual trade dress. *(Note: descriptive suffix `Labs` paired with an unrelated generic word like `Checkout` is distinguishable, **provided** USPTO/EUIPO/WIPO clearance is completed before purchasing the final brand/domain.)* |
| `Speedtest`, `SpeedTest`, `Ookla` | Ookla, LLC (Ziff Davis) | Fiercely enforces `Speedtest®` globally against any domain, app title, or commercial marketing using "Speedtest" without a written license. |
| `PayPal`, `Adyen`, `Klarna`, `Braintree`, `Square` | Respective owners | Same prohibition applies to all PSP and BNPL marks referenced in scan reports. |

> **Action Gate for `product-ux-brand-strategist`:** Before registering the final production brand and domain, run exact + phonetic clearance searches in **USPTO (U.S.)**, **EUIPO (EU)**, and **WIPO Global Brand Database** across **Nice Classes 9 (software), 35 (business data/ratings), and 42 (SaaS / web technical inspection)**, plus check ICANN UDRP risk.

### 1.2 The 3-Prong Nominative Fair Use Rulebook

Referencing third-party protocols in our diagnostic reports, documentation, and methodology is **100% lawful** under U.S. **Nominative Fair Use** (*New Kids on the Block v. News America Publishing, Inc.*) and EU **Referential Use** (Art. 14(1)(c) EUTMR), **strictly if all three prongs are satisfied**:

1. **Necessity:** The protocol or service cannot be practically identified without using its name (e.g., testing `/.well-known/apple-developer-merchantid-domain-association` requires referring to "Apple Pay").
2. **Minimum Use (TEXT ONLY — ZERO THIRD-PARTY LOGOS):** Use **only plain-text wordmarks** in our standard UI typography.
   - **FORBIDDEN:** Never display the Apple Pay button mark, Apple logo, Mastercard overlapping circles, Visa wordmark ribbon, Stripe purple wordmark, Cloudflare cloud icon, Shopify bag icon, or OpenAI swirl in scan cards, badges, hero sections, or marketing graphics unless we hold an active written partner license.
   - **ALLOWED:** Clean neutral UI icons (e.g., generic Lucide icons such as `CreditCard`, `ShieldCheck`, `Bot`, `Globe`, `KeyRound`) paired with plain-text protocol names.
3. **Zero Implied Affiliation or Endorsement:** Never call our tool *"Official"*, *"Certified"*, *"Authorized"*, or *"Partnered with [Brand]"*. Never say *"Apple Pay Validator"* as a standalone product title; say *"[BrandName] — Independent Public Endpoint Inspector (checking Apple Pay domain association, Google UCP/AP2, Stripe ACP, and more)"*.

### 1.3 Verified Late-2026 Official Protocol & Trademark Reference Table

Use these exact plain-text names and capitalizations across UI, reports, and docs:

| Protocol / Ecosystem | Exact Plain-Text Reference | Owner / Attribution |
|---|---|---|
| Apple Pay Web Domain Verification | `Apple Pay` (always two capitalized words; never `ApplePay` or `apple pay`) | Apple Inc. |
| Google Universal Commerce Protocol | `Universal Commerce Protocol (UCP)` / `Google UCP` | Google LLC (and open-source coalition incl. Shopify) |
| Google Agent Payments Protocol | `Agent Payments Protocol (AP2)` / `Google AP2` | Google LLC |
| Stripe / OpenAI Agentic Commerce | `Agentic Commerce Protocol (ACP)` / `Stripe ACP` | Stripe, Inc. & OpenAI, Inc. |
| Stripe Machine Payments | `Machine Payments Protocol (MPP)` | Stripe, Inc. |
| Visa Agentic Ecosystem | `Visa Intelligent Commerce` / `Visa Trusted Agent Protocol (TAP)` | Visa International Service Association |
| Mastercard Agentic Ecosystem | `Mastercard Agent Pay` | Mastercard International Incorporated |
| Edge / Bot / Agent Signals | `Cloudflare` | Cloudflare, Inc. |
| Storefront Platform | `Shopify` / `Shop Pay` | Shopify Inc. |

### 1.4 Drop-In Required Legal Disclaimers (Copy-Paste Ready)

#### A. Sitewide Footer Disclaimer (Rendered on EVERY Page)
```text
[BrandName] is an independent, automated technical inspection utility operated by [Legal Entity Name].
[BrandName] is NOT affiliated with, endorsed by, sponsored by, or officially connected to Apple Inc.,
Google LLC, Stripe, Inc., OpenAI, Inc., Visa Inc., Mastercard International Incorporated, Cloudflare, Inc.,
Shopify Inc., Qualys, Inc., or Ookla, LLC. Apple Pay®, Google®, Stripe®, Visa®, Mastercard®,
Mastercard Agent Pay™, Cloudflare®, Shopify®, OpenAI®, SSL Labs®, and Speedtest® are trademarks
or registered trademarks of their respective owners and are referenced solely in plain text for
factual, descriptive technical identification (nominative fair use).
```

#### B. Per-Report, Share Card, PDF & API Output Disclaimer (Rendered on EVERY Scan Result)
```text
Independent Automated Observation — Not an Official Audit or Endorsement:
This report reflects automated, passive inspection of publicly accessible HTTP/HTTPS and DNS endpoints
observed at the UTC timestamp shown above, evaluated strictly against our open Scoring Rubric ([Rubric Version]).
It does not represent a security audit, PCI-DSS compliance assessment, legal determination, or official
certification by any payment network, wallet provider, or protocol author. Network conditions, edge WAFs,
geo-routing, or authenticated checkout flows may cause observable public endpoints to differ from live
customer checkout behavior. Domain owners may trigger an immediate free re-scan or request free report
de-indexing at https://[brand.tld]/opt-out.
```

---

## 2. Defamation & Public Grading Shield (Scoring Public Brands A+ → F Safely)

Publishing A+ to F grades on real, high-profile public domains (e.g., Nike, Zara, Walmart, major Shopify merchants) is legally defensible globally—just as SSL Labs, Mozilla Observatory, SecurityHeaders.com, BitSight, and SecurityScorecard operate—**ONLY if every pixel of copy stays inside the "Disclosed-Fact Pure Opinion" legal safe harbor**.

### 2.1 Core Legal Doctrines Protecting Our Grades

1. **U.S. First Amendment — Truth & Pure Opinion Based on Disclosed Facts (*Milkovich v. Lorain Journal Co.*):**
   - A letter grade (`A+` through `F`) is legally protected **pure opinion** when—and *only* when—it is explicitly derived from **fully disclosed, truthful, objectively verifiable underlying facts** (exact URL checked, HTTP status code, header values, UTC timestamp, and open rubric math).
   - Liability arises if you publish **false factual premises** or **undisclosed defamatory implications** (e.g., claiming a merchant is "negligent" or "unsafe" without proof, or failing to note that a WAF blocked your scanner).
2. **UK Defamation Act 2013 (§ 2 Truth & § 3 Honest Opinion):**
   - Protects statements of opinion that clearly indicate the factual basis on which an honest person could hold that opinion based on verifiable facts existing at the time of publication.
3. **EU & Civil-Law Commercial Disparagement (*Dénigrement Commercial* / Unfair Competition):**
   - Civil-law jurisdictions (France, Germany, Morocco) penalize subjective commercial disparagement even if not strictly false. Maintain **clinical, emotionless, strictly technical telemetry tone** everywhere—zero mockery, zero "Wall of Shame" headlines, zero sensationalist social copy attacking a brand's competence or integrity.
4. **Strict Anti-Extortion / Zero "Pay-to-Improve" Rule:**
   - **NEVER** accept payment to raise a grade, suppress a bad finding, or fast-track opt-out removal. Selling grade suppression destroys honest-opinion privilege and invites FTC / EU unfair commercial practice scrutiny.
   - Re-scans, technical error disputes, and domain opt-outs MUST remain **100% free**.

### 2.2 UI Copy Lexicon: BANNED Subjective Words vs. SAFE Objective Phrasing

Every UI template, diagnostic check description, SEO meta tag, OpenGraph share card, and blog/leaderboard headline **MUST** pass this lexicon check (enforced by automated linter / QA audit):

| BANNED Word / Phrase (High Legal Risk) | Why Dangerous | SAFE Objective Phrasing (Legally Defensible) |
|---|---|---|
| `Scam`, `Fraudulent`, `Fake`, `Sketchy` | Defamation *per se* (accusing crime/fraud). | *(Never use under any circumstance.)* |
| `Broken`, `Busted`, `Failing`, `Garbage`, `Terrible` | Subjective disparagement; implies live checkout doesn't work for paying users. | `"Endpoint returned HTTP 404 Not Found on 2026-12-18T14:22:09Z"` or `"Public verification file not detected at standard path."` |
| `Unsafe`, `Insecure`, `Vulnerable`, `Hackable` | Unverified security accusation; ignores invisible compensating controls (WAF, tokenization, isolated checkout subdomains). | `"Header Content-Security-Policy not observed in public HTML response"` or `"HSTS header absent on apex redirect."` |
| `Non-compliant`, `Illegal`, `Violates PCI-DSS / GDPR` | Unauthorized legal/regulatory conclusion; exposes us to false-statement liability. | `"Does not match published [Protocol Spec vX.Y] public endpoint pattern"` or `"Public manifest schema field 'X' missing."` |
| `Negligent`, `Incompetent`, `Lazy`, `Abandoned` | Attacks intent/character rather than technical state. | `"TLS certificate observed with expiry in < 14 days (NotAfter: 2026-12-28T00:00:00Z)."` |
| `Blocks AI illegally` / `Anti-AI` / `Hostile` | Implies bad faith or illegality; sites have every right to block bots. | `"robots.txt contains Disallow directive for [AgentToken]"` or `"HTTP 403 returned by edge security layer; automated check halted."` |
| `Doesn't support Apple Pay` *(unqualified)* | False positive risk if Apple Pay lives on `checkout.brand.com` or renders only after cart creation! | `"Apple Pay domain association file not publicly detected at apex /.well-known/apple-developer-merchantid-domain-association (checkout may occur on a separate subdomain)."` |
| `Wall of Shame` / `Worst Checkouts` / `Hall of Fails` | Commercial disparagement magnet in EU/UK/US PR campaigns. | `"Public Agentic & Checkout Readiness Benchmark"` / `"Top 10,000 Retail Protocol Adoption Index"` / `"Lowest Observed Public Readiness Scores (Publicly Detectable Endpoints Only)."` |
| `Failed` *(in giant red text without context)* | Can mislead non-technical readers into thinking transactions fail. | `"Not Detected"`, `"Misconfigured Redirect"`, `"Missing Signal"`, or `"Not Evaluated (WAF Protected)"`. |

> **Golden Framing Rule for Grades (`A+` → `F`):** Always pair the grade badge with the exact subtitle: **"Public Protocol Readiness Grade (Rubric v1.0)"** — NEVER "Security Grade", "Trust Score", or "Safety Rating". And whenever an edge WAF / Cloudflare / Akamai returns HTTP `403`, `429`, or a bot challenge, **do NOT assign an `F`!** Assign **`N/A` / `Unverified (Edge WAF Active)`** so we never falsely penalize a well-protected enterprise site.

### 2.3 Four Mandatory Safe-Harbor Trust Mechanisms (Required on Day 1)

1. **Open, Versioned Scoring Methodology (`/methodology`):**
   - Publish exact check paths, scoring weights, grade bands (`A+` to `F`), pass/partial/not-detected rules, and version tags (e.g., `Rubric v1.0 — Effective Dec 2026`). Zero "black box" math.
   - Include a prominent **Limitations Section** explaining: (a) external passive scans only see public endpoints, (b) separate checkout subdomains (`checkout.example.com`, `shop.example.com`) may host valid configs independently, and (c) WAFs/geo-fencing may block passive checks.
2. **Timestamped Raw Technical Evidence Drawer (On Every Report):**
   - Every single scored line item must expand to show: exact URL requested, HTTP status code, redirect chain (if any), sanitized relevant response header(s), and ISO-8601 UTC timestamp (`2026-12-18T14:22:09Z`).
3. **1-Click "Re-scan Now" Refresh Trigger:**
   - Visible right next to the timestamp on every public report page.
   - Bypasses the default 24-hour cache (rate-limited to **1 manual re-scan per domain every 10 minutes** to prevent abuse) so any engineering team that fixes a redirect or deploys a manifest can update their public score immediately for free.
4. **Domain Owner Dispute & Free 24-Hour Opt-Out / De-Index Flow (`/opt-out`):**
   - **Path 1 — Instant Automated Self-Service Opt-Out (Zero Waiting):**
     - Domain owner enters `example.com`, receives a unique verification token, and places **either**:
       - DNS TXT record at `_checkout-optout.example.com` (or `[brand]-optout=<token>` at apex), **OR**
       - Plain-text file at `https://example.com/.well-known/[brand]-optout.txt` containing the token.
     - Clicking "Verify & Remove" executes immediately: purges cached scan data, adds `example.com` (and optionally `*.example.com`) to the permanent scanner **Blocklist**, removes it from all public leaderboards/sitemaps, returns `HTTP 410 Gone` + `X-Robots-Tag: noindex, nofollow` on its report URL (or neutral page: *"Public report unavailable at domain owner's request"* — zero shaming text), and blocks all future on-demand and automated scans.
   - **Path 2 — Verified Email / Legal Fast-Track (24-Hour SLA):**
     - Dedicated monitored inbox (`legal@[brand.tld]` / `abuse@[brand.tld]`) + web form on `/opt-out`.
     - Requests verified via domain role email (`security@target.com`, `legal@target.com`, `postmaster@target.com`, `hostmaster@target.com`, or the contact listed in `https://target.com/.well-known/security.txt`) or legal counsel letterhead with authorization proof are **honored within 24 hours** (logged with immutable audit timestamp).
   - **Path 3 — Technical False-Positive / Correction Dispute:**
     - Dedicated option on `/opt-out` (and report footer) for engineers to flag spec edge cases, separate checkout subdomains, or parser bugs — allowing remediation without necessarily opting out.

---

## 3. Ethical Scanning, CFAA & Automated Top-10,000 Leaderboard Rules

### 3.1 Late-2026 Legal Foundation for Passive Public Web Inspection

- **U.S. Computer Fraud and Abuse Act (CFAA, 18 U.S.C. § 1030):** Under *Van Buren v. United States* (593 U.S. 374, 2021) and *Meta Platforms, Inc. v. Bright Data Ltd.* (N.D. Cal. Jan 2024), passively reading **publicly accessible, unauthenticated web pages in a logged-off state** does not bypass a technical "gates-up-or-down" authentication barrier and therefore does not constitute unauthorized access under the CFAA, nor is an anonymous logged-off visitor bound by logged-in account Terms of Service.
- **EU Directive 2013/40/EU & UK Computer Misuse Act 1990 (§ 1–3):** Passive inspection of publicly served HTTP/HTTPS resources on ports 80/443 without authentication bypass or service disruption is standard web client behavior; **however**, attempting vulnerability exploitation, credential testing, WAF/CAPTCHA evasion, or high-rate flooding creates immediate criminal and civil liability (Trespass to Chattels / Denial of Service).
- **Contract / ToS Hygiene:** Our scanner **NEVER** creates user accounts, **NEVER** clicks "I Agree" to a target merchant's Terms of Service, and **NEVER** scans behind logins or paywalls.

### 3.2 Strict Passive-Only Technical Scope (Hard-Enforced in `scanner-core`)

| Category | PERMITTED (Allowlisted) | STRICTLY PROHIBITED (Hard-Blocked in Code) |
|---|---|---|
| **HTTP Methods** | `GET` and `HEAD` only (plus standard TLS handshake & public DNS resolution). | `POST`, `PUT`, `PATCH`, `DELETE`, `OPTIONS` mutation calls, GraphQL mutations. |
| **Target Paths** | Public root `/`, `/robots.txt`, fixed specification-defined `/.well-known/*` files, public sitemap/catalog metadata, public unauthenticated HTML headers/meta/JSON-LD. | Directory brute-forcing, wordlists, fuzzing, `/admin`, `/.env`, `/.git`, API key hunting, parameter injection. |
| **Checkout & Payments** | Reading public wallet verification files, public CSP/Permissions-Policy headers, public structured schema/manifests. | Adding items to cart, initiating checkout sessions, submitting forms, entering test card numbers, hitting payment confirmation webhooks. |
| **Access Controls & Anti-Bot** | Accepting HTTP `403`/`429`/`503` gracefully and halting the scan immediately. | **ZERO** CAPTCHA solving, **ZERO** Cloudflare Turnstile/Akamai/DataDome bypass, **ZERO** residential proxy rotation to evade IP blocks, **ZERO** fake browser fingerprint spoofing. |
| **Ports & Protocols** | Standard web `http` (port `80`) and `https` (port `443`) + public DNS (`A/AAAA/TXT/CNAME`). | Port scanning, SSH/FTP/SMTP probing, non-standard ports (`8080`, `8443`, `22`, `3306`, etc.). |
| **Auth / PII** | Zero authentication headers, zero cookies persisted across sessions, zero scraping of customer reviews/PII. | Login attempts, credentialed checks, scraping personal emails/phones/user profiles. |

### 3.3 Transparent Crawler Identity & `/bot` Documentation Page

Never disguise our scanner as a generic Chrome desktop browser to sneak past site owners. Be 100% transparent like `Googlebot`, `SSL Labs`, and `Cloudflare`:

- **Exact `User-Agent` Header:**
  ```http
  User-Agent: [BrandName]Bot/1.0 (+https://[brand.tld]/bot; abuse@[brand.tld])
  ```
- **Dedicated `/bot` Page Contents:**
  1. Exact `User-Agent` string and purpose of the bot.
  2. Exact list of fixed public endpoints checked (zero mystery paths).
  3. Exact rate limits and request caps per host.
  4. Copy-paste `robots.txt` opt-out snippet:
     ```text
     User-agent: [BrandName]Bot
     Disallow: /
     ```
  5. Direct link to instant `/opt-out` and `abuse@[brand.tld]` (24h response commitment).
  6. Published egress IP ranges (JSON endpoint `/bot/ips.json`) if operating fixed egress nodes, or explicit disclosure of Cloudflare Workers edge egress.

### 3.4 `robots.txt` Compliance Matrix (RFC 9309)

We enforce **two legally distinct, clearly documented scan modes**:

| Scan Mode | `robots.txt` Compliance Policy | Opt-Out Blocklist Check |
|---|---|---|
| **Mode A: Automated Batch Crawls** *(Top-10,000 Leaderboard, Scheduled Benchmarks, Periodic Index Refreshes)* | **100% STRICT `robots.txt` enforcement.** Always fetch `/robots.txt` first. Honor both `User-agent: [BrandName]Bot` and wildcard `User-agent: *` `Disallow` directives and `Crawl-delay` (up to sensible cap; if `Crawl-delay > 10s`, skip/defer). If `/robots.txt` returns HTTP `5xx`, treat conservatively as temporary disallow and retry later. | **Mandatory pre-flight check.** Opted-out domains are skipped with zero network packets sent. |
| **Mode B: User-Initiated 1-Click On-Demand Scan** *(A user/developer types a domain into the search bar)* | **Check `User-agent: [BrandName]Bot` explicit block first.** If a domain specifically disallows `[BrandName]Bot` in `robots.txt`, **honor it immediately** and refuse the scan (*"Scan skipped per domain's robots.txt directive for [BrandName]Bot"*). If only generic `Disallow` exists for broad search crawlers, perform only the minimal deterministic public-endpoint check (`/.well-known/*` + root headers) initiated at the user's explicit single-target request—similar to `curl`, browser DevTools, or SSL Labs—while strictly capping request count and rate. **Never** crawl links recursively on an on-demand scan. | **Mandatory pre-flight check.** Opted-out domains CANNOT be scanned even on demand. |

### 3.5 Hard Rate-Limit & Anti-Abuse Caps (Preventing Trespass to Chattels & DDoS Abuse)

- **Per-Target-Host Scan Budget:**
  - Maximum **10–12 total HTTP requests** per complete scan (deterministic checklist only; zero recursive spidering).
  - Maximum **2 concurrent connections** per target host (prefer **1 sequential** connection for automated Top-10K batch crawls, with ≥ 500 ms inter-request spacing).
  - Hard **per-request timeout:** `5 seconds`; hard **total scan timeout:** `15 seconds`; hard **max response body read:** `2 MB`; hard **max redirects:** `3`.
  - **Automatic Backoff:** Immediately abort scan of target host upon receiving HTTP `429 Too Many Requests`, `503 Service Unavailable`, or `Retry-After` header. Record partial/unverified status—never retry aggressively.
- **Caching & Re-Scan Throttling:**
  - Cache scan reports for **24 hours** globally (`Cache-Control` / edge KV).
  - Manual "Re-scan Now" button limited to **1 forced refresh per target domain every 10 minutes** globally.
- **Anti-Abuse / Requester Rate Limits (Preventing Weaponized Scanning):**
  - Limit anonymous users to **10 unique domain scans per hour** per salted IP hash (plus invisible Cloudflare Turnstile verification if burst anomalies occur).
  - Never expose raw unauthenticated bulk-scan APIs to anonymous callers.

### 3.6 Mandatory SSRF & Network-Safety Legal Obligations (Hand-Off to `systems-security-architect`)

If an attacker tricks our scanner into probing internal infrastructure, cloud metadata, or government networks, **we** face breach/CFAA exposure. The scanner MUST enforce:

1. **Strict Scheme & Port Allowlist:** `http://` and `https://` on ports `80` and `443` only. Reject credentials in URL (`user:pass@host`) and raw IP literals (`http://1.2.3.4`).
2. **DNS-Resolution-Time IP Validation (Anti-DNS-Rebinding):** Resolve DNS and reject **before connecting** AND **on every HTTP redirect hop** any IP falling in:
   - IPv4 Loopback (`127.0.0.0/8`), RFC 1918 Private (`10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`), Link-Local / Cloud Metadata (`169.254.0.0/16`, esp. `169.254.169.254`), CGNAT (`100.64.0.0/10`), Multicast/Reserved (`224.0.0.0/4`, `240.0.0.0/4`, `0.0.0.0/8`).
   - IPv6 Loopback (`::1/128`), Unique Local (`fc00::/7`), Link-Local (`fe80::/10`), IPv4-mapped IPv6 (`::ffff:0:0/96` pointing to blocked IPv4).
3. **Sensitive / Non-Public TLD Blocklist:**
   - Hard-block scanning of `.local`, `.internal`, `.localhost`, `.arpa`, `.onion`, `.corp`, `.lan`, `.home`.
   - Exclude `.gov`, `.mil`, `.gov.uk`, `.gouv.fr`, `.gov.ma`, and `.int` from **all automated Top-10,000 leaderboards** (government sites are not commercial retail checkouts and carry heightened statutory sensitivity).

---

## 4. GDPR, CCPA/CPRA, Moroccan Law 09-08 (CNDP) & Zero-PII Architecture

### 4.1 Why a Zero-PII Free Scanner Eliminates ~90% of Privacy & Cookie-Banner Friction

Most SaaS utilities drown in privacy overhead because they reflexively bolt on Google Analytics 4, Meta Pixels, session-replay scripts, and raw IP access logs. By engineering **Privacy-by-Design (GDPR Art. 25)** from Day 1, our free utility remains ultra-fast, legally clean, and **exempt from intrusive cookie banners**:

| Jurisdiction / Law | How Zero-PII Architecture Satisfies It on Day 1 | Hard Technical Rule Required |
|---|---|---|
| **EU ePrivacy Directive (Art. 5(3)) & French CNIL Guidance** | **No cookie banner required on the free utility!** Consent banners are triggered by storing/reading non-essential cookies, `localStorage`, or cross-site device fingerprints on a user's browser. | Deploy **ZERO** third-party ad/retargeting pixels, **ZERO** Google Analytics, **ZERO** non-essential cookies, and **ZERO** `localStorage` tracking IDs. Use strictly cookieless **Cloudflare Web Analytics** or **Plausible Analytics** (daily rotating salted hash, zero client storage). |
| **EU / UK GDPR (Art. 5(1)(c) Data Minimization & Art. 6(1)(f) Legitimate Interest)** | Scanning public corporate domains (`nike.com`) processes **non-personal corporate technical metadata**, not personal data of natural persons. Edge security & rate-limiting operate under Legitimate Interest (Art. 6(1)(f)) without storing raw IPs. | **NEVER** store raw requester IP addresses in application databases, analytics, or permanent logs. For rate-limiting, compute `HMAC-SHA256(daily_ephemeral_secret, requester_ip)` in edge KV with a strict **TTL ≤ 24 hours**, then purge automatically. Exclude PII from any scanned HTML snippets (never persist emails, names, or cookie values from scanned target sites). |
| **California CCPA / CPRA (2026–2027 Verified Thresholds)** | Statutory CCPA applicability requires a for-profit business hitting **any one** of: (1) **$26,625,000** annual gross global revenue for 2025–2026 *(rising to **$28,488,750** effective January 1, 2027)*, (2) buying/selling/sharing personal info of **100,000+** California consumers/households, or (3) **≥ 50%** of revenue from selling/sharing personal info. | We **never sell or share** personal information for cross-context behavioral advertising. Still include a clear `"We Do Not Sell or Share Personal Information"` disclosure in `/privacy` for enterprise trust and future readiness. |
| **Morocco Law 09-08 (CNDP — *Commission Nationale de Contrôle de la Protection des Données à Caractère Personnel*)** | **CRITICAL MOROCCAN FOUNDER RULE:** Unlike CCPA, Morocco's Law 09-08 has **NO revenue threshold** and applies to automated processing of personal data of natural persons operated from Morocco—including prior CNDP declarations and cross-border data transfer rules! | Keeping the **free public scanner 100% Zero-PII** avoids personal-data processing entirely on free traffic. The moment we launch **user accounts, email alerts, newsletters, or B2B CRM forms** while operating out of Morocco, file the required **CNDP prior declaration** (and verify cross-border hosting authorization for EU/US cloud servers with Moroccan counsel). |
| **Paid Tier Billing (PCI-DSS & Payment PII)** | Using **Paddle** as Merchant of Record means Paddle acts as an **independent Data Controller** for payment cards, billing addresses, and tax IDs. | Our servers **never receive, touch, or store** credit card PANs or CVVs (full PCI-DSS scope minimization). List Paddle and Cloudflare cleanly in our `/privacy` Sub-Processors / Third-Party Controllers table. |

> **Warning on Third-Party Embeds:** The moment someone adds YouTube embeds (without `youtube-nocookie.com`), Intercom chat cookies, Hotjar, GA4, or an X/Twitter tracking widget, the EU/CNIL cookieless exemption is **instantly voided** and a full GDPR Consent Management Platform (CMP) banner becomes mandatory. **Keep the free utility 100% cookieless.**

### 4.2 Day-1 Required Legal Pages & Endpoints Checklist

All 5 pages below MUST be live, footer-linked, and verified before public launch:

| Route | Required Document | Mandatory Day-1 Clauses / Functionality |
|---|---|---|
| `/terms` | **Terms of Service & Acceptable Use Policy (AUP)** | (1) Service provided "AS IS" without warranty; (2) Limitation of liability cap (e.g., $0 for free users / 12 months fees for paid); (3) Explicit disclaimer that reports are automated technical observations, NOT legal/security/PCI audits; (4) **AUP Prohibition:** users may not use the scanner to harass, flood, run unauthorized security testing, scrape/resell bulk reports without license, or evade rate limits; (5) Intellectual property ownership & trademark nominative fair use notice; (6) Governing law & dispute venue (aligned with chosen legal entity). |
| `/privacy` | **Privacy Policy & Zero-PII Disclosure** | (1) Controller legal name & privacy contact email (`privacy@[brand.tld]`); (2) Clear table explaining **Free Scans = Zero PII** (ephemeral 24h salted IP hash for rate limiting only, zero analytics cookies, Cloudflare Web Analytics / Plausible disclosure); (3) Disclosure of Cloudflare as infrastructure sub-processor & Paddle as independent MoR controller for paid plans; (4) Data retention periods (24h ephemeral rate-limit hashes; account data deleted upon request); (5) GDPR/UK/CCPA/Law 09-08 user rights & deletion contact; (6) Explicit "No Sale or Sharing of Personal Information" statement. |
| `/methodology` | **Open Scoring Methodology & Rubric** | (1) Exact versioned rubric (`v1.0`), weights, and `A+` to `F` cutoffs; (2) Exact public endpoints inspected; (3) Explicit **Scope & Limitations** (external passive view only, checkout subdomains, WAF/bot-protection neutrality = `N/A`, not `F`); (4) Changelog of rubric updates (so historical score shifts are transparent). |
| `/bot` | **Crawler & Ethical Scanning Policy** | (1) Exact `User-Agent` string; (2) Passive-only HTTP `GET`/`HEAD` commitment; (3) Rate limits & request cap per scan; (4) Exact `robots.txt` opt-out instructions; (5) Abuse contact (`abuse@[brand.tld]`) & link to `/opt-out`. |
| `/opt-out` | **Domain Owner Opt-Out, De-Index & Dispute Portal** | (1) Self-service DNS TXT / `/.well-known/` instant opt-out & permanent blocklist flow; (2) Verified email/legal 24-hour takedown form; (3) Technical false-positive / subdomain correction submission form; (4) Clear statement that all disputes, re-scans, and removals are **100% free**. |

---

## 5. Moroccan Founder Selling Globally — Legal Entity & Billing Path (Late-2026 Verified)

> **Important Note:** Tax law and Moroccan exchange controls (*Office des Changes — Instruction Générale des Opérations de Change / IGOC*) are strictly enforced and updated via annual *Lois de Finances*. **Validate your exact structure with a licensed Moroccan *expert-comptable* (and a US CPA if using a US LLC) before processing commercial revenue.**

### 5.1 Head-to-Head Comparison of Late-2026 Options

| Structure / Billing Layer | Global VAT / Sales Tax Compliance | Payouts to Morocco | Annual Overhead & Tax Basics (2026 Verified) | Critical Traps & Gotchas | Verdict |
|---|---|---|---|---|---|
| **Paddle (Merchant of Record — Billing Layer)** | **100% Handled by Paddle.** Paddle is legal seller of record; automatically calculates, collects, files, and remits EU VAT, UK VAT, US state sales tax, Canadian/AU GST, and Morocco 20% B2C digital VAT. | **Supported in Morocco (verified 2026).** Monthly payouts (2nd–15th, $100 min) via native **Payoneer**, regional **Wire Transfer** (e.g., USD/EUR Wise details), or SWIFT ($15 Paddle fee + local bank wire fees). | Standard MoR fee (~5% + $0.50/txn). Zero multi-country tax filing fees. | **Office des Changes Trap:** Leaving Paddle payouts sitting indefinitely in offshore Payoneer/Wise balances violates Moroccan IGOC repatriation rules. You must repatriate export proceeds to an authorized Moroccan bank! | **YES — Mandatory Day-1 Billing Layer** (pair with clean legal entity below). |
| **Moroccan Auto-Entrepreneur** *(Paired with Paddle)* | Covered by Paddle (MoR). | Repatriate via Moroccan bank (CIH, Attijariwafa, Bank of Africa, BCP) with service-export justification. | Ultra-low setup; **1% tax** on service turnover; lightweight reporting. | **2 Hard Traps:** (1) Strict **200,000 MAD (~$20K USD)/yr** ceiling for services; (2) **30% withholding tax** if invoicing a single corporate client > **80,000 MAD/yr**—confirm with a *comptable* how single-payer Paddle MoR statements are treated! Hard to hold a *compte en devises* for AWS/Cloudflare bills. | **Caution / Short-Term Only** (only after *comptable* confirms MoR invoice treatment; outgrown fast). |
| **Moroccan SARL AU** *(Single-Member Moroccan LLC — Paired with Paddle)* | Covered by Paddle (MoR). Moroccan service exports are **VAT-exempt with right to deduct** (CGI Art. 92-I-1°). | Direct commercial repatriation to Moroccan corporate bank account + eligible for official **Professional Foreign Currency Account (*compte en devises*)** to legally pay global SaaS infra (Cloudflare, Vercel, APIs). | Standard **20% IS** (corporate tax on net profit < 100M MAD) + accounting fees (~1,000–2,000 MAD/mo). | Requires formal bookkeeping, annual financial statements, and commercial bank domiciliation with export contracts/MoR seller agreements. | **BEST Day-1 Legal Entity for Moroccan-Resident Bootstrapped SaaS.** |
| **US Wyoming LLC** *(Single-Member Foreign-Owned Disregarded Entity + US Stripe or Paddle)* | **Warning:** Raw **US Stripe** is a *payment processor*, NOT an MoR—you owe EU VAT / US state sales tax compliance yourself! *(Pairing Wyoming LLC + Paddle avoids this.)* | US business bank (**Mercury**—strict 2026 KYC, favors pure SaaS with strong product site; or **Wise Business**—reliable backup), then legally distribute/repatriate. | ~$60/yr Wyoming annual report + ~$100–$300/yr Registered Agent + **$400–$1,000/yr US CPA** for mandatory IRS filings. | **(1) FinCEN BOI:** Domestic US LLCs are **PERMANENTLY EXEMPT** under FinCEN's Aug 2026 final rule. **(2) IRS Form 5472 + Pro Forma 1120:** **STRICTLY MANDATORY** every year—late/missed filing penalty starts at **$25,000/yr**! **(3) Moroccan Residency Trap:** Holding foreign equity/bank accounts while tax-resident in Morocco triggers Moroccan worldwide IR and Office des Changes rules—never set up an offshore LLC "quietly" without Moroccan tax/exchange-control advice! | **Phase 2 / Scale Option Only** (when US enterprise buyers demand a US W-9 vendor or after structuring cleanly with counsel). |
| **US Delaware C-Corp (via Stripe Atlas)** | Same as above (Stripe ≠ MoR unless paired with Paddle/Stripe Tax). | US bank (Mercury/Brex/Silicon Valley-style startups). | $500 setup + **$400+/yr Delaware franchise tax** + complex US Form 1120 federal corporate tax returns + 21% US federal corporate tax. | Massive overkill and tax drag for a bootstrapped 1-click web utility. Only justified if raising US institutional VC / Y Combinator. | **NO for Bootstrapped Day-1 Launch** (VC path only). |

### 5.2 Recommended Phased Compliance Path (Zero Paralysis on Day 1)

1. **Phase 1 — Launch Free Public Utility (Day 1, $0 Revenue):**
   - **Zero billing entity blocker!** Launch the free 1-click utility and Top-10,000 leaderboard immediately under our Zero-PII architecture. Validate organic traffic, developer adoption, and inbound Pro/API demand first.
2. **Phase 2 — First Paid Subscriptions & API Keys ($1 to $100K ARR):**
   - **Billing Layer:** **Paddle (Merchant of Record)** — eliminates global VAT/sales tax registration nightmares across 100+ jurisdictions on Day 1.
   - **Legal Entity (Moroccan Resident):** Incorporate a **Moroccan SARL AU** (cleanest Office des Changes repatriation, official *compte en devises* to pay Cloudflare/Vercel/API bills legally, VAT deduction on local expenses, zero 80K MAD single-payer trap, and clean export-of-services documentation showing Paddle's Master Services Agreement + monthly payout statements).
   - **Repatriation Discipline:** Repatriate Paddle payouts promptly into your Moroccan SARL AU bank account in full compliance with IGOC rules; retain export documentation (Paddle Seller Agreement + monthly payout statements + bank *avis de crédit*).
3. **Phase 3 — Global Scale / US Enterprise Contracts ($100K+ ARR or US Procurement Demands):**
   - If Fortune 500 enterprise buyers require a US contracting entity (W-9) or you raise institutional VC, work with a cross-border tax attorney and Moroccan *expert-comptable* to evaluate a **US Wyoming LLC** (bootstrapped) or **Delaware C-Corp** (VC-backed) properly structured vis-à-vis Moroccan Office des Changes rules, with a dedicated US CPA calendaring **IRS Form 5472 + Pro Forma 1120** (avoiding the $25,000 penalty).

---

## 6. Pre-Launch Legal Go/No-Go Checklist (10 Mandatory Binary Gates)

**Launch Rule:** All 10 checkboxes MUST be verified **PASS** by `qa-redteam-auditor` and Founder before opening public indexing or launching PR/Product Hunt/Hacker News.

- [ ] **1. Brand & Trademark Clearance Verified:** Final brand name, root domain, social handles, and product copy contain **ZERO** blacklisted trademarks (`Google`, `Apple`, `Stripe`, `Visa`, `Mastercard`, `Cloudflare`, `Shopify`, `OpenAI`, `SSL Labs`, `Speedtest`, `Ookla`, `Agent Pay`), and USPTO / EUIPO / WIPO Nice Class 9 & 42 clearance searches show no confusingly similar live marks.
- [ ] **2. Zero Third-Party Logos & Nominative Fair Use Disclaimers Live:** All protocol references use **plain text only** (zero borrowed Apple Pay/Visa/Mastercard/Stripe/Cloudflare/OpenAI logos), and both the **Sitewide Footer Disclaimer** and **Per-Report Disclaimer** (Section 1.4) render on every page, PDF, and share card.
- [ ] **3. Defamation-Shield Copy Audit Passed:** Automated/manual copy audit confirms **ZERO banned subjective words** (`scam`, `broken`, `unsafe`, `insecure`, `negligent`, `non-compliant`, `illegal`, `vulnerable`, `Wall of Shame`) anywhere in UI components, meta descriptions, OG images, or scoring messages; every check displays an ISO-8601 UTC timestamp and exact HTTP/DNS observation.
- [ ] **4. Edge WAF Neutrality Verified (No False `F` Grades):** Red-team QA confirms that domains returning HTTP `403`, `429`, `503`, or Cloudflare/Akamai bot challenges are marked **`N/A — Edge WAF Active (Not Evaluated)`** rather than penalized with an `F` grade, and the scanner NEVER attempts to bypass anti-bot/CAPTCHA controls.
- [ ] **5. Domain Owner 24-Hour Opt-Out & 1-Click Re-Scan Operational:** `/opt-out` (both instant DNS TXT / `/.well-known/` self-service verification and `legal@` / `abuse@` human workflow) is tested end-to-end: opted-out domains are purged, return `HTTP 410` + `X-Robots-Tag: noindex, nofollow`, disappear from leaderboards, and are hard-blocked from future scans. The free 1-click **"Re-scan Now"** button works with a 10-minute per-domain throttle.
- [ ] **6. Passive-Only Scanner & SSRF Firewall Hard-Verified:** Red-team tests confirm `scanner-core` ONLY issues unauthenticated `GET`/`HEAD` requests on ports `80`/`443` (≤ 12 requests/scan, ≤ 2 MB response cap, ≤ 3 redirects), blocks all private/loopback/link-local/metadata CIDRs (`127.0.0.1`, `169.254.169.254`, `10.0.0.0/8`, `::1`, DNS rebinding) on initial request AND redirect hops, and excludes `.gov`/`.mil`/`.local`/`.internal` from automated leaderboards.
- [ ] **7. Transparent Bot Identity & `robots.txt` Compliance Verified:** Scanner sends `User-Agent: [BrandName]Bot/1.0 (+https://[brand.tld]/bot; abuse@[brand.tld])`; `/bot` page is live; automated batch crawlers strictly respect RFC 9309 `robots.txt` (`[BrandName]Bot` and `*`) and `Crawl-delay`; on-demand scans honor explicit `[BrandName]Bot` disallows.
- [ ] **8. Zero-PII & Cookieless Verification Passed (Browser DevTools Audit):** Loading the homepage, running a free scan, and viewing a report in a fresh Incognito browser sets **ZERO** tracking cookies, **ZERO** `localStorage` tracking IDs, and fires **ZERO** third-party ad/GA4 pixels (only cookieless Cloudflare Web Analytics or Plausible). Backend logs & DB audit confirm **ZERO raw user IP addresses** are persisted (ephemeral ≤ 24h salted hash only).
- [ ] **9. All 5 Mandatory Legal & Trust Pages Live & Linked:** `/terms`, `/privacy`, `/methodology`, `/bot`, and `/opt-out` are live with finalized contact emails (`legal@`, `privacy@`, `abuse@`) routed to an actively monitored inbox with 24-hour SLA alerting.
- [ ] **10. Commercial Billing & Local Compliance Pre-Check (Before Turning On Paid Plans):** Prior to enabling paid subscriptions/API keys, confirm: (a) **Paddle** MoR onboarding & payout routing approved; (b) Moroccan **SARL AU** (or counsel-approved entity) active with compliant Office des Changes repatriation flow; (c) **CNDP Law 09-08** declaration reviewed with Moroccan counsel once collecting customer account emails; and (d) licensed attorney sign-off obtained on `/terms`, `/privacy`, and enterprise DPAs.
