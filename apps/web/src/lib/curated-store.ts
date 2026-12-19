import type { DisplayGrade, ScanResult } from "@checkoutlint/shared";

/**
 * Curated Tier-1 Registry, Ephemeral 24h Scan Cache, 10-Min Rescan Cooldown,
 * and Self-Service Opt-Out Store for local & edge Next.js execution.
 *
 * SEO Crawl-Budget Shield (Spec 03 §1.2):
 * ONLY domains explicitly admitted to `CURATED_TIER1_DOMAINS` can receive `index, follow`.
 * Arbitrary user-submitted scans (Tier-2) ALWAYS receive `noindex, follow` and NEVER enter sitemaps.
 */

export interface LeaderboardEntry {
  domain: string;
  platform: "shopify" | "woocommerce" | "magento" | "bigcommerce" | "stripe_custom" | "unknown";
  category: string;
  cdnOrWaf: string;
  trackAScore: number | null;
  trackAGrade: DisplayGrade;
  trackBScore: number | null;
  trackBGrade: DisplayGrade;
  combinedScore: number | null;
  combinedGrade: DisplayGrade;
  wafActive: boolean;
  hasApplePay: boolean;
  hasUcp: boolean;
  hasAcp: boolean;
  hasA2a: boolean;
  hasLlmsTxt: boolean;
  allowsAiSearchBots: boolean;
  lastScannedAt: string;
}

export const CURATED_TIER1_DOMAINS = new Set<string>([
  "allbirds.com", "gymshark.com", "bombas.com", "kith.com", "vuoriclothing.com",
  "chubbiesshorts.com", "fashionnova.com", "aloyoga.com", "huckberry.com", "tecovas.com",
  "everlane.com", "bonobos.com", "untuckit.com", "mackweldon.com", "marinelayer.com",
  "rothys.com", "vessi.com", "thursdayboots.com", "nobullproject.com", "skims.com",
  "reformation.com", "buckmason.com", "taylorstitch.com", "fahertybrand.com", "outdoorvoices.com",
  "thirdlove.com", "spanx.com", "trueclassictees.com", "cutsclothing.com", "rhone.com",
  "quince.com", "patagonia.com", "nike.com", "adidas.com", "newbalance.com",
  "on.com", "hoka.com", "vans.com", "converse.com", "crocs.com",
  "glossier.com", "colourpop.com", "nativecos.com", "kyliecosmetics.com", "rarebeauty.com",
  "fentybeauty.com", "rhodeskin.com", "summerfridays.com", "kosas.com", "iliabeauty.com",
  "meritbeauty.com", "drunkelephant.com", "tatcha.com", "soldejaneiro.com", "jonesroadbeauty.com",
  "harrys.com", "drsquatch.com", "manscaped.com", "sephora.com",
  "brooklinen.com", "casper.com", "ruggable.com", "hexclad.com", "carawayhome.com",
  "fromourplace.com", "parachutehome.com", "bollandbranch.com", "purple.com", "tuftandneedle.com",
  "helixsleep.com", "eightsleep.com", "burrow.com", "floydhome.com", "fellowproducts.com",
  "madeincookware.com", "greatjonesgoods.com", "hydroflask.com", "stanley1913.com", "yeti.com",
  "ridge.com", "awaytravel.com", "mvmt.com", "bellroy.com", "peakdesign.com",
  "beistravel.com", "monos.com", "mejuri.com", "gorjana.com", "warbyparker.com",
  "goodr.com", "casetify.com", "dbrand.com", "nomadgoods.com",
  "ouraring.com", "whoop.com", "sonos.com", "anker.com", "keychron.com",
  "remarkable.com", "therabody.com", "peloton.com", "gopro.com", "wyze.com",
  "drinkag1.com", "huel.com", "liquid-iv.com", "drinklmnt.com", "drinkolipop.com",
  "magicspoon.com", "deathwishcoffee.com", "chamberlaincoffee.com", "chewy.com", "barkbox.com",
  "wildone.com", "thefarmersdog.com", "rei.com", "bestbuy.com", "target.com",
  "shopify.com", "stripe.com", "woocommerce.com", "bigcommerce.com", "squarespace.com",
  "checkoutlint.dev",
]);

/**
 * Curated Tier-1 Benchmark Index Snapshot (seeded with verified live passive observations
 * from Rubric v2026.4 smoke scans + representative curated storefront benchmarks).
 */
export const CURATED_LEADERBOARD_ENTRIES: LeaderboardEntry[] = [
  {
    domain: "checkoutlint.dev",
    platform: "stripe_custom",
    category: "Developer Utility (Reference)",
    cdnOrWaf: "cloudflare",
    trackAScore: 95,
    trackAGrade: "A+",
    trackBScore: 92,
    trackBGrade: "A",
    combinedScore: 94,
    combinedGrade: "A",
    wafActive: false,
    hasApplePay: false,
    hasUcp: true,
    hasAcp: false,
    hasA2a: true,
    hasLlmsTxt: true,
    allowsAiSearchBots: true,
    lastScannedAt: "2026-12-19T00:00:00Z",
  },
  {
    domain: "allbirds.com",
    platform: "shopify",
    category: "Apparel & Footwear",
    cdnOrWaf: "cloudflare",
    trackAScore: 73,
    trackAGrade: "B-",
    trackBScore: 65,
    trackBGrade: "C+",
    combinedScore: 70,
    combinedGrade: "B-",
    wafActive: false,
    hasApplePay: true,
    hasUcp: true,
    hasAcp: false,
    hasA2a: false,
    hasLlmsTxt: true,
    allowsAiSearchBots: true,
    lastScannedAt: "2026-12-18T23:55:00Z",
  },
  {
    domain: "gymshark.com",
    platform: "shopify",
    category: "Apparel & Footwear",
    cdnOrWaf: "cloudflare",
    trackAScore: 85,
    trackAGrade: "A-",
    trackBScore: 54,
    trackBGrade: "C-",
    combinedScore: 74,
    combinedGrade: "B-",
    wafActive: false,
    hasApplePay: true,
    hasUcp: true,
    hasAcp: false,
    hasA2a: false,
    hasLlmsTxt: false,
    allowsAiSearchBots: true,
    lastScannedAt: "2026-12-18T22:40:00Z",
  },
  {
    domain: "brooklinen.com",
    platform: "shopify",
    category: "Home Goods",
    cdnOrWaf: "cloudflare",
    trackAScore: 82,
    trackAGrade: "B+",
    trackBScore: 50,
    trackBGrade: "C-",
    combinedScore: 71,
    combinedGrade: "B-",
    wafActive: false,
    hasApplePay: true,
    hasUcp: true,
    hasAcp: false,
    hasA2a: false,
    hasLlmsTxt: false,
    allowsAiSearchBots: true,
    lastScannedAt: "2026-12-18T22:10:00Z",
  },
  {
    domain: "ridge.com",
    platform: "shopify",
    category: "Accessories",
    cdnOrWaf: "cloudflare",
    trackAScore: 78,
    trackAGrade: "B",
    trackBScore: 48,
    trackBGrade: "D+",
    combinedScore: 68,
    combinedGrade: "C+",
    wafActive: false,
    hasApplePay: true,
    hasUcp: true,
    hasAcp: false,
    hasA2a: false,
    hasLlmsTxt: false,
    allowsAiSearchBots: true,
    lastScannedAt: "2026-12-18T21:45:00Z",
  },
  {
    domain: "shopify.com",
    platform: "shopify",
    category: "Commerce Platform",
    cdnOrWaf: "cloudflare",
    trackAScore: 67,
    trackAGrade: "C+",
    trackBScore: 40,
    trackBGrade: "D",
    combinedScore: 58,
    combinedGrade: "C-",
    wafActive: false,
    hasApplePay: true,
    hasUcp: false,
    hasAcp: false,
    hasA2a: false,
    hasLlmsTxt: true,
    allowsAiSearchBots: true,
    lastScannedAt: "2026-12-18T23:55:00Z",
  },
  {
    domain: "bombas.com",
    platform: "shopify",
    category: "Apparel & Footwear",
    cdnOrWaf: "fastly",
    trackAScore: 74,
    trackAGrade: "B-",
    trackBScore: 26,
    trackBGrade: "F",
    combinedScore: 57,
    combinedGrade: "C-",
    wafActive: false,
    hasApplePay: true,
    hasUcp: false,
    hasAcp: false,
    hasA2a: false,
    hasLlmsTxt: false,
    allowsAiSearchBots: true,
    lastScannedAt: "2026-12-18T21:20:00Z",
  },
  {
    domain: "stripe.com",
    platform: "stripe_custom",
    category: "Payment Infrastructure",
    cdnOrWaf: "fastly",
    trackAScore: 55,
    trackAGrade: "C-",
    trackBScore: 29,
    trackBGrade: "F",
    combinedScore: 46,
    combinedGrade: "D",
    wafActive: false,
    hasApplePay: false,
    hasUcp: false,
    hasAcp: false,
    hasA2a: false,
    hasLlmsTxt: true,
    allowsAiSearchBots: true,
    lastScannedAt: "2026-12-18T23:55:00Z",
  },
  {
    domain: "target.com",
    platform: "unknown",
    category: "General Retail",
    cdnOrWaf: "fastly",
    trackAScore: null,
    trackAGrade: "N/A",
    trackBScore: null,
    trackBGrade: "N/A",
    combinedScore: null,
    combinedGrade: "N/A",
    wafActive: true,
    hasApplePay: false,
    hasUcp: false,
    hasAcp: false,
    hasA2a: false,
    hasLlmsTxt: false,
    allowsAiSearchBots: false,
    lastScannedAt: "2026-12-18T20:05:00Z",
  },
];

// Process-scoped runtime caches (survive across Next.js route invocations in dev/Node)
interface CachedScanEntry {
  result: ScanResult;
  storedAtMs: number;
}

interface PendingOptOut {
  requestId: string;
  domain: string;
  etldPlusOne: string;
  scope: "exact" | "wildcard_subdomains";
  method: "dns_txt" | "well_known_file";
  tokenValue: string;
  expiresAtMs: number;
}

const globalStore = globalThis as typeof globalThis & {
  __checkoutlintScanCache?: Map<string, CachedScanEntry>;
  __checkoutlintRescanLocks?: Map<string, number>;
  __checkoutlintOptedOut?: Set<string>;
  __checkoutlintPendingOptOuts?: Map<string, PendingOptOut>;
};

const scanCache = (globalStore.__checkoutlintScanCache ??= new Map());
const rescanLocks = (globalStore.__checkoutlintRescanLocks ??= new Map());
const optedOutDomains = (globalStore.__checkoutlintOptedOut ??= new Set());
const pendingOptOuts = (globalStore.__checkoutlintPendingOptOuts ??= new Map());

const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const RESCAN_COOLDOWN_MS = 10 * 60 * 1000;
const MAX_CACHE_ENTRIES = 500;

export function isCuratedTier1Domain(hostname: string): boolean {
  return CURATED_TIER1_DOMAINS.has(hostname.toLowerCase());
}

export function isOptedOutLocal(hostname: string, etldPlusOne?: string): boolean {
  const host = hostname.toLowerCase();
  if (optedOutDomains.has(host)) return true;
  if (etldPlusOne && optedOutDomains.has(`*.${etldPlusOne.toLowerCase()}`)) return true;
  return false;
}

export function markOptedOutLocal(
  hostname: string,
  etldPlusOne: string,
  scope: "exact" | "wildcard_subdomains"
): void {
  const host = hostname.toLowerCase();
  optedOutDomains.add(host);
  if (scope === "wildcard_subdomains") {
    optedOutDomains.add(`*.${etldPlusOne.toLowerCase()}`);
  }
  scanCache.delete(host);
}

export function getCachedScan(hostname: string): ScanResult | null {
  const key = hostname.toLowerCase();
  const entry = scanCache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.storedAtMs > CACHE_TTL_MS) {
    scanCache.delete(key);
    return null;
  }
  return entry.result;
}

export function setCachedScan(result: ScanResult): void {
  if (scanCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = scanCache.keys().next().value;
    if (oldestKey) scanCache.delete(oldestKey);
  }
  scanCache.set(result.hostname.toLowerCase(), {
    result,
    storedAtMs: Date.now(),
  });
}

export function checkAndAcquireRescanLock(hostname: string): {
  allowed: boolean;
  retryAfterSeconds?: number;
} {
  const key = hostname.toLowerCase();
  const last = rescanLocks.get(key);
  if (last && Date.now() - last < RESCAN_COOLDOWN_MS) {
    const remainingSec = Math.ceil((RESCAN_COOLDOWN_MS - (Date.now() - last)) / 1000);
    return { allowed: false, retryAfterSeconds: remainingSec };
  }
  rescanLocks.set(key, Date.now());
  return { allowed: true };
}

export function savePendingOptOut(record: PendingOptOut): void {
  pendingOptOuts.set(record.requestId, record);
}

export function getPendingOptOut(requestId: string): PendingOptOut | null {
  const rec = pendingOptOuts.get(requestId);
  if (!rec) return null;
  if (Date.now() > rec.expiresAtMs) {
    pendingOptOuts.delete(requestId);
    return null;
  }
  return rec;
}

export function removePendingOptOut(requestId: string): void {
  pendingOptOuts.delete(requestId);
}

export function getAggregateBenchmarkStats() {
  const evaluated = CURATED_LEADERBOARD_ENTRIES.filter((e) => !e.wafActive);
  const total = evaluated.length || 1;
  const applePayPct = Math.round((evaluated.filter((e) => e.hasApplePay).length / total) * 100);
  const aiSearchPct = Math.round((evaluated.filter((e) => e.allowsAiSearchBots).length / total) * 100);
  const ucpOrAcpPct = Math.round(
    (evaluated.filter((e) => e.hasUcp || e.hasAcp).length / total) * 100
  );
  const llmsTxtPct = Math.round((evaluated.filter((e) => e.hasLlmsTxt).length / total) * 100);
  return {
    curatedTotal: CURATED_LEADERBOARD_ENTRIES.length,
    evaluatedCount: evaluated.length,
    wafActiveCount: CURATED_LEADERBOARD_ENTRIES.filter((e) => e.wafActive).length,
    applePayPct,
    aiSearchPct,
    ucpOrAcpPct,
    llmsTxtPct,
  };
}
