import { BRAND } from "./brand.js";

/**
 * Mandatory legal disclaimers & defamation-safe copy guardrails per Legal Spec 01 §1.4 & §2.2.
 * Plain-text nominative fair use ONLY — never embed third-party logos without written partner licenses.
 */
export const LEGAL_COPY = {
  sitewideFooterDisclaimer:
    `${BRAND.name} is an independent technical diagnostics utility and is not affiliated with, endorsed by, or sponsored by Apple Inc., Google LLC, Stripe, Inc., OpenAI, Visa Inc., Mastercard, Cloudflare, Inc., or Shopify Inc. All product names, protocols, and trademarks referenced (including Apple Pay, Google UCP/AP2, Stripe ACP, Visa TAP, and Mastercard Agent Pay) belong to their respective owners and are used strictly for technical identification.`,

  perReportDisclaimer:
    `Public Protocol Readiness Grade (Rubric v${BRAND.rubricVersion}). Automated passive HTTP/DNS observations reflect publicly reachable endpoints at the exact UTC timestamp shown. Absence of a root-domain verification file does not prove absence of payment or protocol support on dedicated checkout subdomains or authenticated flows. Not legal, security, or PCI-DSS compliance advice.`,

  wafNeutralityLabel: "Unverified — Edge WAF Active",
  wafNeutralitySummary:
    "Public automated requests to this origin encountered an active edge security challenge or rate limit. Per our passive-only scanning policy, remaining probes were halted with zero bypass attempts and no letter grade was assigned.",

  /**
   * Hard-banned subjective words per Legal Spec 01 §2.2.
   * CI script `scripts/lint-defamation-copy.mjs` enforces that these words never appear in UI/report strings.
   */
  bannedSubjectiveWords: [
    "scam",
    "scammer",
    "fraud",
    "broken",
    "unsafe",
    "insecure",
    "vulnerable",
    "negligent",
    "illegal",
    "non-compliant",
    "wall of shame",
    "terrible",
    "awful",
    "trash",
  ] as const,
} as const;
