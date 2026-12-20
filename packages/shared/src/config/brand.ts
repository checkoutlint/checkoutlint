/**
 * SINGLE SOURCE OF TRUTH FOR BRAND & BOT IDENTITY
 * Compliant with Legal Spec 01 §1 (Zero blacklisted trademarks; Nominative Fair Use only)
 * and Systems Spec 04 (Swappable single-file brand configuration).
 */
export const BRAND = {
  name: "CheckoutLint",
  slug: "checkoutlint",
  domain: "checkoutlint.dev",
  origin: "https://checkoutlint.dev",
  tagline: "Public Protocol Readiness Utility for Web Checkouts, Digital Wallets & Agentic Commerce",
  rubricVersion: "2026.4" as const,
  botName: "CheckoutLintBot",
  botVersion: "1.0",
  botUserAgent: "CheckoutLintBot/1.0 (+https://checkoutlint.dev/bot; abuse@checkoutlint.dev)",
  optOutTxtPrefix: "checkoutlint-optout=",
  optOutWellKnownPath: "/.well-known/checkoutlint-optout.txt",
  emails: {
    contact: "contact@checkoutlint.dev",
    abuse: "abuse@checkoutlint.dev",
    legal: "legal@checkoutlint.dev",
    privacy: "privacy@checkoutlint.dev",
    partners: "partners@checkoutlint.dev",
  },
  legalEntity: {
    name: "Sohail Digital LLC",
    jurisdiction: "New Mexico, United States",
    mailingAddress: "1209 Mountain Road Pl NE, Ste N, Albuquerque, NM 87110, United States",
    governingLaw: "State of New Mexico, United States",
    refundWindowDays: 14,
  },
  cliPackage: "checkoutlint",
  githubUrl: "https://github.com/checkoutlint/checkoutlint",
  npmUrl: "https://www.npmjs.com/package/checkoutlint",
} as const;
