/**
 * High-Intent Curated Comparison Pages (SEO Spec 03 §1.1: /compare/[slug]).
 * Strictly objective technical comparisons — zero third-party logos, zero banned subjective copy.
 */

export interface ComparisonGuide {
  slug: string;
  title: string;
  headline: string;
  description: string;
  leftName: string;
  rightName: string;
  summary: string;
  rows: Array<{
    dimension: string;
    left: string;
    right: string;
  }>;
  engineeringTakeaway: string;
  relatedProtocols: Array<{ label: string; href: string }>;
}

export const COMPARISON_GUIDES: ComparisonGuide[] = [
  {
    slug: "ucp-vs-acp",
    title: "Google UCP vs OpenAI & Stripe ACP — Technical Comparison",
    headline: "Google UCP vs. OpenAI & Stripe ACP (2026–2027)",
    description:
      "Side-by-side technical comparison of Google Universal Commerce Protocol (/.well-known/ucp) and OpenAI/Stripe Agentic Commerce Protocol (/.well-known/acp.json).",
    leftName: "Google UCP (/.well-known/ucp)",
    rightName: "OpenAI & Stripe ACP (/.well-known/acp.json)",
    summary:
      "Both standards let AI shopping agents discover checkout endpoints and execute delegated purchases, yet they differ in discovery path, schema versioning, payment mandates, and ecosystem rollout.",
    rows: [
      {
        dimension: "Discovery Endpoint",
        left: "GET /.well-known/ucp (extensionless JSON)",
        right: "GET /.well-known/acp.json",
      },
      {
        dimension: "Versioning Format",
        left: "Date-versioned ucp.version (e.g. 2026-08-25)",
        right: "Date-versioned api_version / spec_version (e.g. 2026-04-17)",
      },
      {
        dimension: "Supported Transports",
        left: "REST, MCP, and A2A bindings declared under ucp.services",
        right: "REST checkout base_url and MCP endpoint under transports",
      },
      {
        dimension: "Payment Mandate Layer",
        left: "Optional AP2 mandate extension (dev.ucp.common.payment.ap2_mandate)",
        right: "Delegated payment tokens via Stripe / PSP checkout sessions",
      },
      {
        dimension: "Early Platform Adoption",
        left: "Strong default rollout across hosted Shopify storefronts",
        right: "Growing among custom Stripe, SaaS, and headless DTC stacks",
      },
      {
        dimension: "CheckoutLint Rubric Credit",
        left: "Full 24/24 primary Track B credit (no double jeopardy)",
        right: "Full 24/24 primary Track B credit + 8/8 bonus when paired with UCP",
      },
    ],
    engineeringTakeaway:
      "Merchants do not need to pick one winner: publishing both lightweight static discovery manifests (or routing both transports to a shared checkout service) earns cross-ecosystem AI shopping coverage across Google AI Mode and ChatGPT/Stripe flows.",
    relatedProtocols: [
      { label: "Google UCP & AP2 Spec", href: "/protocols/ucp" },
      { label: "OpenAI & Stripe ACP Spec", href: "/protocols/acp" },
      { label: "Publish UCP & ACP Fix Guide", href: "/fixes/ucp-manifest-setup" },
    ],
  },
  {
    slug: "shopify-vs-woocommerce",
    title: "Shopify vs WooCommerce Checkout & Agentic Readiness Benchmark",
    headline: "Shopify vs. WooCommerce — Checkout & Agentic Protocol Readiness",
    description:
      "Compare Apple Pay .well-known verification, Checkout CSP hygiene, Google UCP rollout, and AI crawler accessibility across Shopify and WooCommerce storefronts.",
    leftName: "Shopify Storefronts",
    rightName: "WooCommerce Storefronts",
    summary:
      "Hosted commerce platforms manage TLS, edge caching, and /.well-known files automatically, whereas self-hosted WooCommerce gives engineering teams total control over Nginx headers, robots.txt, and custom JSON-LD.",
    rows: [
      {
        dimension: "Apple Pay .well-known",
        left: "Managed automatically on primary checkout host; watch headless apex/www redirects",
        right: "Requires Stripe/Apple Pay plugin or manual server block with 0 redirects",
      },
      {
        dimension: "Google UCP (/.well-known/ucp)",
        left: "Broad native rollout across modern Shopify storefronts",
        right: "Requires custom route, Nginx static file, or extension",
      },
      {
        dimension: "HTTPS, HSTS & Payment CSP",
        left: "Edge TLS managed; strict custom CSP often omitted on default themes",
        right: "Full header control via Cloudflare/Nginx (high ceiling when configured cleanly)",
      },
      {
        dimension: "Schema.org Product & ReturnPolicy",
        left: "Theme-dependent; MerchantReturnPolicy frequently omitted on homepages",
        right: "Strong structured data via Yoast/RankMath WooCommerce extensions",
      },
      {
        dimension: "AI Shopping Crawlers",
        left: "Default robots.txt welcomes major search bots cleanly",
        right: "Depends on security plugins and Cloudflare Bot Fight rules",
      },
    ],
    engineeringTakeaway:
      "Shopify stores lead out-of-the-box Google UCP and Apple Pay discovery, while well-tuned WooCommerce stacks frequently achieve 90+ on Track A checkout hygiene when HSTS, payment CSP, and Schema.org plugins are configured properly.",
    relatedProtocols: [
      { label: "Live Storefront Leaderboard", href: "/leaderboard" },
      { label: "Apple Pay .well-known Fix", href: "/fixes/apple-pay-domain-verification-failed" },
      { label: "Open Benchmark Dataset", href: "/reports/state-of-agentic-commerce-2027" },
    ],
  },
  {
    slug: "rsl-vs-tdmrep",
    title: "RSL 1.0 vs W3C TDMRep vs Cloudflare Content-Signal",
    headline: "RSL 1.0 vs. W3C TDMRep vs. Cloudflare Content-Signal",
    description:
      "Technical comparison of machine-readable AI content licensing and crawler governance standards for e-commerce storefronts.",
    leftName: "RSL 1.0 & Cloudflare Content-Signal",
    rightName: "W3C TDMRep (/.well-known/tdmrep.json)",
    summary:
      "Modern storefronts increasingly separate live AI shopping discovery from model training opt-outs. Machine-readable licensing standards make those rules unambiguous to automated agents.",
    rows: [
      {
        dimension: "Discovery Mechanism",
        left: "robots.txt directives (Content-Signal / License: URL to RSL XML)",
        right: "Static JSON file at /.well-known/tdmrep.json or HTML meta tag",
      },
      {
        dimension: "Granular AI Separation",
        left: "Explicitly splits search=yes, ai-input=yes, ai-train=no",
        right: "Binary reservation flag (tdm-reservation: 0 or 1) plus policy URL",
      },
      {
        dimension: "EU Copyright Directive Alignment",
        left: "Supports machine-readable reservation & commercial licensing terms",
        right: "Purpose-built W3C community standard aligned with EU DSM Art. 4 TDM opt-out",
      },
      {
        dimension: "Deployment Effort",
        left: "1 line added to robots.txt (~2 minutes)",
        right: "1 small JSON file in public/.well-known/tdmrep.json (~5 minutes)",
      },
      {
        dimension: "CheckoutLint Training Bot Policy",
        left: "Blocking training crawlers incurs 0 pts penalty",
        right: "Setting tdm-reservation: 1 for training incurs 0 pts penalty",
      },
    ],
    engineeringTakeaway:
      "Publish both Content-Signal in robots.txt and a clean /.well-known/tdmrep.json while ensuring your directives never contradict each other (avoid allowing search bots in robots.txt while setting search=no in Content-Signal).",
    relatedProtocols: [
      { label: "AI Crawlers & Licensing Spec", href: "/protocols/rsl" },
      { label: "Two-Bucket robots.txt Fix", href: "/fixes/ai-search-bots-blocked" },
      { label: "Open Scoring Methodology", href: "/methodology" },
    ],
  },
  {
    slug: "apple-pay-vs-google-pay-web",
    title: "Apple Pay vs Google Pay Web Checkout Technical Requirements",
    headline: "Apple Pay vs. Google Pay on the Web — Verification & CSP Checklist",
    description:
      "Compare public domain verification, zero-redirect rules, Permissions-Policy, and Content-Security-Policy requirements for Apple Pay and Google Pay web checkouts.",
    leftName: "Apple Pay on the Web",
    rightName: "Google Pay Web API",
    summary:
      "Both express wallets lift mobile conversion significantly, yet their public endpoint and browser header requirements fail in different ways after CDN or theme deployments.",
    rows: [
      {
        dimension: "Public .well-known File",
        left: "Mandatory /.well-known/apple-developer-merchantid-domain-association (0 redirects)",
        right: "No static .well-known file; domain registered in Google Pay Business Console",
      },
      {
        dimension: "Apex vs www Parity",
        left: "Must return direct HTTP 200 on every exact checkout hostname",
        right: "Authorized origins configured per domain in PSP / Google Console",
      },
      {
        dimension: "Required CSP Origins",
        left: "script-src https://applepay.cdn-apple.com + PSP frame/connect origins",
        right: "script-src https://pay.google.com + frame-src/connect-src https://pay.google.com",
      },
      {
        dimension: "Permissions-Policy Header",
        left: "Must not set payment=()",
        right: "Must allow payment=(self \"https://pay.google.com\")",
      },
      {
        dimension: "Most Common Silent Break",
        left: "Cloudflare Managed WAF or apex-to-www 301 redirect catching .well-known",
        right: "Restrictive CSP frame-src or Permissions-Policy: payment=() header",
      },
    ],
    engineeringTakeaway:
      "Monitor both /.well-known/apple-developer-merchantid-domain-association (0 redirects, non-HTML) and response headers (CSP + Permissions-Policy + HSTS) on every deploy using CheckoutLint CLI or CI checks.",
    relatedProtocols: [
      { label: "Apple Pay .well-known Spec", href: "/protocols/apple-pay" },
      { label: "Apple Pay Fix Guide", href: "/fixes/apple-pay-domain-verification-failed" },
      { label: "Payment CSP & Headers Fix", href: "/fixes/stripe-csp-frame-blocked" },
    ],
  },
  {
    slug: "checkoutlint-vs-checkout-rum",
    title: "Passive Pre-Deploy Checkout Linting vs. Enterprise Checkout RUM Monitoring",
    headline: "CheckoutLint vs. Enterprise Checkout RUM — Complementary Layers",
    description:
      "Objective engineering comparison between zero-JS passive protocol linting in CI/CD (CheckoutLint) and client-side checkout RUM / session-replay monitoring suites.",
    leftName: "CheckoutLint (Passive Edge & CI/CD Linter)",
    rightName: "Enterprise Checkout RUM & Session Replay",
    summary:
      "Engineering teams often wonder whether a lightweight passive protocol linter replaces or complements heavy client-side checkout RUM scripts. Both protect checkout revenue, yet they operate at completely different layers of the stack.",
    rows: [
      {
        dimension: "Checkout JavaScript Tag Required",
        left: "Zero JS scripts — 100% passive external HTTP GET/HEAD probes",
        right: "Requires injecting a client-side monitoring script inside live storefront/checkout DOM",
      },
      {
        dimension: "When Issues Are Caught",
        left: "Pre-deploy in CI/CD (`npx checkoutlint`) + continuous 6h/daily edge diffs",
        right: "Post-deploy after real shoppers encounter browser JS errors in production",
      },
      {
        dimension: "Apple Pay .well-known & Edge WAF/CSP",
        left: "Direct HTTP 200 / zero-redirect / hex-JSON / HSTS / CSP / Permissions-Policy audit",
        right: "Captures DOM console exceptions and session replays; rarely audits .well-known redirects directly",
      },
      {
        dimension: "Agentic Commerce (UCP, ACP, A2A, AI Bots)",
        left: "Full Rubric v2026.4 validation across Google UCP, Stripe ACP, A2A, /llms.txt & robots.txt",
        right: "Focused on human browser sessions; does not validate /.well-known agentic manifests",
      },
      {
        dimension: "Privacy & Cookie Footprint",
        left: "Zero shopper PII, zero session recordings, zero tracking cookies on public scans",
        right: "Processes live shopper browser telemetry and DOM interaction metadata (requires privacy review)",
      },
      {
        dimension: "Typical Annual Investment",
        left: "Free public utility + CLI; automated monitoring starts at $29/mo ($290/yr)",
        right: "Typically $15,000–$30,000+/yr enterprise annual contracts with onboarding",
      },
    ],
    engineeringTakeaway:
      "Start with zero-JS passive protocol linting in CI/CD and daily edge monitoring to block silent Apple Pay .well-known redirects, Payment CSP drift, and UCP/robots.txt regressions before code ships—and pair with client-side RUM only if your checkout volume justifies runtime browser session replay.",
    relatedProtocols: [
      { label: "Cloudflare Apple Pay 301 Fix", href: "/fixes/cloudflare-apple-pay-well-known-redirect" },
      { label: "Pro Monitor Pricing ($29/mo)", href: "/pricing" },
      { label: "CLI & GitHub Actions Docs", href: "/api-docs" },
    ],
  },
];
