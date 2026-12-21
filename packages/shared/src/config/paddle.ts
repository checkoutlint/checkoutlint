/**
 * Paddle Billing (Merchant of Record) Live Catalog & Publishable Client Configuration
 * Public frontend constants ONLY — webhook signing secret (`PADDLE_WEBHOOK_SECRET`)
 * is stored exclusively as an encrypted Cloudflare Worker Secret.
 */

export type PaidMonitorPlanTier = "pro_monitor" | "agency";
export type BillingInterval = "monthly" | "annual";

export const PADDLE_BILLING = {
  environment: "production" as const,
  /** Publishable Paddle Billing Client-Side Token (`CheckoutLint Web`) */
  clientToken: "live_208bd87b302ac6dda40850fd892",
  products: {
    pro_monitor: {
      name: "CheckoutLint Pro Monitor",
      productId: "pro_01mac4gy6tznx7qrn6ebwm11gf",
      monthlyPriceId: "pri_01mac4hp01myxfky1bq9wf5dm3",
      annualPriceId: "pri_01mac4jaje6sahw83pgw2yk0sg",
      monthlyUsd: 29,
      annualUsd: 290,
      domainLimit: 10,
    },
    agency: {
      name: "CheckoutLint Agency",
      productId: "pro_01mac4k02wrbgdrvs6apw4kgdj",
      monthlyPriceId: "pri_01mac4kew7cx9akwew8jsjd29x",
      annualPriceId: "pri_01mac4kxybyg4hdy649vhycpgh",
      monthlyUsd: 99,
      annualUsd: 990,
      domainLimit: 50,
    },
  },
} as const;

export function getPaddlePriceId(
  plan: PaidMonitorPlanTier,
  interval: BillingInterval
): string {
  const prod = PADDLE_BILLING.products[plan];
  return interval === "annual" ? prod.annualPriceId : prod.monthlyPriceId;
}

export function resolvePlanTierFromPriceId(
  priceId: string | null | undefined
): PaidMonitorPlanTier | null {
  if (!priceId) return null;
  const { pro_monitor, agency } = PADDLE_BILLING.products;
  if (priceId === pro_monitor.monthlyPriceId || priceId === pro_monitor.annualPriceId) {
    return "pro_monitor";
  }
  if (priceId === agency.monthlyPriceId || priceId === agency.annualPriceId) {
    return "agency";
  }
  return null;
}
