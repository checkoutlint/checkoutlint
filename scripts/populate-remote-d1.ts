import fs from "node:fs";
import path from "node:path";
import { runDomainScan } from "../packages/scanner-core/src/index.js";
import { CURATED_STORE_CATALOG, type ScanResult } from "../packages/shared/src/index.js";

/**
 * Politely audits our Curated Tier-1 storefront cohort (respecting robots.txt + Edge WAF neutrality)
 * and emits chunked SQL upsert batches (`scripts/.tmp-live-d1-chunk-XX.sql`, 50 domains/file)
 * for reliable import into remote Cloudflare D1 (`wrangler d1 execute checkoutlint-db --remote`).
 *
 * Usage:
 *   npx tsx scripts/populate-remote-d1.ts
 *   npx tsx scripts/populate-remote-d1.ts --skip-existing-file scripts/.tmp-existing-domains.txt
 */

function sqlStr(val: string | null | undefined): string {
  if (val === null || val === undefined) return "NULL";
  return `'${val.replaceAll("'", "''")}'`;
}

function sqlNum(val: number | null | undefined): string {
  if (val === null || val === undefined || !Number.isFinite(val)) return "NULL";
  return String(Math.round(val));
}

function buildD1UpsertSql(result: ScanResult, category: string, region: string): string {
  const signalCount =
    result.checks.length +
    result.crawlerMatrix.length +
    result.probes.filter((p) => p.statusCode !== null).length;
  const rootStatus = result.probes.find((p) => p.id === "https_root")?.statusCode ?? null;
  const p = result.signals.protocols;
  const hasApplePay = p.applePayDomainVerified ? 1 : 0;
  const hasUcp = p.ucpVersion ? 1 : 0;
  const hasAcp = p.acpVersion ? 1 : 0;
  const hasAp2 = p.ucpAp2Mandate ? 1 : 0;
  const hasA2a = p.a2aVersion ? 1 : 0;
  const hasMcp = p.mcpDiscovered ? 1 : 0;
  const hasLlmsTxt = p.llmsTxtValid ? 1 : 0;
  const hasContentLicensing = p.contentSignal.raw || p.tdmRepValid || p.rslXmlValid ? 1 : 0;
  const searchAgents = result.crawlerMatrix.filter((c) => c.bucket === "ai_search_shopping");
  const allowsAiSearchBots =
    searchAgents.length > 0 && searchAgents.every((c) => c.rootAllowed) ? 1 : 0;
  const indexEligible = !result.wafActive && signalCount >= 15 ? 1 : 0;

  return [
    `INSERT INTO domains (`,
    `  domain, etld_plus_one, curated_tier, platform_tag, category_slug, region_code,`,
    `  opt_out_status, is_sensitive_tld, index_eligible, latest_scan_id, latest_rubric_version,`,
    `  latest_http_status, latest_track_a_score, latest_track_b_score, latest_combined_score,`,
    `  latest_grade, latest_readiness_tier, latest_waf_active, latest_signal_count,`,
    `  has_apple_pay, has_ucp, has_acp, has_ap2, has_a2a, has_mcp, has_llms_txt,`,
    `  has_content_licensing, allows_ai_search_bots, sitemap_lastmod, last_scanned_at, updated_at`,
    `) VALUES (`,
    `  ${sqlStr(result.hostname)}, ${sqlStr(result.etldPlusOne)}, 1, ${sqlStr(result.signals.detectedPlatform)}, ${sqlStr(category)}, ${sqlStr(region)},`,
    `  'active', 0, ${indexEligible}, ${sqlStr(result.scanId)}, ${sqlStr(result.rubricVersion)},`,
    `  ${sqlNum(rootStatus)}, ${sqlNum(result.scores.trackA.score)}, ${sqlNum(result.scores.trackB.score)}, ${sqlNum(result.scores.combined)},`,
    `  ${sqlStr(result.scores.combinedGrade)}, ${sqlStr(result.scores.readinessTier)}, ${result.wafActive ? 1 : 0}, ${signalCount},`,
    `  ${hasApplePay}, ${hasUcp}, ${hasAcp}, ${hasAp2}, ${hasA2a}, ${hasMcp}, ${hasLlmsTxt},`,
    `  ${hasContentLicensing}, ${allowsAiSearchBots}, ${sqlStr(result.scannedAt)}, ${sqlStr(result.scannedAt)}, ${sqlStr(result.scannedAt)}`,
    `) ON CONFLICT(domain) DO UPDATE SET`,
    `  curated_tier = 1,`,
    `  platform_tag = excluded.platform_tag,`,
    `  category_slug = excluded.category_slug,`,
    `  region_code = excluded.region_code,`,
    `  index_eligible = excluded.index_eligible,`,
    `  latest_scan_id = excluded.latest_scan_id,`,
    `  latest_rubric_version = excluded.latest_rubric_version,`,
    `  latest_http_status = excluded.latest_http_status,`,
    `  latest_track_a_score = excluded.latest_track_a_score,`,
    `  latest_track_b_score = excluded.latest_track_b_score,`,
    `  latest_combined_score = excluded.latest_combined_score,`,
    `  latest_grade = excluded.latest_grade,`,
    `  latest_readiness_tier = excluded.latest_readiness_tier,`,
    `  latest_waf_active = excluded.latest_waf_active,`,
    `  latest_signal_count = excluded.latest_signal_count,`,
    `  has_apple_pay = excluded.has_apple_pay,`,
    `  has_ucp = excluded.has_ucp,`,
    `  has_acp = excluded.has_acp,`,
    `  has_ap2 = excluded.has_ap2,`,
    `  has_a2a = excluded.has_a2a,`,
    `  has_mcp = excluded.has_mcp,`,
    `  has_llms_txt = excluded.has_llms_txt,`,
    `  has_content_licensing = excluded.has_content_licensing,`,
    `  allows_ai_search_bots = excluded.allows_ai_search_bots,`,
    `  sitemap_lastmod = excluded.sitemap_lastmod,`,
    `  last_scanned_at = excluded.last_scanned_at,`,
    `  updated_at = excluded.updated_at;`,
    `INSERT OR REPLACE INTO scans (`,
    `  id, domain, scan_mode, rubric_version, http_status,`,
    `  track_a_score, track_b_score, combined_score, grade, readiness_tier,`,
    `  waf_active, signal_count, duration_ms, total_bytes_transferred,`,
    `  result_json, scanned_at, expires_at`,
    `) VALUES (`,
    `  ${sqlStr(result.scanId)}, ${sqlStr(result.hostname)}, 'batch_crawl', ${sqlStr(result.rubricVersion)}, ${sqlNum(rootStatus)},`,
    `  ${sqlNum(result.scores.trackA.score)}, ${sqlNum(result.scores.trackB.score)}, ${sqlNum(result.scores.combined)}, ${sqlStr(result.scores.combinedGrade)}, ${sqlStr(result.scores.readinessTier)},`,
    `  ${result.wafActive ? 1 : 0}, ${signalCount}, ${sqlNum(result.durationMs)}, ${sqlNum(result.totalBytesTransferred)},`,
    `  ${sqlStr(JSON.stringify(result))}, ${sqlStr(result.scannedAt)}, NULL`,
    `);`,
  ].join("\n");
}

async function main() {
  const args = process.argv.slice(2);
  const skipIdx = args.indexOf("--skip-existing-file");
  const onlyIdx = args.indexOf("--only-domains-file");
  const onlyEvaluated = args.includes("--only-evaluated");

  const skipSet = new Set<string>();
  if (skipIdx !== -1 && args[skipIdx + 1]) {
    const raw = fs.readFileSync(path.resolve(args[skipIdx + 1]!), "utf8");
    for (const line of raw.split(/\r?\n/)) {
      const cleaned = line.trim().toLowerCase();
      if (cleaned) skipSet.add(cleaned);
    }
    console.log(`Loaded ${skipSet.size} already-scanned domains to skip.`);
  }

  const onlySet = new Set<string>();
  if (onlyIdx !== -1 && args[onlyIdx + 1]) {
    const raw = fs.readFileSync(path.resolve(args[onlyIdx + 1]!), "utf8");
    for (const line of raw.split(/\r?\n/)) {
      const cleaned = line.trim().toLowerCase();
      if (cleaned) onlySet.add(cleaned);
    }
    console.log(`Loaded ${onlySet.size} target domains to re-audit.`);
  }

  let queue = CURATED_STORE_CATALOG.filter((item) => {
    const d = item.domain.toLowerCase();
    if (onlySet.size > 0 && !onlySet.has(d)) return false;
    if (skipSet.has(d)) return false;
    return true;
  });

  // Interleave categories (round-robin) so we never burst consecutive stores on the same CDN/platform
  const byCategory = new Map<string, typeof queue>();
  for (const item of queue) {
    const list = byCategory.get(item.category) ?? [];
    list.push(item);
    byCategory.set(item.category, list);
  }
  const interleaved: typeof queue = [];
  let added = true;
  while (added) {
    added = false;
    for (const list of byCategory.values()) {
      const next = list.shift();
      if (next) {
        interleaved.push(next);
        added = true;
      }
    }
  }
  queue = interleaved;

  console.log(
    `Starting polite passive scan of ${queue.length} curated domains (catalog total: ${CURATED_STORE_CATALOG.length}, onlyEvaluated=${onlyEvaluated})...`
  );

  const sqlStatements: string[] = [];
  const healedDomains: string[] = [];
  let scanned = 0;
  let wafCount = 0;
  let skipped = 0;

  // Polite batches of 4 DIFFERENT domains concurrently with 450ms spacing to avoid upstream 429s
  const workerCount = onlyEvaluated ? 4 : 6;

  const worker = async () => {
    while (queue.length > 0) {
      const item = queue.shift();
      if (!item) break;
      try {
        const res = await runDomainScan(item.domain, { mode: "on_demand" });
        scanned += 1;
        if (res.wafActive) {
          wafCount += 1;
          if (!onlyEvaluated) {
            sqlStatements.push(buildD1UpsertSql(res, item.category, item.region));
          }
        } else {
          sqlStatements.push(buildD1UpsertSql(res, item.category, item.region));
          healedDomains.push(res.hostname);
        }
        if (scanned % 20 === 0 || scanned === 1) {
          console.log(
            `[PROGRESS ${scanned}/${scanned + queue.length}] ${item.domain.padEnd(24)} ${res.scores.combinedGrade.padEnd(3)} ${String(res.scores.combined ?? "N/A").padStart(3)} [${res.signals.detectedPlatform}] (healed=${healedDomains.length}, waf=${wafCount})`
          );
        }
        await new Promise((r) => setTimeout(r, 450));
      } catch (err) {
        skipped += 1;
        console.log(
          `[SKIP] ${item.domain.padEnd(24)} ${err instanceof Error ? err.message.slice(0, 80) : String(err)}`
        );
      }
    }
  };

  await Promise.all(Array.from({ length: workerCount }, () => worker()));

  // Clean up previous chunk files before writing fresh ones
  const scriptsDir = path.resolve("scripts");
  for (const name of fs.readdirSync(scriptsDir)) {
    if (name.startsWith(".tmp-live-d1-chunk-") && name.endsWith(".sql")) {
      fs.unlinkSync(path.join(scriptsDir, name));
    }
  }

  const CHUNK_SIZE = 35;
  const writtenFiles: string[] = [];
  for (let i = 0; i < sqlStatements.length; i += CHUNK_SIZE) {
    const chunkNum = String(Math.floor(i / CHUNK_SIZE) + 1).padStart(2, "0");
    const outFile = path.join(scriptsDir, `.tmp-live-d1-chunk-${chunkNum}.sql`);
    fs.writeFileSync(outFile, sqlStatements.slice(i, i + CHUNK_SIZE).join("\n\n"), "utf8");
    writtenFiles.push(outFile);
  }
  fs.writeFileSync(path.join(scriptsDir, ".tmp-healed-domains.txt"), healedDomains.join("\n"), "utf8");

  console.log(
    `\nSummary: ${scanned} scanned (${healedDomains.length} evaluated/healed, ${wafCount} Edge WAF N/A), ${skipped} skipped -> wrote ${writtenFiles.length} SQL chunks.`
  );
}

void main();
