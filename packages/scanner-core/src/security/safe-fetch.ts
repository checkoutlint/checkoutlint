import { BRAND } from "@checkoutlint/shared";
import type { ProbeTelemetry } from "@checkoutlint/shared";
import { DomainValidationError, normalizeTarget } from "./domain-normalizer.js";
import { CloudflareDohResolver, type DnsResolver } from "./doh-resolver.js";
import { isPublicIpAddress } from "./ip-cidr-firewall.js";
import { detectEdgeWaf } from "../parsers/waf-detector.js";

export const HARD_BYTE_CEILINGS = {
  HTML_MAX_BYTES: 512 * 1024,
  JSON_ROBOTS_MAX_BYTES: 128 * 1024,
  TOTAL_SCAN_MAX_BYTES: 1024 * 1024,
  MAX_PROBES_PER_SCAN: 12,
  PER_PROBE_TIMEOUT_MS: 3500,
  OVERALL_SCAN_DEADLINE_MS: 8500,
} as const;

export class SsrfBlockedError extends Error {
  readonly code: string;
  constructor(code: string, message: string) {
    super(message);
    this.name = "SsrfBlockedError";
    this.code = code;
  }
}

export class OptOutBlockedError extends Error {
  constructor(hostname: string) {
    super(`Domain "${hostname}" is on the permanent Opt-Out Blocklist.`);
    this.name = "OptOutBlockedError";
  }
}

export interface SafeFetchOptions {
  probeId: string;
  url: string;
  method?: "GET" | "HEAD";
  maxRedirects?: number; // 0 for Apple Pay & HTTP->HTTPS; <=3 max
  maxBytes?: number;
  accept?: string;
  timeoutMs?: number;
  readNon2xxBody?: boolean; // Only true for root HTML probe (for WAF interstitial sniffing)
}

export interface SafeFetchResult {
  telemetry: ProbeTelemetry;
  headers: Record<string, string>;
  bodyBytes: Uint8Array;
  bodyText: string;
  redirectLocation: string | null;
}

export type OptOutChecker = (hostname: string, etldPlusOne: string) => Promise<boolean> | boolean;
export type FetchImpl = typeof fetch;

/**
 * Concurrency semaphore & hard <=12 request budget (Legal Spec 01 §3.5 + Systems Spec 04).
 */
export class ProbeBudget {
  private used = 0;
  private active = 0;
  private bytesTotal = 0;
  private readonly queue: Array<() => void> = [];
  private lastRequestAt = 0;

  constructor(
    private readonly maxProbes: number = HARD_BYTE_CEILINGS.MAX_PROBES_PER_SCAN,
    private readonly maxConcurrency: number = 2,
    private readonly minSpacingMs: number = 0
  ) {}

  get probesUsed(): number {
    return this.used;
  }

  get remainingProbes(): number {
    return Math.max(0, this.maxProbes - this.used);
  }

  get totalBytesTransferred(): number {
    return this.bytesTotal;
  }

  addBytes(n: number): void {
    this.bytesTotal += n;
  }

  async run<T>(fn: () => Promise<T>): Promise<T> {
    if (this.used >= this.maxProbes) {
      throw new Error(`PROBE_BUDGET_EXCEEDED: hard cap of ${this.maxProbes} probes reached.`);
    }
    this.used += 1;

    if (this.active >= this.maxConcurrency) {
      await new Promise<void>((resolve) => this.queue.push(resolve));
    }
    this.active += 1;

    try {
      if (this.minSpacingMs > 0) {
        const wait = this.lastRequestAt + this.minSpacingMs - Date.now();
        if (wait > 0) {
          await new Promise((r) => setTimeout(r, wait));
        }
        this.lastRequestAt = Date.now();
      }
      return await fn();
    } finally {
      this.active -= 1;
      const next = this.queue.shift();
      if (next) next();
    }
  }
}

/**
 * Streaming byte-cap reader defeating 5GB tarpits and gzip bombs (Systems Spec 04 §3.2).
 */
export async function readBodyWithCap(
  body: ReadableStream<Uint8Array> | null,
  maxBytes: number,
  signal: AbortSignal
): Promise<{ bytes: Uint8Array; truncated: boolean; bytesRead: number }> {
  if (!body || maxBytes <= 0) {
    await body?.cancel().catch(() => {});
    return { bytes: new Uint8Array(0), truncated: false, bytesRead: 0 };
  }

  const reader = body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  let truncated = false;

  try {
    while (true) {
      if (signal.aborted) {
        await reader.cancel("timeout").catch(() => {});
        throw new Error("PROBE_TIMEOUT_ABORTED");
      }
      const { done, value } = await reader.read();
      if (done) break;
      if (!value || value.byteLength === 0) continue;

      const remaining = maxBytes - total;
      if (value.byteLength >= remaining) {
        chunks.push(value.subarray(0, remaining));
        total += remaining;
        truncated = value.byteLength > remaining;
        await reader.cancel("byte_cap_reached").catch(() => {});
        break;
      }
      chunks.push(value);
      total += value.byteLength;
    }
  } finally {
    reader.releaseLock();
  }

  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return { bytes: out, truncated, bytesRead: total };
}

function headersToRecord(headers: Headers): Record<string, string> {
  const out: Record<string, string> = {};
  headers.forEach((value, key) => {
    out[key.toLowerCase()] = value;
  });
  return out;
}

export interface SafeFetcherContext {
  dnsResolver?: DnsResolver;
  optOutChecker?: OptOutChecker;
  fetchImpl?: FetchImpl;
  userAgent?: string;
  scanSignal?: AbortSignal;
  budget: ProbeBudget;
}

/**
 * Creates a bound safeFetch() enforcing DoH IPv4/IPv6 CIDR SSRF validation,
 * opt-out checks, manual redirect hop re-validation (<=3 hops), timeouts, and streaming byte caps.
 */
export function createSafeFetcher(ctx: SafeFetcherContext) {
  const dns = ctx.dnsResolver ?? new CloudflareDohResolver();
  const fetchFn = ctx.fetchImpl ?? fetch;
  const userAgent = ctx.userAgent ?? BRAND.botUserAgent;
  const validatedHostCache = new Map<string, true>();

  async function assertHostSafe(rawUrl: string, signal: AbortSignal): Promise<URL> {
    let normalized;
    try {
      normalized = normalizeTarget(rawUrl);
    } catch (err) {
      if (err instanceof DomainValidationError) {
        throw new SsrfBlockedError(err.code, err.message);
      }
      throw err;
    }

    if (ctx.optOutChecker) {
      const optedOut = await ctx.optOutChecker(normalized.canonicalHost, normalized.etldPlusOne);
      if (optedOut) {
        throw new OptOutBlockedError(normalized.canonicalHost);
      }
    }

    if (!validatedHostCache.has(normalized.canonicalHost)) {
      const resolved = await dns.resolveAddresses(normalized.canonicalHost, signal);
      const allIps = [...resolved.ipv4, ...resolved.ipv6];
      if (allIps.length === 0) {
        throw new SsrfBlockedError("DNS_NO_RECORDS", `No public A/AAAA DNS records found for "${normalized.canonicalHost}".`);
      }
      for (const ip of allIps) {
        const check = isPublicIpAddress(ip);
        if (!check.allowed) {
          throw new SsrfBlockedError(
            "SSRF_PRIVATE_IP",
            `Blocked non-public resolved IP (${check.reason}) for host "${normalized.canonicalHost}".`
          );
        }
      }
      validatedHostCache.set(normalized.canonicalHost, true);
    }

    return new URL(rawUrl);
  }

  return async function safeFetch(opts: SafeFetchOptions): Promise<SafeFetchResult> {
    const startMs = Date.now();
    const method = opts.method ?? "GET";
    const maxRedirects = Math.min(3, Math.max(0, opts.maxRedirects ?? 0));
    const maxBytes = Math.min(
      opts.maxBytes ?? HARD_BYTE_CEILINGS.JSON_ROBOTS_MAX_BYTES,
      HARD_BYTE_CEILINGS.HTML_MAX_BYTES
    );
    const timeoutMs = opts.timeoutMs ?? HARD_BYTE_CEILINGS.PER_PROBE_TIMEOUT_MS;

    return ctx.budget.run(async () => {
      const perProbeTimeout = AbortSignal.timeout(timeoutMs);
      const signal = ctx.scanSignal
        ? AbortSignal.any([ctx.scanSignal, perProbeTimeout])
        : perProbeTimeout;

      let currentUrl = opts.url;
      let hops = 0;
      const visited = new Set<string>();

      try {
        while (true) {
          if (visited.has(currentUrl)) {
            throw new Error("REDIRECT_LOOP_DETECTED");
          }
          visited.add(currentUrl);

          await assertHostSafe(currentUrl, signal);

          const res = await fetchFn(currentUrl, {
            method,
            redirect: "manual",
            headers: {
              "User-Agent": userAgent,
              Accept: opts.accept ?? "*/*",
            },
            signal,
          });

          const headers = headersToRecord(res.headers);
          const status = res.status;
          const isRedirect = status === 301 || status === 302 || status === 303 || status === 307 || status === 308;
          const location = headers["location"] ?? null;

          if (isRedirect && location && hops < maxRedirects) {
            await res.body?.cancel().catch(() => {});
            const nextUrl = new URL(location, currentUrl).toString();
            currentUrl = nextUrl;
            hops += 1;
            continue;
          }

          let bodyBytes: Uint8Array = new Uint8Array(0);
          let truncated = false;
          let bytesRead = 0;

          const shouldReadBody =
            method !== "HEAD" &&
            maxBytes > 0 &&
            (status === 200 || (opts.readNon2xxBody === true && !isRedirect));

          if (shouldReadBody) {
            const remainingTotal = Math.max(
              0,
              HARD_BYTE_CEILINGS.TOTAL_SCAN_MAX_BYTES - ctx.budget.totalBytesTransferred
            );
            const effectiveCap = Math.min(maxBytes, remainingTotal);
            const readRes = await readBodyWithCap(res.body, effectiveCap, signal);
            bodyBytes = readRes.bytes;
            truncated = readRes.truncated;
            bytesRead = readRes.bytesRead;
            ctx.budget.addBytes(bytesRead);
          } else {
            await res.body?.cancel().catch(() => {});
          }

          const bodyText = bodyBytes.byteLength > 0
            ? new TextDecoder("utf-8", { fatal: false }).decode(bodyBytes)
            : "";

          const wafCheck = detectEdgeWaf(status, headers, bodyText);

          return {
            telemetry: {
              id: opts.probeId,
              url: opts.url,
              method,
              redirectMode: "manual",
              statusCode: status,
              finalUrl: currentUrl,
              redirectHops: hops,
              contentType: headers["content-type"] ?? null,
              bytesRead,
              truncated,
              durationMs: Date.now() - startMs,
              wafMitigated: wafCheck.isWafChallenge,
              error: null,
            },
            headers,
            bodyBytes,
            bodyText,
            redirectLocation: isRedirect ? location : null,
          };
        }
      } catch (err) {
        if (err instanceof SsrfBlockedError || err instanceof OptOutBlockedError) {
          throw err;
        }
        const message = err instanceof Error ? err.message : "NETWORK_ERROR";
        return {
          telemetry: {
            id: opts.probeId,
            url: opts.url,
            method,
            redirectMode: "manual",
            statusCode: null,
            finalUrl: currentUrl,
            redirectHops: hops,
            contentType: null,
            bytesRead: 0,
            truncated: false,
            durationMs: Date.now() - startMs,
            wafMitigated: false,
            error: message,
          },
          headers: {},
          bodyBytes: new Uint8Array(0),
          bodyText: "",
          redirectLocation: null,
        };
      }
    });
  };
}
