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
    maxPoints: 24,
    endpointPath: "/.well-known/ucp",
    summary:
      "Open JSON discovery profile enabling AI shopping agents to locate storefront checkout services, capability schemas, and cryptographic AP2 payment mandate extensions.",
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
    maxPoints: 20,
    endpointPath: "/.well-known/acp.json",
    summary:
      "Machine-readable commerce manifest declaring REST or MCP agentic checkout endpoints and delegated payment capabilities compatible with OpenAI and Stripe ACP flows.",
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
    maxPoints: 14,
    endpointPath: "/.well-known/agent-card.json",
    summary:
      "Standardized Agent Card manifest (A2A v1.0) and MCP Server Card allowing autonomous shopping and support agents to discover storefront skills and endpoints.",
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
    name: "AI Crawlers, Content-Signal, RSL 1.0 & W3C TDMRep",
    category: "AI Crawlers & Licensing",
    track: "Track B (35%)",
    maxPoints: 30,
    endpointPath: "/robots.txt & /.well-known/tdmrep.json",
    summary:
      "Two-Bucket RFC 9309 crawler evaluation paired with explicit machine-readable AI content licensing signals (Cloudflare Content-Signal, RSL 1.0, W3C TDMRep).",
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
];
