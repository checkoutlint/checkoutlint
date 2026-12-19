/**
 * Strict SEO Allowlist for Curated Vertical & Platform Leaderboard Pages (`/leaderboard/[slug]`).
 * Keeps programmatic SEO tightly scoped to high-intent commerce platforms and retail verticals
 * with rich live D1 cohorts — zero thin/empty doorway pages.
 */

export interface LeaderboardSegment {
  slug: string;
  kind: "platform" | "category";
  filterValue: string;
  shortLabel: string;
  title: string;
  metaDescription: string;
  intro: string;
  relatedFixSlugs: string[];
}

export const LEADERBOARD_SEGMENTS: LeaderboardSegment[] = [
  // Curated Platform Cohorts
  {
    slug: "shopify",
    kind: "platform",
    filterValue: "shopify",
    shortLabel: "Shopify",
    title: "Shopify Storefront Checkout & Agentic Readiness Index",
    metaDescription:
      "Live passive benchmark of Shopify storefronts graded on Apple Pay .well-known, Google UCP, Stripe ACP, /llms.txt, and AI shopping bot access.",
    intro:
      "Passive checkout and agentic protocol adoption across curated Shopify and Shopify Plus storefronts, highlighting native Google UCP rollout, Apple Pay parity, and /llms.txt gaps.",
    relatedFixSlugs: [
      "apple-pay-cloudflare-403-waf",
      "schema-org-merchant-return-shipping-policy",
      "ai-search-bots-blocked",
    ],
  },
  {
    slug: "woocommerce",
    kind: "platform",
    filterValue: "woocommerce",
    shortLabel: "WooCommerce",
    title: "WooCommerce Checkout & Agentic Protocol Readiness Index",
    metaDescription:
      "Objective passive benchmark of WooCommerce storefronts scored on Apple Pay domain verification, payment headers, Google UCP, Stripe ACP, and AI crawler policies.",
    intro:
      "Passive protocol observations across curated WooCommerce storefronts, tracking self-hosted Apple Pay verification, Permissions-Policy headers, and early UCP/ACP readiness.",
    relatedFixSlugs: [
      "apple-pay-domain-verification-failed",
      "ucp-manifest-setup",
      "cloudflare-content-signal-tdmrep-setup",
    ],
  },
  {
    slug: "bigcommerce",
    kind: "platform",
    filterValue: "bigcommerce",
    shortLabel: "BigCommerce",
    title: "BigCommerce Checkout & Agentic Readiness Index",
    metaDescription:
      "Live passive benchmark of BigCommerce stores evaluated under CheckoutLint Dual-Track Rubric v2026.4 for Apple Pay, Google UCP, Stripe ACP, and AI crawlers.",
    intro:
      "Passive checkout hygiene and agentic protocol adoption across curated BigCommerce storefronts.",
    relatedFixSlugs: [
      "apple-pay-apex-www-redirect-mismatch",
      "ucp-manifest-setup",
      "ai-search-bots-blocked",
    ],
  },
  {
    slug: "magento",
    kind: "platform",
    filterValue: "magento",
    shortLabel: "Magento / Adobe",
    title: "Magento & Adobe Commerce Checkout & Agentic Readiness Index",
    metaDescription:
      "Passive protocol benchmark of Magento and Adobe Commerce storefronts across Apple Pay domain verification, payment headers, UCP, ACP, and AI crawlers.",
    intro:
      "Passive checkout wallet verification and AI commerce protocol discovery metrics across curated Magento and Adobe Commerce storefronts.",
    relatedFixSlugs: [
      "apple-pay-domain-verification-failed",
      "permissions-policy-payment-blocked",
      "a2a-agent-card-v1-setup",
    ],
  },
  {
    slug: "stripe-custom",
    kind: "platform",
    filterValue: "stripe_custom",
    shortLabel: "Stripe / Custom",
    title: "Stripe & Custom Headless Checkout Readiness Index",
    metaDescription:
      "Passive benchmark of Stripe-powered and custom headless storefronts graded on Apple Pay .well-known, payment CSP/Permissions-Policy, UCP, ACP, and /llms.txt.",
    intro:
      "Objective passive telemetry across custom headless and Stripe-integrated storefronts, measuring payment header posture alongside UCP, ACP, A2A, and /llms.txt adoption.",
    relatedFixSlugs: [
      "stripe-csp-frame-blocked",
      "ucp-manifest-setup",
      "a2a-agent-card-v1-setup",
    ],
  },

  // Curated Commercial Retail Verticals
  {
    slug: "apparel",
    kind: "category",
    filterValue: "apparel",
    shortLabel: "Apparel",
    title: "Apparel & Fashion Checkout & Agentic Readiness Index",
    metaDescription:
      "Compare Apple Pay verification, Google UCP, Stripe ACP, /llms.txt, and AI shopping bot readiness across top global apparel and fashion storefronts.",
    intro:
      "Live passive checkout and agentic commerce scores across curated DTC and global apparel storefronts.",
    relatedFixSlugs: [
      "apple-pay-cloudflare-403-waf",
      "schema-org-merchant-return-shipping-policy",
      "ucp-manifest-setup",
    ],
  },
  {
    slug: "footwear",
    kind: "category",
    filterValue: "footwear",
    shortLabel: "Footwear",
    title: "Footwear & Sneaker Storefront Checkout Readiness Index",
    metaDescription:
      "Passive protocol benchmark of leading athletic and lifestyle footwear brands across Apple Pay, Google UCP, Stripe ACP, and AI shopping search bots.",
    intro:
      "Passive checkout and AI discovery benchmarks across curated running, lifestyle, and boot brands.",
    relatedFixSlugs: [
      "apple-pay-apex-www-redirect-mismatch",
      "ucp-manifest-setup",
      "ai-search-bots-blocked",
    ],
  },
  {
    slug: "beauty-cosmetics",
    kind: "category",
    filterValue: "beauty-cosmetics",
    shortLabel: "Beauty & Skincare",
    title: "Beauty & Skincare Checkout & Agentic Protocol Index",
    metaDescription:
      "Live passive benchmark of beauty, cosmetics, and skincare brands evaluated for Apple Pay .well-known, Google UCP, /llms.txt, and AI crawler policies.",
    intro:
      "Live passive checkout wallet and agentic discovery readiness across leading DTC beauty, skincare, and fragrance storefronts.",
    relatedFixSlugs: [
      "apple-pay-domain-verification-failed",
      "schema-org-merchant-return-shipping-policy",
      "cloudflare-content-signal-tdmrep-setup",
    ],
  },
  {
    slug: "home-goods",
    kind: "category",
    filterValue: "home-goods",
    shortLabel: "Home & Kitchen",
    title: "Home Goods, Kitchen & Sleep Checkout Readiness Index",
    metaDescription:
      "Passive benchmark of home goods, cookware, furniture, and mattress storefronts scored on Apple Pay, payment headers, Google UCP, and AI search bots.",
    intro:
      "Objective passive observations across curated home goods, cookware, bedding, and direct-to-consumer sleep storefronts.",
    relatedFixSlugs: [
      "schema-org-merchant-return-shipping-policy",
      "apple-pay-cloudflare-403-waf",
      "ucp-manifest-setup",
    ],
  },
  {
    slug: "electronics",
    kind: "category",
    filterValue: "electronics",
    shortLabel: "Electronics & Tech",
    title: "Electronics & Consumer Hardware Checkout Readiness Index",
    metaDescription:
      "Passive checkout and agentic protocol adoption index for consumer electronics, audio, smart home, and hardware storefronts.",
    intro:
      "Passive checkout wallet verification, payment headers, and AI agent protocol discovery across curated electronics and audio brands.",
    relatedFixSlugs: [
      "permissions-policy-payment-blocked",
      "a2a-agent-card-v1-setup",
      "ucp-manifest-setup",
    ],
  },
  {
    slug: "accessories",
    kind: "category",
    filterValue: "accessories",
    shortLabel: "Accessories & Eyewear",
    title: "Accessories, Eyewear & Jewelry Checkout Readiness Index",
    metaDescription:
      "Live passive benchmark of eyewear, everyday carry, watches, and jewelry storefronts evaluated on Apple Pay, UCP, /llms.txt, and AI crawler policies.",
    intro:
      "Live passive checkout and agentic protocol scores across curated everyday carry, jewelry, watch, and eyewear brands.",
    relatedFixSlugs: [
      "apple-pay-domain-verification-failed",
      "schema-org-merchant-return-shipping-policy",
      "ai-search-bots-blocked",
    ],
  },
  {
    slug: "travel",
    kind: "category",
    filterValue: "travel",
    shortLabel: "Travel & Luggage",
    title: "Travel & Luggage Storefront Checkout Readiness Index",
    metaDescription:
      "Passive benchmark of luggage, carry-on, and travel gear storefronts scored on Apple Pay .well-known, Google UCP, /llms.txt, and AI shopping crawlers.",
    intro:
      "Passive checkout verification and agentic protocol benchmarks across curated luggage and travel gear storefronts.",
    relatedFixSlugs: [
      "apple-pay-apex-www-redirect-mismatch",
      "ucp-manifest-setup",
      "ai-search-bots-blocked",
    ],
  },
  {
    slug: "outdoor",
    kind: "category",
    filterValue: "outdoor",
    shortLabel: "Outdoor & Sports",
    title: "Outdoor, Cycling & Sports Gear Checkout Readiness Index",
    metaDescription:
      "Live passive benchmark of outdoor, cycling, and fitness equipment storefronts evaluated for Apple Pay, Google UCP, Stripe ACP, and AI shopping bots.",
    intro:
      "Objective passive telemetry across curated outdoor gear, cycling, grilling, and sporting equipment storefronts.",
    relatedFixSlugs: [
      "apple-pay-cloudflare-403-waf",
      "permissions-policy-payment-blocked",
      "ucp-manifest-setup",
    ],
  },
  {
    slug: "health-food",
    kind: "category",
    filterValue: "health-food",
    shortLabel: "Health, Food & Coffee",
    title: "Health, Specialty Coffee & Beverage Checkout Readiness Index",
    metaDescription:
      "Passive benchmark of DTC nutrition, specialty coffee, and beverage storefronts graded on Apple Pay, payment security headers, UCP, and AI search crawlers.",
    intro:
      "Passive checkout and AI discovery adoption across high-frequency DTC coffee, beverage, pantry, and nutrition brands.",
    relatedFixSlugs: [
      "apple-pay-domain-verification-failed",
      "schema-org-merchant-return-shipping-policy",
      "cloudflare-content-signal-tdmrep-setup",
    ],
  },
  {
    slug: "pets",
    kind: "category",
    filterValue: "pets",
    shortLabel: "Pets",
    title: "Pet Care & Supplies Storefront Checkout Readiness Index",
    metaDescription:
      "Live passive benchmark of pet food, accessories, and pet tech storefronts evaluated on Apple Pay verification, Google UCP, /llms.txt, and AI bots.",
    intro:
      "Passive checkout and agentic protocol observations across curated pet food, gear, and subscription storefronts.",
    relatedFixSlugs: [
      "apple-pay-domain-verification-failed",
      "ucp-manifest-setup",
      "ai-search-bots-blocked",
    ],
  },
  {
    slug: "kids-baby",
    kind: "category",
    filterValue: "kids-baby",
    shortLabel: "Kids & Baby",
    title: "Kids, Baby & Family Storefront Checkout Readiness Index",
    metaDescription:
      "Passive benchmark of baby gear, children's apparel, and family storefronts graded on Apple Pay, Google UCP, payment headers, and AI crawler readiness.",
    intro:
      "Passive checkout wallet verification and AI shopping protocol scores across curated baby gear, toy, and family storefronts.",
    relatedFixSlugs: [
      "apple-pay-apex-www-redirect-mismatch",
      "schema-org-merchant-return-shipping-policy",
      "ai-search-bots-blocked",
    ],
  },
];

export function getLeaderboardSegmentBySlug(slug: string): LeaderboardSegment | undefined {
  return LEADERBOARD_SEGMENTS.find((s) => s.slug === slug.toLowerCase());
}
