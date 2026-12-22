import type { RateLimitBindingLike } from "./security/rate-limit.js";

/**
 * Extends Wrangler-generated global `Env` (from `worker-configuration.d.ts`)
 * with optional runtime secrets provisioned via `wrangler secret put`
 * and typed unsafe Rate Limiting binding.
 */
export type WorkerEnv = Env & {
  TURNSTILE_SECRET?: string;
  RATE_LIMIT_MASTER_SECRET?: string;
  ALERT_ENCRYPTION_KEY?: string;
  PADDLE_WEBHOOK_SECRET?: string;
  BURST_LIMITER?: RateLimitBindingLike;
};

export interface BatchCrawlJob {
  domain: string;
  mode?: "batch" | "monitor";
  userDomainId?: string;
}
