import type { FixRecommendation, ScanResult } from "@checkoutlint/shared";

/**
 * Production Copy-Paste Fix Templates (Protocol Spec 02 §5 + P0.3 Distinct Per-Platform Snippets).
 * Strictly objective, clinical remediation text (zero banned subjective words).
 */
export type FixTemplateId =
  | "FIX_APPLE_PAY_UPLOAD_MISSING"
  | "FIX_APPLE_PAY_REDIRECT_PARITY"
  | "FIX_CF_WAF_APPLE_PAY"
  | "FIX_NGINX_VERCEL_APPLE_PAY_HEADERS"
  | "FIX_GOOGLE_UCP_MANIFEST"
  | "FIX_STRIPE_OPENAI_ACP_MANIFEST"
  | "FIX_ROBOTS_AI_SEARCH_VS_TRAINING"
  | "FIX_W3C_TDMREP"
  | "FIX_LLMS_TXT"
  | "FIX_COMMERCE_JSON_LD";

export function buildFixRecommendation(
  fixId: FixTemplateId,
  hostname: string,
  pointsRecoverable: number
): FixRecommendation {
  const host = hostname || "yourdomain.com";

  switch (fixId) {
    case "FIX_APPLE_PAY_UPLOAD_MISSING": {
      const genericSnippet = `# 1. Download your Apple Pay domain association file from Stripe Dashboard
#    (Settings -> Payments -> Payment method domains -> Add domain: ${host})
#    or Apple Developer Portal (Certificates, Identifiers & Profiles -> Merchant IDs).
#
# 2. Host the exact EXTENSIONLESS file at:
#    https://${host}/.well-known/apple-developer-merchantid-domain-association
#
# 3. Verify direct HTTP 200 with zero redirects:
curl -i --max-redirs 0 https://${host}/.well-known/apple-developer-merchantid-domain-association`;

      const shopifySnippet = `# Shopify Hosted Storefront (Shopify Payments):
# 1. Open Shopify Admin -> Settings -> Payments -> Shopify Payments -> Manage -> Wallets.
# 2. Enable Apple Pay (Shopify automatically serves /.well-known/apple-developer-merchantid-domain-association
#    on your primary connected domain).
#
# Headless Shopify (Hydrogen / Next.js) on custom domain ${host}:
# 3. Place the verification file from Stripe / Apple Developer inside:
#    public/.well-known/apple-developer-merchantid-domain-association
#    (no .txt extension) and ensure your router serves it as text/plain with HTTP 200.`;

      const vercelSnippet = `// 1. Save the extensionless file to:
//    public/.well-known/apple-developer-merchantid-domain-association
//
// 2. Ensure vercel.json serves it as text/plain (not SPA HTML fallback):
{
  "headers": [
    {
      "source": "/.well-known/apple-developer-merchantid-domain-association",
      "headers": [
        { "key": "Content-Type", "value": "text/plain; charset=utf-8" },
        { "key": "Cache-Control", "value": "public, max-age=3600" }
      ]
    }
  ]
}`;

      const nginxSnippet = `# 1. Copy the extensionless file to /var/www/html/.well-known/apple-developer-merchantid-domain-association
# 2. Add an exact-match Nginx block before any SPA catch-all or redirect rule:
location = /.well-known/apple-developer-merchantid-domain-association {
    root /var/www/html;
    default_type text/plain;
    add_header Cache-Control "public, max-age=3600" always;
    try_files $uri =404;
}`;

      const cloudflareSnippet = `// Cloudflare Worker / Pages: serve the extensionless verification file directly
// without falling through to an SPA index.html or redirect rule:
const APPLE_PAY_PATH = "/.well-known/apple-developer-merchantid-domain-association";

if (url.pathname === APPLE_PAY_PATH) {
  return new Response(APPLE_PAY_ASSOCIATION_HEX, {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}`;

      return {
        fixId,
        track: "track_a_checkout_hygiene",
        title: "Upload Missing Apple Pay Domain Verification File (/.well-known)",
        impactSummary:
          "Publishes the extensionless Apple Pay domain association file with HTTP 200 OK so Safari and WebKit browsers can render Apple Pay express checkout on your origin.",
        pointsRecoverable,
        estimatedMinutes: 5,
        platforms: ["shopify", "vercel", "nginx", "cloudflare", "generic"],
        codeLanguage: "text",
        codeSnippet: shopifySnippet,
        platformSnippets: {
          shopify: { language: "text", code: shopifySnippet },
          vercel: { language: "json", code: vercelSnippet },
          nginx: { language: "nginx", code: nginxSnippet },
          cloudflare: { language: "text", code: cloudflareSnippet },
          generic: { language: "text", code: genericSnippet },
        },
        docUrl: "https://checkoutlint.dev/fixes/apple-pay-domain-verification-failed",
      };
    }

    case "FIX_APPLE_PAY_REDIRECT_PARITY": {
      const apexHost = host.replace(/^www\./i, "");
      const wwwHost = `www.${apexHost}`;
      const cfSnippet = `# Cloudflare Dashboard -> Rules -> Redirect Rules -> Dynamic Redirect
# Exclude /.well-known/ from global apex <-> www 301 redirect rules:
(http.host eq "${apexHost}" and not starts_with(http.request.uri.path, "/.well-known/"))

# Then verify BOTH apex and www return HTTP 200 directly with 0 redirects:
curl -sI --max-redirs 0 https://${apexHost}/.well-known/apple-developer-merchantid-domain-association
curl -sI --max-redirs 0 https://${wwwHost}/.well-known/apple-developer-merchantid-domain-association`;

      const nginxSnippet = `# Serve /.well-known/apple-developer-merchantid-domain-association with HTTP 200
# on BOTH the apex and www server blocks before any 301 canonical redirect:
server {
    listen 443 ssl http2;
    server_name ${apexHost};

    location = /.well-known/apple-developer-merchantid-domain-association {
        root /var/www/html;
        default_type text/plain;
        try_files $uri =404;
    }

    location / {
        return 301 https://${wwwHost}$request_uri;
    }
}`;

      const shopifySnippet = `# Shopify + Reverse Proxy / Custom Apex Redirect (${host}):
# 1. In Shopify Admin -> Settings -> Domains, confirm which host (apex vs www) is your Primary Domain.
# 2. If you proxy or redirect apex -> www in Cloudflare/Fastly, exempt:
#    /.well-known/apple-developer-merchantid-domain-association
#    so Apple's validator receives direct HTTP 200 on the checkout hostname without a 301 hop.`;

      const vercelSnippet = `// Next.js / Vercel middleware.ts — bypass canonical host redirects for /.well-known/*
import { NextResponse, type NextRequest } from "next/server";

export function middleware(request: NextRequest) {
  if (request.nextUrl.pathname.startsWith("/.well-known/")) {
    return NextResponse.next();
  }
  // Safe to apply apex <-> www canonical 301 redirect below
}`;

      const genericSnippet = `# Apple Pay's domain validator strictly rejects HTTP 301/302/307/308 redirects.
# Ensure your load balancer, CDN, or middleware serves HTTP 200 directly on:
#   https://${host}/.well-known/apple-developer-merchantid-domain-association
#
# Verify zero redirect hops with:
curl -i --max-redirs 0 https://${host}/.well-known/apple-developer-merchantid-domain-association`;

      return {
        fixId,
        track: "track_a_checkout_hygiene",
        title: "Eliminate HTTP Redirects & Apex/www Mismatch on Apple Pay .well-known",
        impactSummary:
          "Exempts /.well-known/apple-developer-merchantid-domain-association from apex/www 301 redirects so Apple's validator receives direct HTTP 200 with zero redirect hops.",
        pointsRecoverable,
        estimatedMinutes: 10,
        platforms: ["cloudflare", "nginx", "vercel", "shopify", "generic"],
        codeLanguage: "text",
        codeSnippet: cfSnippet,
        platformSnippets: {
          cloudflare: { language: "text", code: cfSnippet },
          nginx: { language: "nginx", code: nginxSnippet },
          vercel: { language: "text", code: vercelSnippet },
          shopify: { language: "text", code: shopifySnippet },
          generic: { language: "text", code: genericSnippet },
        },
        docUrl: "https://checkoutlint.dev/fixes/apple-pay-apex-www-redirect-mismatch",
      };
    }

    case "FIX_CF_WAF_APPLE_PAY": {
      const cfSnippet = `# Cloudflare Dashboard -> Security -> WAF -> Custom Rules -> Action: Skip (Priority #1)
(http.request.uri.path eq "/.well-known/apple-developer-merchantid-domain-association")

# Components to skip:
# - All remaining custom rules
# - Super Bot Fight Mode / Bot Management
# - All managed rules
# - Browser Integrity Check`;

      const shopifySnippet = `# Shopify Storefront behind Orange-Cloud Cloudflare / Enterprise O2O:
# 1. In your Cloudflare zone for ${host}, create a WAF Custom Rule (Priority #1, Action: Skip):
#    (http.request.uri.path eq "/.well-known/apple-developer-merchantid-domain-association")
# 2. Disable Bot Fight Mode & Managed Challenges for that exact path so Apple Pay
#    periodic re-verification checks are never intercepted with HTTP 403/503.`;

      const genericSnippet = `# Edge WAF / CDN Allowlist (Fastly, Akamai, AWS WAF, Imperva):
# Create a high-priority bypass/allow rule matching exact URI path:
#   /.well-known/apple-developer-merchantid-domain-association
#
# Action: Allow (skip JS/CAPTCHA challenges, rate limiting, and HTML injection).
# Verify with:
curl -i --max-redirs 0 https://${host}/.well-known/apple-developer-merchantid-domain-association`;

      return {
        fixId,
        track: "track_a_checkout_hygiene",
        title: "Exempt Apple Pay .well-known Path from Edge WAF Challenges",
        impactSummary:
          "Prevents edge WAF or bot challenges from returning HTTP 403/429/503 interstitials to Apple Pay domain re-verification validators.",
        pointsRecoverable,
        estimatedMinutes: 5,
        platforms: ["cloudflare", "shopify", "generic"],
        codeLanguage: "text",
        codeSnippet: cfSnippet,
        platformSnippets: {
          cloudflare: { language: "text", code: cfSnippet },
          shopify: { language: "text", code: shopifySnippet },
          generic: { language: "text", code: genericSnippet },
        },
        docUrl: "https://checkoutlint.dev/fixes/apple-pay-cloudflare-403-waf",
      };
    }

    case "FIX_NGINX_VERCEL_APPLE_PAY_HEADERS": {
      const nginxSnippet = `# Nginx — HSTS (>= 1 yr), Payment-Safe Permissions-Policy & Payment-Aware CSP
add_header Strict-Transport-Security "max-age=31536000; includeSubDomains; preload" always;
add_header Permissions-Policy 'payment=(self "https://js.stripe.com" "https://checkout.stripe.com" "https://pay.google.com")' always;
add_header Content-Security-Policy "default-src 'self'; script-src 'self' https://js.stripe.com https://checkout.stripe.com https://applepay.cdn-apple.com https://pay.google.com; frame-src 'self' https://js.stripe.com https://hooks.stripe.com https://checkout.stripe.com https://pay.google.com; connect-src 'self' https://api.stripe.com https://checkout.stripe.com https://applepay.cdn-apple.com https://pay.google.com; worker-src 'self' blob:;" always;`;

      const vercelSnippet = `// next.config.ts (Vercel / Next.js) — Payment-Safe Security Headers
async headers() {
  return [
    {
      source: "/(.*)",
      headers: [
        { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains; preload" },
        { key: "Permissions-Policy", value: 'payment=(self "https://js.stripe.com" "https://pay.google.com")' },
        {
          key: "Content-Security-Policy",
          value: "default-src 'self'; script-src 'self' https://js.stripe.com https://applepay.cdn-apple.com https://pay.google.com; frame-src 'self' https://js.stripe.com https://hooks.stripe.com https://pay.google.com; connect-src 'self' https://api.stripe.com https://pay.google.com; worker-src 'self' blob:;",
        },
      ],
    },
  ];
}`;

      const cfSnippet = `# Cloudflare Dashboard -> Rules -> Transform Rules -> Modify Response Header
# 1. Strict-Transport-Security = max-age=31536000; includeSubDomains; preload
# 2. Permissions-Policy        = payment=(self "https://js.stripe.com" "https://pay.google.com")
# 3. Ensure Content-Security-Policy permits js.stripe.com, hooks.stripe.com (3DS2),
#    api.stripe.com, applepay.cdn-apple.com, and pay.google.com.`;

      const genericSnippet = `# Required HTTP response headers on https://${host}/:
Strict-Transport-Security: max-age=31536000; includeSubDomains; preload
Permissions-Policy: payment=(self "https://js.stripe.com" "https://checkout.stripe.com" "https://pay.google.com")

# Verify live headers:
curl -sI https://${host}/ | grep -iE 'strict-transport|permissions-policy|content-security-policy'`;

      return {
        fixId,
        track: "track_a_checkout_hygiene",
        title: "Configure HSTS, Payment-Safe CSP & Permissions-Policy Headers",
        impactSummary:
          "Enforces 1-year HSTS while ensuring Content-Security-Policy and Permissions-Policy permit Stripe, Apple Pay, and Google Pay checkout frames.",
        pointsRecoverable,
        estimatedMinutes: 10,
        platforms: ["nginx", "vercel", "cloudflare", "generic"],
        codeLanguage: "nginx",
        codeSnippet: nginxSnippet,
        platformSnippets: {
          nginx: { language: "nginx", code: nginxSnippet },
          vercel: { language: "text", code: vercelSnippet },
          cloudflare: { language: "text", code: cfSnippet },
          generic: { language: "text", code: genericSnippet },
        },
        docUrl: "https://checkoutlint.dev/fixes/stripe-csp-frame-blocked",
      };
    }

    case "FIX_GOOGLE_UCP_MANIFEST": {
      const ucpJson = JSON.stringify(
        {
          ucp: {
            version: "2026-08-25",
            services: {
              "dev.ucp.shopping": [
                {
                  version: "2026-08-25",
                  spec: "https://ucp.dev/2026-08-25/specification/overview",
                  transport: "rest",
                  schema: "https://ucp.dev/2026-08-25/services/shopping/rest.openapi.json",
                  endpoint: `https://${host}/api/ucp`,
                },
              ],
            },
            capabilities: {
              "dev.ucp.shopping.checkout": [
                {
                  version: "2026-08-25",
                  spec: "https://ucp.dev/2026-08-25/specification/shopping/checkout",
                  schema: "https://ucp.dev/2026-08-25/schemas/shopping/checkout.json",
                },
              ],
              "dev.ucp.common.payment.ap2_mandate": [
                {
                  version: "2026-08-25",
                  spec: "https://ucp.dev/2026-08-25/specification/payment/extensions/ap2-mandates",
                  schema: "https://ucp.dev/2026-08-25/schemas/common/payment_ap2_mandate.json",
                  extends: "dev.ucp.shopping.checkout",
                },
              ],
            },
          },
        },
        null,
        2
      );

      const shopifySnippet = `# Shopify Storefronts:
# 1. Native Shopify themes automatically publish /.well-known/ucp when Agentic Storefronts
#    is enabled in Shopify Admin -> Sales Channels / Online Store.
# 2. Headless storefronts (Hydrogen / Next.js): proxy GET /.well-known/ucp to your
#    Shopify storefront domain or publish static public/.well-known/ucp JSON with
#    Content-Type: application/json.`;

      const vercelSnippet = `// app/.well-known/ucp/route.ts (Next.js App Router on Vercel / Cloudflare Workers)
export function GET() {
  return Response.json(
${ucpJson
  .split("\n")
  .map((l) => "    " + l)
  .join("\n")},
    { headers: { "Cache-Control": "public, max-age=3600" } }
  );
}`;

      return {
        fixId,
        track: "track_b_agentic_readiness",
        title: "Publish Google Universal Commerce Protocol Manifest (/.well-known/ucp)",
        impactSummary:
          "Enables AI shopping agents to discover checkout capabilities, payment handlers, and AP2 mandate extensions.",
        pointsRecoverable,
        estimatedMinutes: 20,
        platforms: ["generic", "shopify", "vercel"],
        codeLanguage: "json",
        codeSnippet: ucpJson,
        platformSnippets: {
          generic: { language: "json", code: ucpJson },
          shopify: { language: "text", code: shopifySnippet },
          vercel: { language: "text", code: vercelSnippet },
        },
        docUrl: "https://checkoutlint.dev/fixes/ucp-manifest-setup",
      };
    }

    case "FIX_STRIPE_OPENAI_ACP_MANIFEST": {
      const acpJson = JSON.stringify(
        {
          protocol: {
            name: "acp",
            version: "2026-04-17",
            supported_versions: ["2026-01-30", "2026-04-17"],
          },
          api_base_url: `https://${host}/api/acp`,
          transports: ["rest", "mcp"],
          capabilities: {
            services: ["checkout", "carts", "product_feed", "orders"],
            supported_currencies: ["usd", "eur"],
            supported_locales: ["en-US"],
          },
        },
        null,
        2
      );

      const vercelSnippet = `// Place at public/.well-known/acp.json (or serve via app/.well-known/acp.json/route.ts)
export function GET() {
  return Response.json(
${acpJson
  .split("\n")
  .map((l) => "    " + l)
  .join("\n")},
    { headers: { "Cache-Control": "public, max-age=3600" } }
  );
}`;

      return {
        fixId,
        track: "track_b_agentic_readiness",
        title: "Publish Agentic Commerce Protocol Manifest (/.well-known/acp.json)",
        impactSummary:
          "Declares public ACP REST/MCP checkout endpoints and supported currencies for OpenAI & Stripe agentic commerce clients.",
        pointsRecoverable,
        estimatedMinutes: 15,
        platforms: ["generic", "vercel"],
        codeLanguage: "json",
        codeSnippet: acpJson,
        platformSnippets: {
          generic: { language: "json", code: acpJson },
          vercel: { language: "text", code: vercelSnippet },
        },
        docUrl: "https://checkoutlint.dev/protocols/acp",
      };
    }

    case "FIX_ROBOTS_AI_SEARCH_VS_TRAINING": {
      const robotsTxt = `License: https://${host}/license.xml
Content-Signal: search=yes, ai-input=yes, ai-train=no

# Allow Live AI Search & Shopping Crawlers (Scored Bucket 1)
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

# Optional: Opt Out of Model Training Crawlers (0 scoring penalty)
User-agent: GPTBot
Disallow: /

User-agent: ClaudeBot
Disallow: /

User-agent: Google-Extended
Disallow: /

User-agent: *
Allow: /
Disallow: /cart
Disallow: /checkout
Sitemap: https://${host}/sitemap.xml`;

      const cfSnippet = `# Cloudflare AI Crawl Control + Managed robots.txt:
# 1. Open Security -> Bots -> AI Crawl Control for ${host}.
# 2. Set Action = Allow for Search/Assistant bots (OAI-SearchBot, ChatGPT-User,
#    Claude-SearchBot, PerplexityBot) while optionally Blocking Training crawlers (GPTBot, ClaudeBot).
# 3. Enable Content-Signal header/directive: search=yes, ai-input=yes, ai-train=no`;

      const shopifySnippet = `# Shopify Admin -> Online Store -> Themes -> Edit Code -> templates/robots.txt.liquid
{% for group in robots.default_groups %}
  {{- group.user_agent -}}
  {% for rule in group.rules %}{{ rule }}{% endfor %}
{% endfor %}

User-agent: OAI-SearchBot
Allow: /

User-agent: PerplexityBot
Allow: /

# Optional training opt-out (0 CheckoutLint penalty):
User-agent: GPTBot
Disallow: /

Content-Signal: search=yes, ai-input=yes, ai-train=no`;

      const vercelSnippet = `// app/robots.ts (Next.js App Router)
import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: ["OAI-SearchBot", "ChatGPT-User", "Claude-SearchBot", "Claude-User", "PerplexityBot", "Perplexity-User", "Googlebot"], allow: "/" },
      { userAgent: ["GPTBot", "ClaudeBot", "Google-Extended"], disallow: "/" },
      { userAgent: "*", allow: "/", disallow: ["/cart", "/checkout"] },
    ],
    sitemap: "https://${host}/sitemap.xml",
  };
}`;

      return {
        fixId,
        track: "track_b_agentic_readiness",
        title: "Configure Commerce-Smart robots.txt (Allow AI Search, Optional Training Opt-Out)",
        impactSummary:
          "Permits live AI shopping/search bots while optionally blocking model training bots and adding Content-Signal + RSL.",
        pointsRecoverable,
        estimatedMinutes: 5,
        platforms: ["generic", "cloudflare", "shopify", "vercel"],
        codeLanguage: "text",
        codeSnippet: robotsTxt,
        platformSnippets: {
          generic: { language: "text", code: robotsTxt },
          cloudflare: { language: "text", code: cfSnippet },
          shopify: { language: "text", code: shopifySnippet },
          vercel: { language: "text", code: vercelSnippet },
        },
        docUrl: "https://checkoutlint.dev/fixes/ai-search-bots-blocked",
      };
    }

    case "FIX_W3C_TDMREP": {
      const tdmJson = JSON.stringify(
        [
          {
            location: "/",
            "tdm-reservation": 1,
            "tdm-policy": `https://${host}/ai-licensing`,
          },
        ],
        null,
        2
      );

      const vercelSnippet = `// Save to public/.well-known/tdmrep.json (automatically served as application/json)
// Optional: also add HTTP header in next.config.ts:
// { key: "Content-Signal", value: "search=yes, ai-input=yes, ai-train=no" }
${tdmJson}`;

      const nginxSnippet = `# Serve /.well-known/tdmrep.json + HTTP Content-Signal header in Nginx:
location = /.well-known/tdmrep.json {
    root /var/www/html;
    default_type application/json;
    add_header Cache-Control "public, max-age=86400" always;
    try_files $uri =404;
}
add_header Content-Signal "search=yes, ai-input=yes, ai-train=no" always;`;

      return {
        fixId,
        track: "track_b_agentic_readiness",
        title: "Publish W3C TDM Reservation File (/.well-known/tdmrep.json) & Content-Signal",
        impactSummary:
          "Declares machine-readable Text and Data Mining and AI content governance preferences using W3C TDMRep and Cloudflare Content-Signal.",
        pointsRecoverable,
        estimatedMinutes: 5,
        platforms: ["generic", "vercel", "nginx"],
        codeLanguage: "json",
        codeSnippet: tdmJson,
        platformSnippets: {
          generic: { language: "json", code: tdmJson },
          vercel: { language: "text", code: vercelSnippet },
          nginx: { language: "nginx", code: nginxSnippet },
        },
        docUrl: "https://checkoutlint.dev/fixes/cloudflare-content-signal-tdmrep-setup",
      };
    }

    case "FIX_LLMS_TXT": {
      const llmsTxt = `# ${host}

> Official storefront catalog, pricing, shipping, and return policy directory for automated agents.

## Core Storefront Pages
- [Catalog](https://${host}/collections/all): Primary product catalog
- [Shipping Policy](https://${host}/policies/shipping): Delivery rates and transit times
- [Return Policy](https://${host}/policies/returns): Return windows and refund terms`;

      const vercelSnippet = `// app/llms.txt/route.ts (Next.js App Router with explicit UTF-8 charset)
export function GET() {
  const body = \`${llmsTxt}\`;
  return new Response(body, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}`;

      const shopifySnippet = `# Shopify Storefront:
# Option A (Edge Worker / Cloudflare Proxy): intercept GET /llms.txt and return plain text Markdown.
# Option B (Shopify Redirect / App Proxy): route /llms.txt to a static CDN text/plain file
# containing your H1 brand title, blockquote summary, and H2 links to /collections/all,
# /policies/shipping-policy, and /policies/refund-policy.`;

      return {
        fixId,
        track: "track_b_agentic_readiness",
        title: "Add /llms.txt Storefront & Catalog Discovery File",
        impactSummary:
          "Gives AI agents a concise, low-token Markdown directory of your catalog, shipping, and return policies.",
        pointsRecoverable,
        estimatedMinutes: 10,
        platforms: ["generic", "vercel", "shopify"],
        codeLanguage: "text",
        codeSnippet: llmsTxt,
        platformSnippets: {
          generic: { language: "text", code: llmsTxt },
          vercel: { language: "text", code: vercelSnippet },
          shopify: { language: "text", code: shopifySnippet },
        },
        docUrl: "https://checkoutlint.dev/protocols/llms-txt",
      };
    }

    case "FIX_COMMERCE_JSON_LD": {
      const genericHtml = `<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "OnlineStore",
  "name": "${host}",
  "url": "https://${host}",
  "hasMerchantReturnPolicy": {
    "@type": "MerchantReturnPolicy",
    "applicableCountry": "US",
    "returnPolicyCategory": "https://schema.org/MerchantReturnFiniteReturnWindow",
    "merchantReturnDays": 30,
    "returnFees": "https://schema.org/FreeReturn"
  }
}
</script>`;

      const shopifyLiquid = `{# Shopify Liquid: snippets/commerce-schema.liquid (include in layout/theme.liquid) #}
<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "OnlineStore",
  "name": {{ shop.name | json }},
  "url": {{ shop.url | json }},
  "hasMerchantReturnPolicy": {
    "@type": "MerchantReturnPolicy",
    "applicableCountry": "US",
    "returnPolicyCategory": "https://schema.org/MerchantReturnFiniteReturnWindow",
    "merchantReturnDays": 30,
    "returnMethod": "https://schema.org/ReturnByMail"
  }
}
</script>`;

      return {
        fixId,
        track: "track_a_checkout_hygiene",
        title: "Add Structured Commerce JSON-LD (Offer, Shipping & Return Policy)",
        impactSummary:
          "Provides structured price, availability, return window, and shipping details for shopping search and AI agents.",
        pointsRecoverable,
        estimatedMinutes: 15,
        platforms: ["generic", "shopify"],
        codeLanguage: "html",
        codeSnippet: genericHtml,
        platformSnippets: {
          generic: { language: "html", code: genericHtml },
          shopify: { language: "html", code: shopifyLiquid },
        },
        docUrl: "https://checkoutlint.dev/fixes/schema-org-merchant-return-shipping-policy",
      };
    }
  }
}

const KNOWN_FIX_TEMPLATE_IDS = new Set<string>([
  "FIX_APPLE_PAY_UPLOAD_MISSING",
  "FIX_APPLE_PAY_REDIRECT_PARITY",
  "FIX_CF_WAF_APPLE_PAY",
  "FIX_NGINX_VERCEL_APPLE_PAY_HEADERS",
  "FIX_GOOGLE_UCP_MANIFEST",
  "FIX_STRIPE_OPENAI_ACP_MANIFEST",
  "FIX_ROBOTS_AI_SEARCH_VS_TRAINING",
  "FIX_W3C_TDMREP",
  "FIX_LLMS_TXT",
  "FIX_COMMERCE_JSON_LD",
]);

/**
 * Hydrates cached D1/KV ScanResult snapshots generated prior to Rubric v2026.4 fix-schema
 * upgrades so EVERY report (API JSON + UI) consistently exposes:
 * - explicit `track` on every FixRecommendation (preventing bare "+24 pts" badges)
 * - distinct per-platform `platformSnippets` on every FixRecommendation
 * - failure-mode-accurate Apple Pay fixes (404/SPA -> Upload Missing; 3xx/sibling -> Redirect Parity)
 * - dynamic AI Search & Live Shopping crawler count matching `crawlerMatrix`
 */
export function hydrateLegacyScanResult(scan: ScanResult): ScanResult {
  const applePayCheck = scan.checks.find((c) => c.id === "P1_APPLE_PAY_DOMAIN");
  let preferredApplePayFixId: FixTemplateId | null = null;
  if (applePayCheck && applePayCheck.status !== "pass") {
    const primaryEvidence = applePayCheck.evidence[0]?.value ?? "";
    const allEvidence = applePayCheck.evidence.map((e) => e.value).join(" ");
    if (/HTTP 30[1278]|->/i.test(primaryEvidence) || applePayCheck.status === "warn") {
      preferredApplePayFixId = "FIX_APPLE_PAY_REDIRECT_PARITY";
    } else if (
      /HTTP 404/i.test(primaryEvidence) ||
      /SPA|HTML/i.test(applePayCheck.details) ||
      /HTTP 404/i.test(allEvidence)
    ) {
      preferredApplePayFixId = "FIX_APPLE_PAY_UPLOAD_MISSING";
    } else if (/HTTP (403|429|503)/i.test(primaryEvidence)) {
      preferredApplePayFixId = "FIX_CF_WAF_APPLE_PAY";
    }
  }

  const hydrateFix = (fix: FixRecommendation): FixRecommendation => {
    let targetId = fix.fixId;
    if (targetId === "FIX_CF_WAF_APPLE_PAY" && preferredApplePayFixId) {
      targetId = preferredApplePayFixId;
    }

    const needsUpgrade =
      targetId !== fix.fixId ||
      !fix.track ||
      !fix.platformSnippets ||
      Object.keys(fix.platformSnippets).length === 0;

    if (needsUpgrade && KNOWN_FIX_TEMPLATE_IDS.has(targetId)) {
      return buildFixRecommendation(
        targetId as FixTemplateId,
        scan.hostname,
        fix.pointsRecoverable
      );
    }
    return fix;
  };

  const searchBotsCount = scan.crawlerMatrix.filter(
    (c) => c.bucket === "ai_search_shopping" || c.bucket === "ai_live_user"
  ).length;

  let mutated = false;
  const hydratedChecks = scan.checks.map((check) => {
    let summary = check.summary;
    if (check.id === "P3_ROBOTS_AI_CRAWLERS" && searchBotsCount > 0) {
      const updatedSummary = summary.replace(
        /All \d+ primary AI Search/,
        `All ${searchBotsCount} primary AI Search`
      );
      if (updatedSummary !== summary) {
        summary = updatedSummary;
        mutated = true;
      }
    }
    const remediation = check.remediation ? hydrateFix(check.remediation) : undefined;
    if (remediation !== check.remediation) mutated = true;
    return summary !== check.summary || remediation !== check.remediation
      ? { ...check, summary, remediation }
      : check;
  });

  const hydratedTopFixes = scan.topFixes.map((fix) => {
    const next = hydrateFix(fix);
    if (next !== fix) mutated = true;
    return next;
  });

  if (!mutated) return scan;
  return {
    ...scan,
    checks: hydratedChecks,
    topFixes: hydratedTopFixes,
  };
}
