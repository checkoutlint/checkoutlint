/**
 * Protocol Reference Library & Remediation Guides (SEO Spec 03 + Protocol Spec 02).
 * All copy is 100% technical, nominative fair use (plain text only, zero third-party logos),
 * and strictly free of banned subjective language.
 */

export interface ProtocolGuide {
  slug: string;
  name: string;
  category: "Checkout & Wallets" | "Agentic Commerce" | "AI Crawlers & Licensing";
  track: "Track A (65%)" | "Track B (35%)";
  maxPoints: number;
  endpointPath: string;
  summary: string;
  whatWeCheck: string[];
  commonPitfalls: string[];
  exampleSnippetTitle: string;
  exampleSnippetLang: string;
  exampleSnippet: string;
  officialSpecLabel: string;
}

export interface FixGuide {
  slug: string;
  title: string;
  track: "Track A" | "Track B";
  pointsRecoverable: number;
  estimatedMinutes: number;
  summary: string;
  symptom: string;
  platforms: Array<{
    name: string;
    code: string;
  }>;
  verificationCommand: string;
}

export const PROTOCOL_GUIDES: ProtocolGuide[] = [
  {
    slug: "apple-pay",
    name: "Apple Pay Domain Association",
    category: "Checkout & Wallets",
    track: "Track A (65%)",
    maxPoints: 25,
    endpointPath: "/.well-known/apple-developer-merchantid-domain-association",
    summary:
      "Public domain verification file required by Apple Pay on the Web before Safari or WebKit renders the Apple Pay express checkout sheet.",
    whatWeCheck: [
      "Direct HTTP 200 OK with zero HTTP 3xx redirects (Apple's domain validator rejects redirect hops).",
      "Non-HTML Content-Type (text/plain or application/octet-stream) with valid hex-encoded JSON payload structure.",
      "Zero edge WAF challenge interstitials (HTTP 403/503) blocking automated domain re-verification.",
      "Apex and www sibling host parity so mobile shoppers on either canonical host retain express checkout.",
    ],
    commonPitfalls: [
      "Global apex-to-www 301 redirect rules inadvertently catching /.well-known/apple-developer-merchantid-domain-association.",
      "Cloudflare Bot Fight Mode or Managed WAF returning HTML challenges to unauthenticated validators.",
      "Adding a .txt extension to the filename instead of serving the exact extensionless path.",
    ],
    exampleSnippetTitle: "Nginx Exact-Match Zero-Redirect Block",
    exampleSnippetLang: "nginx",
    exampleSnippet: `location = /.well-known/apple-developer-merchantid-domain-association {
    default_type text/plain;
    add_header Cache-Control "public, max-age=3600";
    try_files $uri =404;
}`,
    officialSpecLabel: "Apple Pay on the Web — Merchant Domain Verification",
  },
  {
    slug: "ucp",
    name: "Google Universal Commerce Protocol (UCP) & AP2",
    category: "Agentic Commerce",
    track: "Track B (35%)",
    maxPoints: 30,
    endpointPath: "/.well-known/ucp",
    summary:
      "Open JSON discovery profile earning 24 pts (P2_AGENTIC_CHECKOUT_CORE) plus up to 6 pts for AP2 payment mandates, public signing_keys, RFC 9421, or x402 (P2_AGENTIC_TRUST_MANDATES).",
    whatWeCheck: [
      "HTTP 200 JSON payload at /.well-known/ucp with a valid date-versioned ucp.version string (YYYY-MM-DD).",
      "Non-empty ucp.services declarations exposing HTTPS REST, MCP, or A2A transport endpoints.",
      "Structured ucp.capabilities entries (e.g., dev.ucp.shopping.checkout) and optional AP2 mandate extension support.",
    ],
    commonPitfalls: [
      "Returning an SPA HTML fallback page with HTTP 200 instead of application/json.",
      "Exposing http:// (non-TLS) or private localhost endpoints inside ucp.services.",
      "Omitting CORS headers or blocking programmatic GET requests on /.well-known/ucp.",
    ],
    exampleSnippetTitle: "Minimal /.well-known/ucp Discovery Profile",
    exampleSnippetLang: "json",
    exampleSnippet: `{
  "ucp": {
    "version": "2026-08-25",
    "services": {
      "dev.ucp.shopping": [
        {
          "version": "2026-08-25",
          "transport": "rest",
          "endpoint": "https://api.yourstore.com/ucp/v1"
        }
      ]
    },
    "capabilities": {
      "dev.ucp.shopping.checkout": [
        { "version": "2026-08-25" }
      ],
      "dev.ucp.common.payment.ap2_mandate": [
        { "version": "2026-08-25" }
      ]
    }
  }
}`,
    officialSpecLabel: "Universal Commerce Protocol (UCP) & AP2 Mandate Extension",
  },
  {
    slug: "acp",
    name: "OpenAI & Stripe Agentic Commerce Protocol (ACP)",
    category: "Agentic Commerce",
    track: "Track B (35%)",
    maxPoints: 8,
    endpointPath: "/.well-known/acp.json",
    summary:
      "Machine-readable commerce manifest earning full 24 pts as primary protocol (P2_AGENTIC_CHECKOUT_CORE) OR +8 pts for cross-protocol UCP + ACP interoperability (P2_AGENTIC_MULTI_PROTOCOL).",
    whatWeCheck: [
      "HTTP 200 JSON response at /.well-known/acp.json with api_version or spec_version.",
      "Declared REST checkout base URL or MCP endpoint over HTTPS.",
      "Secret-leak sanity check ensuring no live API credentials appear in public manifests.",
    ],
    commonPitfalls: [
      "Serving /.well-known/acp without the .json extension expected by standard validators.",
      "Accidentally exposing staging credentials or non-HTTPS URLs in the public manifest.",
    ],
    exampleSnippetTitle: "Minimal /.well-known/acp.json Manifest",
    exampleSnippetLang: "json",
    exampleSnippet: `{
  "api_version": "2026-04-17",
  "merchant": {
    "name": "Example Store",
    "domain": "yourstore.com"
  },
  "transports": {
    "rest": {
      "base_url": "https://api.yourstore.com/acp/v1"
    },
    "mcp": {
      "endpoint": "https://api.yourstore.com/mcp"
    }
  },
  "capabilities": ["checkout_sessions", "delegated_payment"]
}`,
    officialSpecLabel: "Agentic Commerce Protocol (ACP) Discovery Specification",
  },
  {
    slug: "a2a",
    name: "Agent2Agent (A2A v1.0) Agent Card & MCP",
    category: "Agentic Commerce",
    track: "Track B (35%)",
    maxPoints: 12,
    endpointPath: "/.well-known/agent-card.json",
    summary:
      "Standardized A2A v1.0 Agent Card (8 pts — P2_A2A_AGENT_CARD) and MCP Server Card / WebMCP discovery (4 pts — P2_MCP_WEBMCP_DISCOVERY) totaling 12 Track B pts.",
    whatWeCheck: [
      "Valid JSON at /.well-known/agent-card.json containing name, url, version, and skills array.",
      "Distinguishes A2A v1.0 path from legacy 0.x paths.",
      "Inspects /.well-known/mcp/server-card.json and declarative WebMCP hints without penalizing unshipped runtime JS.",
    ],
    commonPitfalls: [
      "Publishing an empty skills array or missing the canonical HTTPS url field.",
      "Serving HTML 404 wrappers with HTTP 200 status codes on /.well-known/* routes.",
    ],
    exampleSnippetTitle: "Minimal A2A v1.0 /.well-known/agent-card.json",
    exampleSnippetLang: "json",
    exampleSnippet: `{
  "name": "Example Store Shopping Agent",
  "description": "Catalog discovery, availability, and order support.",
  "url": "https://api.yourstore.com/a2a",
  "version": "1.0.0",
  "protocolVersion": "1.0",
  "skills": [
    {
      "id": "catalog_search",
      "name": "Search Product Catalog"
    }
  ]
}`,
    officialSpecLabel: "Agent2Agent Protocol (A2A v1.0) & Model Context Protocol (MCP)",
  },
  {
    slug: "llms-txt",
    name: "AI Navigation (/llms.txt & /llms-full.txt)",
    category: "AI Crawlers & Licensing",
    track: "Track B (35%)",
    maxPoints: 10,
    endpointPath: "/llms.txt",
    summary:
      "Concise Markdown index giving AI shopping assistants and retrieval engines clean links to product catalogs, shipping terms, return policies, and support endpoints.",
    whatWeCheck: [
      "HTTP 200 plain text or Markdown response at /llms.txt (not an HTML shell).",
      "Structured Markdown starting with an H1 heading (# Brand), blockquote summary, and H2 link sections.",
      "Optional presence of /llms-full.txt for deep technical and policy context.",
    ],
    commonPitfalls: [
      "Returning the storefront homepage HTML due to a catch-all SPA router.",
      "Leaving /llms.txt empty or unformatted without actionable catalog and policy links.",
    ],
    exampleSnippetTitle: "Storefront /llms.txt Starter Template",
    exampleSnippetLang: "text",
    exampleSnippet: `# Your Store Name

> Concise description of your product catalog, shipping regions, and warranty terms.

## Shopping & Policies

- [Product Catalog](https://yourstore.com/collections/all): Full catalog with live pricing and stock status.
- [Shipping Rates & Delivery](https://yourstore.com/pages/shipping): Domestic and international delivery estimates.
- [Returns & Exchanges](https://yourstore.com/pages/returns): 30-day return window and refund eligibility.
`,
    officialSpecLabel: "llms.txt Standard Specification",
  },
  {
    slug: "rsl",
    name: "AI Crawlers, Reachability, Content-Signal, RSL 1.0 & W3C TDMRep",
    category: "AI Crawlers & Licensing",
    track: "Track B (35%)",
    maxPoints: 40,
    endpointPath: "/robots.txt & /.well-known/tdmrep.json",
    summary:
      "Two-Bucket RFC 9309 AI Search Crawlers (22 pts), Live Programmatic Reachability (8 pts), and Machine-Readable Content Governance across Content-Signal, RSL 1.0, and W3C TDMRep (10 pts).",
    whatWeCheck: [
      "Bucket 1 (Scored 22 pts): Live AI search and shopping retrieval agents (OAI-SearchBot, ChatGPT-User, Claude-SearchBot, Claude-User, PerplexityBot, Googlebot).",
      "Bucket 2 (Neutral — 0 pts penalty to block): Model training crawlers (GPTBot, ClaudeBot, Google-Extended, Applebot-Extended, Meta-ExternalAgent).",
      "Presence and consistency of Content-Signal directives, RSL 1.0 License links, and /.well-known/tdmrep.json.",
    ],
    commonPitfalls: [
      "Using User-agent: * Disallow: / or overly broad bot rules that block OAI-SearchBot and PerplexityBot alongside training bots.",
      "Contradictory directives where robots.txt allows search bots while Content-Signal sets search=no.",
    ],
    exampleSnippetTitle: "Allow AI Shopping Search While Opting Out of Model Training",
    exampleSnippetLang: "text",
    exampleSnippet: `# Allow live AI shopping & search retrieval (Scored Bucket 1)
User-agent: OAI-SearchBot
Allow: /

User-agent: ChatGPT-User
Allow: /

User-agent: Claude-SearchBot
Allow: /

User-agent: PerplexityBot
Allow: /

# Optional: Opt out of foundation model training (0 pts penalty on CheckoutLint!)
User-agent: GPTBot
Disallow: /

User-agent: ClaudeBot
Disallow: /

Content-Signal: search=yes, ai-input=yes, ai-train=no
`,
    officialSpecLabel: "RFC 9309, Cloudflare Content-Signal, RSL 1.0 & W3C TDMRep",
  },
];

export const FIX_GUIDES: FixGuide[] = [
  {
    slug: "apple-pay-domain-verification-failed",
    title: "Fix Apple Pay .well-known Redirect or 403/404",
    track: "Track A",
    pointsRecoverable: 25,
    estimatedMinutes: 5,
    summary:
      "Serve /.well-known/apple-developer-merchantid-domain-association with HTTP 200 OK, zero redirects, and a WAF skip rule on both apex and www hostnames.",
    symptom:
      "Apple Pay domain verification returns HTTP 301/302 redirect, HTTP 403 edge challenge, or 404 on either the apex or www host.",
    platforms: [
      {
        name: "Cloudflare WAF Skip Rule",
        code: `# Cloudflare Security -> WAF -> Custom Rules (Action: Skip all managed/bot rules)
(http.request.uri.path eq "/.well-known/apple-developer-merchantid-domain-association")`,
      },
      {
        name: "Nginx",
        code: `location = /.well-known/apple-developer-merchantid-domain-association {
    default_type text/plain;
    try_files $uri =404;
}`,
      },
      {
        name: "Vercel (vercel.json)",
        code: `{
  "headers": [
    {
      "source": "/.well-known/apple-developer-merchantid-domain-association",
      "headers": [{ "key": "Content-Type", "value": "text/plain; charset=utf-8" }]
    }
  ]
}`,
      },
    ],
    verificationCommand:
      "curl -i --max-redirs 0 https://yourstore.com/.well-known/apple-developer-merchantid-domain-association",
  },
  {
    slug: "stripe-csp-frame-blocked",
    title: "Configure Payment-Safe Content-Security-Policy & Permissions-Policy",
    track: "Track A",
    pointsRecoverable: 20,
    estimatedMinutes: 15,
    summary:
      "Allow required payment script, frame, and connect origins while ensuring Permissions-Policy does not disable payment=() on checkout routes.",
    symptom:
      "Restrictive Content-Security-Policy omits payment origins (e.g., js.stripe.com, hooks.stripe.com, pay.google.com) or Permissions-Policy sets payment=().",
    platforms: [
      {
        name: "Next.js (next.config.ts)",
        code: `headers: [
  {
    key: "Permissions-Policy",
    value: "payment=(self \\"https://js.stripe.com\\" \\"https://pay.google.com\\")"
  }
]`,
      },
      {
        name: "Nginx",
        code: `add_header Permissions-Policy 'payment=(self "https://js.stripe.com" "https://pay.google.com")' always;
add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;`,
      },
    ],
    verificationCommand: "curl -sI https://yourstore.com/ | grep -iE 'content-security-policy|permissions-policy|strict-transport'",
  },
  {
    slug: "ucp-manifest-setup",
    title: "Publish Google UCP (/.well-known/ucp) & Stripe ACP (/.well-known/acp.json)",
    track: "Track B",
    pointsRecoverable: 24,
    estimatedMinutes: 30,
    summary:
      "Expose versioned, read-only JSON discovery manifests so compliant AI shopping agents can inspect your storefront capabilities and endpoints.",
    symptom:
      "GET /.well-known/ucp or /.well-known/acp.json returns HTTP 404 Not Found or an HTML fallback page.",
    platforms: [
      {
        name: "Next.js / Static public/.well-known/ucp",
        code: `{
  "ucp": {
    "version": "2026-08-25",
    "services": {
      "dev.ucp.shopping": [
        { "version": "2026-08-25", "transport": "rest", "endpoint": "https://api.yourstore.com/ucp/v1" }
      ]
    },
    "capabilities": {
      "dev.ucp.shopping.checkout": [{ "version": "2026-08-25" }]
    }
  }
}`,
      },
      {
        name: "Cloudflare Worker Route",
        code: `if (url.pathname === "/.well-known/ucp") {
  return Response.json(ucpManifest, {
    headers: { "Cache-Control": "public, max-age=3600" }
  });
}`,
      },
    ],
    verificationCommand: "curl -s https://yourstore.com/.well-known/ucp | jq .",
  },
  {
    slug: "ai-search-bots-blocked",
    title: "Separate AI Shopping Search Bots from Model Training Bots in robots.txt",
    track: "Track B",
    pointsRecoverable: 22,
    estimatedMinutes: 10,
    summary:
      "Permit live AI shopping and search retrieval agents while optionally blocking foundation model training crawlers with zero CheckoutLint penalty.",
    symptom:
      "robots.txt blocks OAI-SearchBot, ChatGPT-User, Claude-SearchBot, or PerplexityBot, preventing AI shopping assistants from verifying prices and stock.",
    platforms: [
      {
        name: "robots.txt (RFC 9309 Two-Bucket)",
        code: `User-agent: OAI-SearchBot
Allow: /

User-agent: ChatGPT-User
Allow: /

User-agent: Claude-SearchBot
Allow: /

User-agent: PerplexityBot
Allow: /

# Optional training opt-out (0 pts penalty)
User-agent: GPTBot
Disallow: /

Content-Signal: search=yes, ai-input=yes, ai-train=no`,
      },
    ],
    verificationCommand: "curl -s https://yourstore.com/robots.txt",
  },
  {
    slug: "apple-pay-cloudflare-403-waf",
    title: "Exempt Apple Pay .well-known Verification from Cloudflare WAF & Bot Fight Mode",
    track: "Track A",
    pointsRecoverable: 25,
    estimatedMinutes: 5,
    summary:
      "Prevent Cloudflare Managed WAF challenges, Super Bot Fight Mode, or Managed Challenge rules from returning HTTP 403 or HTML interstitials to Apple Pay domain validators.",
    symptom:
      "GET /.well-known/apple-developer-merchantid-domain-association returns HTTP 403 Forbidden, HTTP 503 challenge HTML, or a Cloudflare cf-mitigated header instead of the raw verification file.",
    platforms: [
      {
        name: "Cloudflare WAF Custom Rule (Skip Action)",
        code: `# Security -> WAF -> Custom Rules -> Create Rule
# Expression:
(http.request.uri.path eq "/.well-known/apple-developer-merchantid-domain-association")

# Action: Skip
# Components to skip:
# - All remaining custom rules
# - All managed rules
# - All Super Bot Fight Mode Rules
# - Browser Integrity Check`,
      },
      {
        name: "Cloudflare Cache Rule (Bypass HTML Transform)",
        code: `# Caching -> Cache Rules -> Create Rule
# Expression:
(http.request.uri.path eq "/.well-known/apple-developer-merchantid-domain-association")

# Settings:
# - Cache eligibility: Eligible for cache (Edge TTL: 1 hour)
# - Disable Rocket Loader & Email Address Obfuscation via Configuration Rules`,
      },
      {
        name: "Cloudflare Worker Exact-Path Response",
        code: `const APPLE_PAY_PATH = "/.well-known/apple-developer-merchantid-domain-association";

if (url.pathname === APPLE_PAY_PATH) {
  return new Response(APPLE_PAY_ASSOCIATION_HEX, {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}`,
      },
    ],
    verificationCommand:
      "curl -sSi --max-redirs 0 -A 'Mozilla/5.0' https://yourstore.com/.well-known/apple-developer-merchantid-domain-association | head -n 15",
  },
  {
    slug: "apple-pay-apex-www-redirect-mismatch",
    title: "Resolve Apex vs. www Redirect Parity for Apple Pay Domain Verification",
    track: "Track A",
    pointsRecoverable: 15,
    estimatedMinutes: 10,
    summary:
      "Exclude /.well-known/apple-developer-merchantid-domain-association from global apex-to-www or www-to-apex HTTP 301 redirect rules so both hostnames pass direct HTTP 200 verification.",
    symptom:
      "One canonical hostname serves HTTP 200 for the Apple Pay association file while its apex or www sibling responds with HTTP 301/302 redirect, causing domain validation drift across payment gateways.",
    platforms: [
      {
        name: "Cloudflare Redirect Rule (Exclude .well-known)",
        code: `# Rules -> Redirect Rules -> Dynamic Redirect
# When incoming requests match:
(http.host eq "yourstore.com" and not starts_with(http.request.uri.path, "/.well-known/"))

# Then:
# Type: Dynamic -> concat("https://www.yourstore.com", http.request.uri.path)
# Status code: 301`,
      },
      {
        name: "Nginx Dual-Host Zero-Redirect Block",
        code: `server {
    listen 443 ssl http2;
    server_name yourstore.com;

    location = /.well-known/apple-developer-merchantid-domain-association {
        default_type text/plain;
        root /var/www/yourstore/public;
        try_files $uri =404;
    }

    location / {
        return 301 https://www.yourstore.com$request_uri;
    }
}`,
      },
      {
        name: "Next.js Middleware Guard",
        code: `export function middleware(request: NextRequest) {
  if (request.nextUrl.pathname.startsWith("/.well-known/")) {
    return NextResponse.next();
  }
  // Safe to run canonical apex/www redirect logic below
}`,
      },
    ],
    verificationCommand:
      "curl -sI --max-redirs 0 https://yourstore.com/.well-known/apple-developer-merchantid-domain-association && curl -sI --max-redirs 0 https://www.yourstore.com/.well-known/apple-developer-merchantid-domain-association",
  },
  {
    slug: "permissions-policy-payment-blocked",
    title: "Enable Payment Request API & Express Wallets in Permissions-Policy Headers",
    track: "Track A",
    pointsRecoverable: 12,
    estimatedMinutes: 5,
    summary:
      "Update overly strict Permissions-Policy headers so embedded Stripe, Apple Pay, Google Pay, and Shop Pay checkout frames retain access to the browser Payment Request API.",
    symptom:
      "HTTP response headers emit Permissions-Policy: payment=() (empty allowlist), silently preventing cross-origin wallet iframes from invoking express payment sheets.",
    platforms: [
      {
        name: "Cloudflare Transform Rule (Modify Response Header)",
        code: `# Rules -> Transform Rules -> Modify Response Header
# Header name: Permissions-Policy
# Operation: Set static
payment=(self "https://js.stripe.com" "https://pay.google.com" "https://applepay.cdn-apple.com")`,
      },
      {
        name: "Next.js (next.config.ts)",
        code: `async headers() {
  return [
    {
      source: "/(.*)",
      headers: [
        {
          key: "Permissions-Policy",
          value: 'payment=(self "https://js.stripe.com" "https://pay.google.com")',
        },
      ],
    },
  ];
}`,
      },
      {
        name: "Nginx / Reverse Proxy",
        code: `add_header Permissions-Policy 'payment=(self "https://js.stripe.com" "https://pay.google.com")' always;`,
      },
    ],
    verificationCommand:
      "curl -sI https://yourstore.com/ | grep -i permissions-policy",
  },
  {
    slug: "schema-org-merchant-return-shipping-policy",
    title: "Add Schema.org MerchantReturnPolicy & OfferShippingDetails JSON-LD",
    track: "Track A",
    pointsRecoverable: 15,
    estimatedMinutes: 15,
    summary:
      "Publish complete Schema.org Product, Offer, OfferShippingDetails, and MerchantReturnPolicy JSON-LD in server-rendered HTML so both Google Shopping and AI shopping agents verify total landed cost.",
    symptom:
      "Storefront product HTML lacks structured JSON-LD priceCurrency, availability, shippingDetails, or hasMerchantReturnPolicy fields, reducing agentic checkout confidence.",
    platforms: [
      {
        name: "Server-Rendered Product + Policy JSON-LD",
        code: `<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "Product",
  "name": "Merino Everyday Runner",
  "sku": "MER-RUN-001",
  "offers": {
    "@type": "Offer",
    "price": "110.00",
    "priceCurrency": "USD",
    "availability": "https://schema.org/InStock",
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
      }
    },
    "hasMerchantReturnPolicy": {
      "@type": "MerchantReturnPolicy",
      "applicableCountry": "US",
      "returnPolicyCategory": "https://schema.org/MerchantReturnFiniteReturnWindow",
      "merchantReturnDays": 30,
      "returnMethod": "https://schema.org/ReturnByMail"
    }
  }
}
</script>`,
      },
      {
        name: "Shopify Liquid Snippet (snippets/product-schema.liquid)",
        code: `{%- assign current_variant = product.selected_or_first_available_variant -%}
<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "Product",
  "name": {{ product.title | json }},
  "offers": {
    "@type": "Offer",
    "price": {{ current_variant.price | money_without_currency | json }},
    "priceCurrency": {{ cart.currency.iso_code | json }},
    "availability": "https://schema.org/{% if current_variant.available %}InStock{% else %}OutOfStock{% endif %}",
    "hasMerchantReturnPolicy": {
      "@type": "MerchantReturnPolicy",
      "applicableCountry": "US",
      "returnPolicyCategory": "https://schema.org/MerchantReturnFiniteReturnWindow",
      "merchantReturnDays": 30
    }
  }
}
</script>`,
      },
    ],
    verificationCommand:
      "curl -s https://yourstore.com/ | grep -o 'MerchantReturnPolicy\\|OfferShippingDetails'",
  },
  {
    slug: "a2a-agent-card-v1-setup",
    title: "Publish an A2A v1.0 Agent Card & MCP Server Card for AI Commerce Agents",
    track: "Track B",
    pointsRecoverable: 14,
    estimatedMinutes: 20,
    summary:
      "Deploy static JSON discovery cards at /.well-known/agent-card.json (A2A v1.0) and /.well-known/mcp/server-card.json so autonomous shopping and support agents can inspect your storefront capabilities.",
    symptom:
      "GET /.well-known/agent-card.json and /.well-known/mcp/server-card.json return HTTP 404 or legacy 0.x paths without a declared skills array.",
    platforms: [
      {
        name: "Static public/.well-known/agent-card.json (A2A v1.0)",
        code: `{
  "name": "YourStore Shopping & Support Agent",
  "description": "Public read-only product search, availability checks, and policy guidance.",
  "url": "https://api.yourstore.com/a2a",
  "version": "1.0.0",
  "protocolVersion": "1.0",
  "capabilities": {
    "streaming": false,
    "pushNotifications": false
  },
  "skills": [
    {
      "id": "catalog_search",
      "name": "Search Product Catalog",
      "description": "Look up live inventory, pricing, and shipping windows."
    }
  ]
}`,
      },
      {
        name: "Static public/.well-known/mcp/server-card.json",
        code: `{
  "serverInfo": {
    "name": "yourstore-mcp",
    "version": "1.0.0"
  },
  "transport": {
    "type": "streamable-http",
    "endpoint": "https://api.yourstore.com/mcp"
  },
  "tools": [
    {
      "name": "search_products",
      "description": "Query live storefront catalog items and stock availability."
    }
  ]
}`,
      },
    ],
    verificationCommand:
      "curl -s https://yourstore.com/.well-known/agent-card.json | jq '{name, protocolVersion, skills}'",
  },
  {
    slug: "cloudflare-content-signal-tdmrep-setup",
    title: "Configure Cloudflare Content-Signal, RSL 1.0 & W3C TDMRep AI Licensing",
    track: "Track B",
    pointsRecoverable: 10,
    estimatedMinutes: 10,
    summary:
      "Declare explicit machine-readable AI search, RAG input, and model training preferences using Cloudflare Content-Signal directives and a W3C /.well-known/tdmrep.json policy.",
    symptom:
      "Storefront robots.txt and /.well-known/tdmrep.json emit no machine-readable AI licensing or Content-Signal policy, leaving search vs. training rights ambiguous.",
    platforms: [
      {
        name: "robots.txt Content-Signal & RSL License Link",
        code: `# Express explicit machine-readable preferences:
# Allow AI shopping search + grounded answers; opt out of foundation model training
Content-Signal: search=yes, ai-input=yes, ai-train=no
License: https://yourstore.com/rsl.xml

User-agent: OAI-SearchBot
Allow: /

User-agent: PerplexityBot
Allow: /

User-agent: GPTBot
Disallow: /`,
      },
      {
        name: "Static public/.well-known/tdmrep.json (W3C TDMRep)",
        code: `[
  {
    "location": "/*",
    "tdm-reservation": 1,
    "tdm-policy": "https://yourstore.com/terms#ai-licensing"
  }
]`,
      },
      {
        name: "Cloudflare Transform Rule (HTTP Header)",
        code: `# Optional HTTP response header parity on storefront routes:
# Header: Content-Signal
# Value: search=yes, ai-input=yes, ai-train=no`,
      },
    ],
    verificationCommand:
      "curl -s https://yourstore.com/robots.txt | grep -iE 'content-signal|license' && curl -s https://yourstore.com/.well-known/tdmrep.json",
  },
  {
    slug: "cloudflare-apple-pay-well-known-redirect",
    title: "Fix Cloudflare Apex-to-www 301 Redirects on Apple Pay .well-known",
    track: "Track A",
    pointsRecoverable: 25,
    estimatedMinutes: 5,
    summary:
      "Exempt /.well-known/apple-developer-merchantid-domain-association from global Cloudflare Redirect Rules and Page Rules so Apple's validator receives direct HTTP 200 with zero redirect hops.",
    symptom:
      "GET https://yourstore.com/.well-known/apple-developer-merchantid-domain-association returns HTTP 301 or 302 redirecting to www.yourstore.com, causing Apple Pay domain registration or Safari express checkout validation to fail.",
    platforms: [
      {
        name: "Cloudflare Redirect Rules (Dynamic Redirect Exclusion)",
        code: `# Cloudflare Dashboard -> Rules -> Redirect Rules -> Edit Apex-to-www Rule
# Incoming requests match -> Custom filter expression:
(http.host eq "yourstore.com" and not starts_with(http.request.uri.path, "/.well-known/"))

# Action: Dynamic Redirect (301) to https://www.yourstore.com\${http.request.uri.path}
# Result: All storefront traffic redirects cleanly to www, while /.well-known/* returns HTTP 200 directly on both hosts.`,
      },
      {
        name: "Cloudflare Worker Exact-Path Guard",
        code: `// Run before any canonical hostname redirect inside your Worker fetch() handler:
const APPLE_PAY_PATH = "/.well-known/apple-developer-merchantid-domain-association";

if (url.pathname === APPLE_PAY_PATH) {
  return new Response(APPLE_PAY_ASSOCIATION_HEX, {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}`,
      },
      {
        name: "CI Verification (GitHub Actions)",
        code: `# Guard every Cloudflare or theme deploy automatically:
npx checkoutlint check yourstore.com --min-track-a 80 --fail-on-apple-pay`,
      },
    ],
    verificationCommand:
      "curl -sI --max-redirs 0 https://yourstore.com/.well-known/apple-developer-merchantid-domain-association && curl -sI --max-redirs 0 https://www.yourstore.com/.well-known/apple-developer-merchantid-domain-association",
  },
  {
    slug: "shopify-headless-hydrogen-apple-pay",
    title: "Configure Apple Pay .well-known & CSP on Headless Shopify (Hydrogen / Next.js)",
    track: "Track A",
    pointsRecoverable: 25,
    estimatedMinutes: 10,
    summary:
      "Serve the extensionless Apple Pay domain verification file directly on your custom headless storefront domain and keep Stripe / Shopify Payments origins allowed in CSP and Permissions-Policy.",
    symptom:
      "Headless Shopify (Hydrogen, Remix, or Next.js on Vercel/Oxygen/Cloudflare) returns HTTP 404 or an SPA index.html fallback at /.well-known/apple-developer-merchantid-domain-association, or redirects checkout requests across apex/www.",
    platforms: [
      {
        name: "Shopify Hydrogen (Remix Route: app/routes/[.well-known].apple-developer-merchantid-domain-association.ts)",
        code: `// Serves exact extensionless text/plain HTTP 200 directly on Oxygen / Workers:
import type { LoaderFunctionArgs } from "@shopify/remix-oxygen";

export async function loader({ context }: LoaderFunctionArgs) {
  const payload = context.env.APPLE_PAY_DOMAIN_ASSOCIATION;
  return new Response(payload, {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}`,
      },
      {
        name: "Next.js App Router (Vercel / Cloudflare)",
        code: `// 1. Place the extensionless file at:
//    public/.well-known/apple-developer-merchantid-domain-association
//
// 2. Ensure middleware.ts bypasses canonical host redirects for /.well-known/*:
export function middleware(req: NextRequest) {
  if (req.nextUrl.pathname.startsWith("/.well-known/")) {
    return NextResponse.next();
  }
}`,
      },
      {
        name: "Verify Hosted vs. Headless Parity",
        code: `# Confirm zero redirects, HTTP 200, and valid hex-JSON payload on your custom domain:
npx checkoutlint check yourstore.com --fail-on-apple-pay`,
      },
    ],
    verificationCommand:
      "curl -i --max-redirs 0 https://yourstore.com/.well-known/apple-developer-merchantid-domain-association",
  },
  {
    slug: "apple-pay-not-showing-safari-ios",
    title: "Apple Pay Button Not Showing on Safari & iOS: 7-Point HTTP & .well-known Checklist",
    track: "Track A",
    pointsRecoverable: 25,
    estimatedMinutes: 10,
    summary:
      "Diagnose why the Apple Pay express checkout button disappears on Safari macOS and iOS by verifying direct HTTP 200 domain association, zero redirects, TLS/HSTS, Payment CSP, Permissions-Policy, and apex/www host parity.",
    symptom:
      "The Apple Pay button does not render in Safari on iOS or macOS (or ApplePaySession merchant validation fails silently) after a CDN rule update, theme deployment, or headless domain migration.",
    platforms: [
      {
        name: "7-Point Production Checklist (HTTP & Headers)",
        code: `# 1. Direct HTTP 200 OK with ZERO 301/302 redirect hops at:
#    https://yourstore.com/.well-known/apple-developer-merchantid-domain-association
# 2. Content-Type is text/plain or application/octet-stream (never text/html SPA fallback)
#    and body contains the exact hex-encoded JSON verification payload with no .txt suffix.
# 3. Zero CDN / Managed WAF challenges (HTTP 403/503 or cf-mitigated headers).
# 4. Apex (yourstore.com) AND www (www.yourstore.com) parity: both hosts return HTTP 200
#    or the registered checkout hostname matches the active Safari storefront host.
# 5. Valid HTTPS TLS 1.2+ certificate chain and Strict-Transport-Security (HSTS) enabled.
# 6. Permissions-Policy permits payment=(self "https://applepay.cdn-apple.com" "https://js.stripe.com").
# 7. Content-Security-Policy allows https://applepay.cdn-apple.com in script-src, connect-src, and frame-src.`,
      },
      {
        name: "Nginx & Cloudflare Zero-Redirect Fix",
        code: `# Nginx exact-match location (place inside both apex and www server blocks):
location = /.well-known/apple-developer-merchantid-domain-association {
    default_type text/plain;
    add_header Cache-Control "public, max-age=3600";
    try_files $uri =404;
}

# Cloudflare Redirect Rule exclusion (prevents apex-to-www 301 on /.well-known/*):
# (http.host eq "yourstore.com" and not starts_with(http.request.uri.path, "/.well-known/"))`,
      },
      {
        name: "Automated CI/CD Regression Gate (GitHub Actions)",
        code: `# Catch silent Apple Pay .well-known or CSP regressions on every deploy:
- name: CheckoutLint Readiness Gate
  uses: checkoutlint/checkoutlint@v0.2.0
  with:
    domain: yourstore.com
    min-track-a: "80"
    fail-on-apple-pay: "true"`,
      },
    ],
    verificationCommand:
      "npx checkoutlint check yourstore.com --fail-on-apple-pay && curl -sSi --max-redirs 0 https://yourstore.com/.well-known/apple-developer-merchantid-domain-association | head -n 12",
  },
  {
    slug: "stripe-3ds-iframe-blocked-csp",
    title: "Fix Stripe 3DS2 Challenge Iframe Restricted by CSP or Permissions-Policy",
    track: "Track A",
    pointsRecoverable: 15,
    estimatedMinutes: 10,
    summary:
      "Allow Stripe Elements, 3D Secure 2 (3DS2) bank challenge iframes, and Payment Request API calls in Content-Security-Policy and Permissions-Policy headers without weakening storefront security.",
    symptom:
      "Browser DevTools reports a Content-Security-Policy frame-src violation for https://hooks.stripe.com or https://js.stripe.com, or 3DS2 SCA authentication modals stall silently during card checkout.",
    platforms: [
      {
        name: "Cloudflare Transform Rule (Payment-Safe CSP & Permissions-Policy)",
        code: `# Rules -> Transform Rules -> Modify Response Header
# 1) Content-Security-Policy (merge with your existing storefront directives):
script-src 'self' https://js.stripe.com https://m.stripe.network;
frame-src 'self' https://js.stripe.com https://hooks.stripe.com https://checkout.stripe.com;
connect-src 'self' https://api.stripe.com https://m.stripe.network https://q.stripe.com;
img-src 'self' data: https://*.stripe.com;
worker-src 'self' blob:;

# 2) Permissions-Policy:
payment=(self "https://js.stripe.com" "https://hooks.stripe.com" "https://pay.google.com")`,
      },
      {
        name: "Next.js (next.config.ts) Response Headers",
        code: `async headers() {
  const csp = [
    "default-src 'self'",
    "script-src 'self' https://js.stripe.com https://m.stripe.network",
    "frame-src 'self' https://js.stripe.com https://hooks.stripe.com https://checkout.stripe.com",
    "connect-src 'self' https://api.stripe.com https://m.stripe.network https://q.stripe.com",
    "worker-src 'self' blob:",
  ].join("; ");

  return [
    {
      source: "/(.*)",
      headers: [
        { key: "Content-Security-Policy", value: csp },
        {
          key: "Permissions-Policy",
          value: 'payment=(self "https://js.stripe.com" "https://hooks.stripe.com" "https://pay.google.com")',
        },
      ],
    },
  ];
}`,
      },
      {
        name: "Nginx / Reverse Proxy",
        code: `add_header Content-Security-Policy "default-src 'self'; script-src 'self' https://js.stripe.com https://m.stripe.network; frame-src 'self' https://js.stripe.com https://hooks.stripe.com https://checkout.stripe.com; connect-src 'self' https://api.stripe.com https://m.stripe.network https://q.stripe.com; worker-src 'self' blob:;" always;
add_header Permissions-Policy 'payment=(self "https://js.stripe.com" "https://hooks.stripe.com" "https://pay.google.com")' always;`,
      },
    ],
    verificationCommand:
      "curl -sI https://yourstore.com/ | grep -iE 'content-security-policy|permissions-policy' && npx checkoutlint check yourstore.com --min-track-a 80",
  },
  {
    slug: "robots-txt-ai-shopping-bots-shopify",
    title: "Allow ChatGPT & Perplexity Shopping Bots While Blocking AI Training Crawlers (robots.txt)",
    track: "Track B",
    pointsRecoverable: 22,
    estimatedMinutes: 5,
    summary:
      "Configure an RFC 9309 Two-Bucket robots.txt policy on Shopify, Cloudflare, or custom storefronts so live AI shopping assistants can verify prices and stock while foundation model training crawlers remain disallowed with zero CheckoutLint penalty.",
    symptom:
      "Blanket AI bot blocks or default managed robots.txt rules disallow OAI-SearchBot, ChatGPT-User, PerplexityBot, or Claude-SearchBot alongside model training crawlers, preventing AI shopping search engines from surfacing live product offers.",
    platforms: [
      {
        name: "Shopify Custom templates/robots.txt.liquid",
        code: `{%- for group in robots.default_groups -%}
  {{- group.user_agent -}}
  {%- for rule in group.rules -%}
    {{- rule -}}
  {%- endfor -%}
  {%- if group.sitemap != blank -%}
    {{- group.sitemap -}}
  {%- endif -%}
{%- endfor -%}

# RFC 9309 Two-Bucket Policy: Allow live AI shopping & search retrieval bots
User-agent: OAI-SearchBot
Allow: /

User-agent: ChatGPT-User
Allow: /

User-agent: PerplexityBot
Allow: /

User-agent: Perplexity-User
Allow: /

User-agent: Claude-SearchBot
Allow: /

User-agent: Claude-User
Allow: /

User-agent: DuckAssistBot
Allow: /

# Opt out of foundation model training (0 CheckoutLint penalty)
User-agent: GPTBot
Disallow: /

User-agent: ClaudeBot
Disallow: /

User-agent: Google-Extended
Disallow: /

User-agent: CCBot
Disallow: /

Content-Signal: search=yes, ai-input=yes, ai-train=no`,
      },
      {
        name: "Cloudflare Managed robots.txt & WAF Allowlist",
        code: `# 1. In Cloudflare Dashboard -> Security -> Bots:
#    If "Block AI Scrapers and Crawlers" is enabled, add a WAF Custom Rule (Skip)
#    for verified AI shopping/search retrieval bots so live price lookups succeed:
(cf.verified_bot_category in {"AI Search" "AI Assistant"})

# 2. Keep training crawlers (GPTBot, ClaudeBot, Google-Extended, CCBot) disallowed
#    in robots.txt and emit machine-readable licensing preferences:
#    Content-Signal: search=yes, ai-input=yes, ai-train=no`,
      },
      {
        name: "Static public/robots.txt (Next.js / Headless)",
        code: `User-agent: *
Allow: /

# Bucket 1: Live AI Shopping & Search Agents (Allowed)
User-agent: OAI-SearchBot
Allow: /
User-agent: ChatGPT-User
Allow: /
User-agent: PerplexityBot
Allow: /
User-agent: Claude-SearchBot
Allow: /
User-agent: Claude-User
Allow: /
User-agent: DuckAssistBot
Allow: /

# Bucket 2: Model Training Crawlers (Disallowed — 0 score penalty)
User-agent: GPTBot
Disallow: /
User-agent: ClaudeBot
Disallow: /
User-agent: Google-Extended
Disallow: /
User-agent: CCBot
Disallow: /

Content-Signal: search=yes, ai-input=yes, ai-train=no`,
      },
    ],
    verificationCommand:
      "curl -s https://yourstore.com/robots.txt | grep -iE 'oai-searchbot|chatgpt-user|perplexitybot|claude-searchbot|gptbot|content-signal'",
  },
  {
    slug: "woocommerce-apple-pay-well-known-apache-nginx",
    title: "Fix Apple Pay .well-known Verification on WooCommerce (Apache .htaccess & Nginx)",
    track: "Track A",
    pointsRecoverable: 25,
    estimatedMinutes: 10,
    summary:
      "Serve the extensionless Apple Pay domain association file directly on WooCommerce storefronts by exempting /.well-known/apple-developer-merchantid-domain-association from WordPress permalink rewrites, apex-to-www redirects, and caching plugins.",
    symptom:
      "WordPress or WooCommerce returns an HTTP 200 HTML 404/theme page, an HTTP 301 redirect to /index.php/.well-known/..., or HTTP 403 Forbidden at /.well-known/apple-developer-merchantid-domain-association instead of the raw Stripe or WooPayments hex-JSON file.",
    platforms: [
      {
        name: "Apache (.htaccess — Place ABOVE # BEGIN WordPress)",
        code: `# Exclude /.well-known/* from WordPress front-controller & canonical redirects
<IfModule mod_rewrite.c>
RewriteEngine On
RewriteRule ^\\.well-known/apple-developer-merchantid-domain-association$ - [L,T=text/plain]
</IfModule>

<Files "apple-developer-merchantid-domain-association">
  ForceType text/plain
  Require all granted
</Files>

# File location on disk (no .txt suffix):
# /var/www/html/.well-known/apple-developer-merchantid-domain-association`,
      },
      {
        name: "Nginx (Exact-Match Block Inside BOTH Apex & www Servers)",
        code: `# Place above "location / { try_files $uri $uri/ /index.php?$args; }"
location = /.well-known/apple-developer-merchantid-domain-association {
    default_type text/plain;
    add_header Cache-Control "public, max-age=3600";
    try_files $uri =404;
}

# Do not redirect /.well-known/ to /index.php or from apex to www.`,
      },
      {
        name: "WP-CLI & Firewall / Plugin Checklist",
        code: `# 1. Exclude /.well-known/apple-developer-merchantid-domain-association in:
#    - Wordfence / Sucuri / Cloudflare WAF Custom Skip Rules
#    - Security plugins that restrict dotfiles ("Hide/Block Dotfiles" options)
# 2. Verify WooCommerce Stripe / WooPayments regenerated the file at:
ls -la public_html/.well-known/apple-developer-merchantid-domain-association`,
      },
    ],
    verificationCommand:
      "curl -sSi --max-redirs 0 https://yourstore.com/.well-known/apple-developer-merchantid-domain-association | head -n 12 && npx checkoutlint check yourstore.com --fail-on-apple-pay",
  },
  {
    slug: "vercel-netlify-apple-pay-well-known-csp",
    title: "Serve Apple Pay .well-known & Payment Headers on Vercel and Netlify (Zero Redirects)",
    track: "Track A",
    pointsRecoverable: 25,
    estimatedMinutes: 8,
    summary:
      "Configure Vercel (vercel.json) and Netlify (_headers / _redirects) so /.well-known/apple-developer-merchantid-domain-association serves direct HTTP 200 text/plain without SPA fallback rewrites, trailing-slash redirects, or restrictive Payment headers.",
    symptom:
      "Headless storefronts deployed on Vercel or Netlify return HTTP 308 trailing-slash redirects, SPA index.html HTTP 200 responses, or Permissions-Policy: payment=() headers that prevent Apple Pay and Stripe Express Checkout from initializing.",
    platforms: [
      {
        name: "Vercel (vercel.json + public/.well-known/...)",
        code: `// Place extensionless file at:
// public/.well-known/apple-developer-merchantid-domain-association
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
        {
          "key": "Permissions-Policy",
          "value": "payment=(self \\"https://js.stripe.com\\" \\"https://applepay.cdn-apple.com\\" \\"https://pay.google.com\\")"
        }
      ]
    }
  ],
  "rewrites": [
    {
      "source": "/((?!\\.well-known/).*)",
      "destination": "/index.html"
    }
  ]
}`,
      },
      {
        name: "Netlify (public/_redirects & public/_headers)",
        code: `# public/_redirects — preserve /.well-known/* BEFORE any SPA catch-all!
/.well-known/*  /.well-known/:splat  200
/*              /index.html          200

# public/_headers
/.well-known/apple-developer-merchantid-domain-association
  Content-Type: text/plain; charset=utf-8
  Cache-Control: public, max-age=3600

/*
  Permissions-Policy: payment=(self "https://js.stripe.com" "https://applepay.cdn-apple.com" "https://pay.google.com")`,
      },
    ],
    verificationCommand:
      "curl -sSi --max-redirs 0 https://yourstore.com/.well-known/apple-developer-merchantid-domain-association | head -n 12 && curl -sI https://yourstore.com/ | grep -i permissions-policy",
  },
];
