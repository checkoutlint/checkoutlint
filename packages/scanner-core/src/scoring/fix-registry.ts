import type { FixRecommendation } from "@checkoutlint/shared";

/**
 * Top 8 Production Copy-Paste Fix Templates (Protocol Spec 02 §5).
 * Strictly objective, clinical remediation text (zero banned subjective words).
 */
export function buildFixRecommendation(
  fixId:
    | "FIX_CF_WAF_APPLE_PAY"
    | "FIX_NGINX_VERCEL_APPLE_PAY_HEADERS"
    | "FIX_GOOGLE_UCP_MANIFEST"
    | "FIX_STRIPE_OPENAI_ACP_MANIFEST"
    | "FIX_ROBOTS_AI_SEARCH_VS_TRAINING"
    | "FIX_W3C_TDMREP"
    | "FIX_LLMS_TXT"
    | "FIX_COMMERCE_JSON_LD",
  hostname: string,
  pointsRecoverable: number
): FixRecommendation {
  const host = hostname || "yourdomain.com";

  switch (fixId) {
    case "FIX_CF_WAF_APPLE_PAY":
      return {
        fixId,
        title: "Bypass Edge WAF & Redirects for Apple Pay Domain Association",
        impactSummary:
          "Ensures /.well-known/apple-developer-merchantid-domain-association returns HTTP 200 directly with zero redirects or bot challenges.",
        pointsRecoverable,
        estimatedMinutes: 5,
        platforms: ["cloudflare", "shopify", "generic"],
        codeLanguage: "text",
        codeSnippet: `# Cloudflare Dashboard -> Security -> WAF -> Custom Rules -> Action: Skip (Priority #1)
(http.request.uri.path eq "/.well-known/apple-developer-merchantid-domain-association")

# Skip components: All remaining custom rules, Super Bot Fight Mode, Managed Rules, Browser Integrity Check.
# Also verify no Redirect Rule redirects /.well-known/* between apex and www.`,
      };

    case "FIX_NGINX_VERCEL_APPLE_PAY_HEADERS":
      return {
        fixId,
        title: "Configure HSTS, Payment-Safe CSP & Permissions-Policy Headers",
        impactSummary:
          "Serves extensionless Apple Pay association files as plain text and permits Stripe, Apple Pay, and Google Pay origins.",
        pointsRecoverable,
        estimatedMinutes: 10,
        platforms: ["nginx", "vercel", "generic"],
        codeLanguage: "nginx",
        codeSnippet: `location = /.well-known/apple-developer-merchantid-domain-association {
    root /var/www/html;
    default_type text/plain;
    add_header Cache-Control "public, max-age=3600" always;
    try_files $uri =404;
}

add_header Strict-Transport-Security "max-age=31536000; includeSubDomains; preload" always;
add_header Permissions-Policy 'payment=(self "https://js.stripe.com" "https://checkout.stripe.com" "https://pay.google.com")' always;
add_header Content-Security-Policy "default-src 'self'; script-src 'self' https://js.stripe.com https://checkout.stripe.com https://applepay.cdn-apple.com https://pay.google.com; frame-src 'self' https://js.stripe.com https://hooks.stripe.com https://checkout.stripe.com https://pay.google.com; connect-src 'self' https://api.stripe.com https://checkout.stripe.com https://applepay.cdn-apple.com https://pay.google.com; worker-src 'self' blob:;" always;`,
      };

    case "FIX_GOOGLE_UCP_MANIFEST":
      return {
        fixId,
        title: "Publish Google Universal Commerce Protocol Manifest (/.well-known/ucp)",
        impactSummary:
          "Enables AI shopping agents to discover checkout capabilities, payment handlers, and AP2 mandate extensions.",
        pointsRecoverable,
        estimatedMinutes: 20,
        platforms: ["generic", "shopify", "vercel"],
        codeLanguage: "json",
        codeSnippet: JSON.stringify(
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
              payment_handlers: {
                "com.google.pay": [
                  {
                    id: "gpay_primary",
                    version: "2026-08-25",
                    spec: "https://ucp.dev/2026-08-25/specification/payment-handler",
                    instrument_schemas: ["https://ucp.dev/2026-08-25/schemas/instruments/card.json"],
                  },
                ],
              },
            },
          },
          null,
          2
        ),
        docUrl: "https://ucp.dev",
      };

    case "FIX_STRIPE_OPENAI_ACP_MANIFEST":
      return {
        fixId,
        title: "Publish Agentic Commerce Protocol Manifest (/.well-known/acp.json)",
        impactSummary:
          "Declares public ACP REST/MCP checkout endpoints and supported currencies for agentic commerce clients.",
        pointsRecoverable,
        estimatedMinutes: 15,
        platforms: ["generic", "vercel"],
        codeLanguage: "json",
        codeSnippet: JSON.stringify(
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
        ),
        docUrl: "https://agenticcommerce.dev",
      };

    case "FIX_ROBOTS_AI_SEARCH_VS_TRAINING":
      return {
        fixId,
        title: "Configure Commerce-Smart robots.txt (Allow AI Search, Optional Training Opt-Out)",
        impactSummary:
          "Permits live AI shopping/search bots while optionally blocking model training bots and adding Content-Signal + RSL.",
        pointsRecoverable,
        estimatedMinutes: 5,
        platforms: ["generic", "cloudflare", "shopify", "vercel"],
        codeLanguage: "text",
        codeSnippet: `License: https://${host}/license.xml
Content-Signal: search=yes, ai-input=yes, ai-train=no

# Allow Live AI Search & Shopping Crawlers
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
Sitemap: https://${host}/sitemap.xml`,
      };

    case "FIX_W3C_TDMREP":
      return {
        fixId,
        title: "Publish W3C TDM Reservation File (/.well-known/tdmrep.json)",
        impactSummary:
          "Declares machine-readable Text and Data Mining preferences using the W3C JSON array format.",
        pointsRecoverable,
        estimatedMinutes: 5,
        platforms: ["generic", "vercel", "nginx"],
        codeLanguage: "json",
        codeSnippet: JSON.stringify(
          [
            {
              location: "/",
              "tdm-reservation": 1,
              "tdm-policy": `https://${host}/ai-licensing`,
            },
          ],
          null,
          2
        ),
      };

    case "FIX_LLMS_TXT":
      return {
        fixId,
        title: "Add /llms.txt Storefront & Catalog Discovery File",
        impactSummary:
          "Gives AI agents a concise, low-token Markdown directory of your catalog, shipping, and return policies.",
        pointsRecoverable,
        estimatedMinutes: 10,
        platforms: ["generic", "vercel", "shopify"],
        codeLanguage: "text",
        codeSnippet: `# ${host}

> Official storefront catalog, pricing, shipping, and return policy directory for automated agents.

## Core Storefront Pages
- [Catalog](https://${host}/collections/all): Primary product catalog
- [Shipping Policy](https://${host}/policies/shipping): Delivery rates and transit times
- [Return Policy](https://${host}/policies/returns): Return windows and refund terms`,
        docUrl: "https://llmstxt.org",
      };

    case "FIX_COMMERCE_JSON_LD":
      return {
        fixId,
        title: "Add Structured Commerce JSON-LD (Offer, Shipping & Return Policy)",
        impactSummary:
          "Provides structured price, availability, return window, and shipping details for shopping search and AI agents.",
        pointsRecoverable,
        estimatedMinutes: 15,
        platforms: ["generic", "shopify"],
        codeLanguage: "html",
        codeSnippet: `<script type="application/ld+json">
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
</script>`,
      };
  }
}
