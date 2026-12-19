import fs from "node:fs";
import path from "node:path";
import { normalizeTarget, runDomainScan } from "../packages/scanner-core/src/index.js";

/**
 * Curated Tier-1 Storefront Seeder & Polite Batch Crawler (Legal Spec 01 §3.5 + SEO Spec 03).
 * - Strictly excludes sensitive TLDs (.gov, .mil, .int, .local, .internal).
 * - Mode 1 (default): Generates `apps/scanner-worker/migrations/0002_seed_curated.sql` for D1.
 * - Mode 2 (`--live-batch --limit 10`): Runs polite concurrency=1 batch scans and outputs CC-BY-4.0 JSON.
 */

export interface CuratedSeedItem {
  domain: string;
  platform: "shopify" | "woocommerce" | "magento" | "bigcommerce" | "sfcc" | "stripe_custom" | "custom_headless" | "unknown";
  category: string;
  region: "US" | "EU" | "UK" | "APAC" | "GLOBAL";
  tier: 1 | 2 | 3;
}

export const CURATED_SEED_LIST: CuratedSeedItem[] = [
  // Apparel & Footwear (DTC & Global Leaders)
  { domain: "allbirds.com", platform: "shopify", category: "footwear", region: "US", tier: 1 },
  { domain: "gymshark.com", platform: "shopify", category: "apparel", region: "UK", tier: 1 },
  { domain: "bombas.com", platform: "shopify", category: "apparel", region: "US", tier: 1 },
  { domain: "kith.com", platform: "shopify", category: "apparel", region: "US", tier: 1 },
  { domain: "vuoriclothing.com", platform: "shopify", category: "apparel", region: "US", tier: 1 },
  { domain: "chubbiesshorts.com", platform: "shopify", category: "apparel", region: "US", tier: 1 },
  { domain: "fashionnova.com", platform: "shopify", category: "apparel", region: "US", tier: 1 },
  { domain: "aloyoga.com", platform: "shopify", category: "apparel", region: "US", tier: 1 },
  { domain: "huckberry.com", platform: "shopify", category: "apparel", region: "US", tier: 1 },
  { domain: "tecovas.com", platform: "shopify", category: "footwear", region: "US", tier: 1 },
  { domain: "everlane.com", platform: "custom_headless", category: "apparel", region: "US", tier: 1 },
  { domain: "bonobos.com", platform: "custom_headless", category: "apparel", region: "US", tier: 1 },
  { domain: "untuckit.com", platform: "shopify", category: "apparel", region: "US", tier: 1 },
  { domain: "mackweldon.com", platform: "shopify", category: "apparel", region: "US", tier: 1 },
  { domain: "marinelayer.com", platform: "shopify", category: "apparel", region: "US", tier: 1 },
  { domain: "rothys.com", platform: "shopify", category: "footwear", region: "US", tier: 1 },
  { domain: "vessi.com", platform: "shopify", category: "footwear", region: "US", tier: 1 },
  { domain: "thursdayboots.com", platform: "shopify", category: "footwear", region: "US", tier: 1 },
  { domain: "nobullproject.com", platform: "shopify", category: "footwear", region: "US", tier: 1 },
  { domain: "skims.com", platform: "shopify", category: "apparel", region: "US", tier: 1 },
  { domain: "reformation.com", platform: "custom_headless", category: "apparel", region: "US", tier: 1 },
  { domain: "buckmason.com", platform: "shopify", category: "apparel", region: "US", tier: 1 },
  { domain: "taylorstitch.com", platform: "shopify", category: "apparel", region: "US", tier: 1 },
  { domain: "fahertybrand.com", platform: "shopify", category: "apparel", region: "US", tier: 1 },
  { domain: "outdoorvoices.com", platform: "shopify", category: "apparel", region: "US", tier: 1 },
  { domain: "thirdlove.com", platform: "shopify", category: "apparel", region: "US", tier: 1 },
  { domain: "spanx.com", platform: "shopify", category: "apparel", region: "US", tier: 1 },
  { domain: "trueclassictees.com", platform: "shopify", category: "apparel", region: "US", tier: 1 },
  { domain: "cutsclothing.com", platform: "shopify", category: "apparel", region: "US", tier: 1 },
  { domain: "rhone.com", platform: "shopify", category: "apparel", region: "US", tier: 1 },
  { domain: "quince.com", platform: "custom_headless", category: "apparel", region: "US", tier: 1 },
  { domain: "patagonia.com", platform: "sfcc", category: "outdoor", region: "US", tier: 1 },
  { domain: "nike.com", platform: "custom_headless", category: "footwear", region: "GLOBAL", tier: 1 },
  { domain: "adidas.com", platform: "custom_headless", category: "footwear", region: "GLOBAL", tier: 1 },
  { domain: "newbalance.com", platform: "sfcc", category: "footwear", region: "GLOBAL", tier: 1 },
  { domain: "on.com", platform: "custom_headless", category: "footwear", region: "GLOBAL", tier: 1 },
  { domain: "hoka.com", platform: "sfcc", category: "footwear", region: "GLOBAL", tier: 1 },
  { domain: "vans.com", platform: "custom_headless", category: "footwear", region: "US", tier: 1 },
  { domain: "converse.com", platform: "sfcc", category: "footwear", region: "US", tier: 1 },
  { domain: "crocs.com", platform: "sfcc", category: "footwear", region: "US", tier: 1 },

  // Beauty, Skincare & Personal Care
  { domain: "glossier.com", platform: "shopify", category: "beauty-cosmetics", region: "US", tier: 1 },
  { domain: "colourpop.com", platform: "shopify", category: "beauty-cosmetics", region: "US", tier: 1 },
  { domain: "nativecos.com", platform: "shopify", category: "beauty-cosmetics", region: "US", tier: 1 },
  { domain: "kyliecosmetics.com", platform: "shopify", category: "beauty-cosmetics", region: "US", tier: 1 },
  { domain: "rarebeauty.com", platform: "shopify", category: "beauty-cosmetics", region: "US", tier: 1 },
  { domain: "fentybeauty.com", platform: "shopify", category: "beauty-cosmetics", region: "US", tier: 1 },
  { domain: "rhodeskin.com", platform: "shopify", category: "beauty-cosmetics", region: "US", tier: 1 },
  { domain: "summerfridays.com", platform: "shopify", category: "beauty-cosmetics", region: "US", tier: 1 },
  { domain: "kosas.com", platform: "shopify", category: "beauty-cosmetics", region: "US", tier: 1 },
  { domain: "iliabeauty.com", platform: "shopify", category: "beauty-cosmetics", region: "US", tier: 1 },
  { domain: "meritbeauty.com", platform: "shopify", category: "beauty-cosmetics", region: "US", tier: 1 },
  { domain: "drunkelephant.com", platform: "shopify", category: "beauty-cosmetics", region: "US", tier: 1 },
  { domain: "tatcha.com", platform: "sfcc", category: "beauty-cosmetics", region: "US", tier: 1 },
  { domain: "soldejaneiro.com", platform: "shopify", category: "beauty-cosmetics", region: "US", tier: 1 },
  { domain: "jonesroadbeauty.com", platform: "shopify", category: "beauty-cosmetics", region: "US", tier: 1 },
  { domain: "harrys.com", platform: "custom_headless", category: "beauty-cosmetics", region: "US", tier: 1 },
  { domain: "drsquatch.com", platform: "shopify", category: "beauty-cosmetics", region: "US", tier: 1 },
  { domain: "manscaped.com", platform: "shopify", category: "beauty-cosmetics", region: "US", tier: 1 },
  { domain: "sephora.com", platform: "custom_headless", category: "beauty-cosmetics", region: "US", tier: 1 },

  // Home Goods, Kitchen & Sleep
  { domain: "brooklinen.com", platform: "shopify", category: "home-goods", region: "US", tier: 1 },
  { domain: "casper.com", platform: "shopify", category: "home-goods", region: "US", tier: 1 },
  { domain: "ruggable.com", platform: "shopify", category: "home-goods", region: "US", tier: 1 },
  { domain: "hexclad.com", platform: "shopify", category: "home-goods", region: "US", tier: 1 },
  { domain: "carawayhome.com", platform: "shopify", category: "home-goods", region: "US", tier: 1 },
  { domain: "fromourplace.com", platform: "shopify", category: "home-goods", region: "US", tier: 1 },
  { domain: "parachutehome.com", platform: "shopify", category: "home-goods", region: "US", tier: 1 },
  { domain: "bollandbranch.com", platform: "shopify", category: "home-goods", region: "US", tier: 1 },
  { domain: "purple.com", platform: "shopify", category: "home-goods", region: "US", tier: 1 },
  { domain: "tuftandneedle.com", platform: "custom_headless", category: "home-goods", region: "US", tier: 1 },
  { domain: "helixsleep.com", platform: "shopify", category: "home-goods", region: "US", tier: 1 },
  { domain: "eightsleep.com", platform: "shopify", category: "home-goods", region: "US", tier: 1 },
  { domain: "burrow.com", platform: "custom_headless", category: "home-goods", region: "US", tier: 1 },
  { domain: "floydhome.com", platform: "shopify", category: "home-goods", region: "US", tier: 1 },
  { domain: "fellowproducts.com", platform: "shopify", category: "home-goods", region: "US", tier: 1 },
  { domain: "madeincookware.com", platform: "shopify", category: "home-goods", region: "US", tier: 1 },
  { domain: "greatjonesgoods.com", platform: "shopify", category: "home-goods", region: "US", tier: 1 },
  { domain: "hydroflask.com", platform: "magento", category: "home-goods", region: "US", tier: 1 },
  { domain: "stanley1913.com", platform: "shopify", category: "home-goods", region: "US", tier: 1 },
  { domain: "yeti.com", platform: "sfcc", category: "outdoor", region: "US", tier: 1 },

  // Accessories, Eyewear, Jewelry & Travel
  { domain: "ridge.com", platform: "shopify", category: "accessories", region: "US", tier: 1 },
  { domain: "awaytravel.com", platform: "shopify", category: "travel", region: "US", tier: 1 },
  { domain: "mvmt.com", platform: "shopify", category: "accessories", region: "US", tier: 1 },
  { domain: "bellroy.com", platform: "custom_headless", category: "accessories", region: "APAC", tier: 1 },
  { domain: "peakdesign.com", platform: "shopify", category: "travel", region: "US", tier: 1 },
  { domain: "beistravel.com", platform: "shopify", category: "travel", region: "US", tier: 1 },
  { domain: "monos.com", platform: "shopify", category: "travel", region: "US", tier: 1 },
  { domain: "mejuri.com", platform: "custom_headless", category: "accessories", region: "US", tier: 1 },
  { domain: "gorjana.com", platform: "shopify", category: "accessories", region: "US", tier: 1 },
  { domain: "warbyparker.com", platform: "custom_headless", category: "accessories", region: "US", tier: 1 },
  { domain: "goodr.com", platform: "shopify", category: "accessories", region: "US", tier: 1 },
  { domain: "casetify.com", platform: "custom_headless", category: "accessories", region: "GLOBAL", tier: 1 },
  { domain: "dbrand.com", platform: "custom_headless", category: "accessories", region: "GLOBAL", tier: 1 },
  { domain: "nomadgoods.com", platform: "shopify", category: "accessories", region: "US", tier: 1 },

  // Electronics, Fitness & Health
  { domain: "ouraring.com", platform: "custom_headless", category: "electronics", region: "GLOBAL", tier: 1 },
  { domain: "whoop.com", platform: "custom_headless", category: "electronics", region: "US", tier: 1 },
  { domain: "sonos.com", platform: "sfcc", category: "electronics", region: "GLOBAL", tier: 1 },
  { domain: "anker.com", platform: "shopify", category: "electronics", region: "GLOBAL", tier: 1 },
  { domain: "keychron.com", platform: "shopify", category: "electronics", region: "GLOBAL", tier: 1 },
  { domain: "remarkable.com", platform: "custom_headless", category: "electronics", region: "EU", tier: 1 },
  { domain: "therabody.com", platform: "shopify", category: "electronics", region: "US", tier: 1 },
  { domain: "peloton.com", platform: "custom_headless", category: "electronics", region: "US", tier: 1 },
  { domain: "gopro.com", platform: "sfcc", category: "electronics", region: "GLOBAL", tier: 1 },
  { domain: "wyze.com", platform: "shopify", category: "electronics", region: "US", tier: 1 },
  { domain: "drinkag1.com", platform: "custom_headless", category: "health-food", region: "US", tier: 1 },
  { domain: "huel.com", platform: "shopify", category: "health-food", region: "UK", tier: 1 },
  { domain: "liquid-iv.com", platform: "shopify", category: "health-food", region: "US", tier: 1 },
  { domain: "drinklmnt.com", platform: "shopify", category: "health-food", region: "US", tier: 1 },
  { domain: "drinkolipop.com", platform: "shopify", category: "health-food", region: "US", tier: 1 },
  { domain: "magicspoon.com", platform: "shopify", category: "health-food", region: "US", tier: 1 },
  { domain: "deathwishcoffee.com", platform: "shopify", category: "health-food", region: "US", tier: 1 },
  { domain: "chamberlaincoffee.com", platform: "shopify", category: "health-food", region: "US", tier: 1 },
  { domain: "chewy.com", platform: "custom_headless", category: "pets", region: "US", tier: 1 },
  { domain: "barkbox.com", platform: "custom_headless", category: "pets", region: "US", tier: 1 },
  { domain: "wildone.com", platform: "shopify", category: "pets", region: "US", tier: 1 },
  { domain: "thefarmersdog.com", platform: "custom_headless", category: "pets", region: "US", tier: 1 },

  // Major Retail, Outdoor & Commerce Platforms
  { domain: "rei.com", platform: "custom_headless", category: "outdoor", region: "US", tier: 1 },
  { domain: "bestbuy.com", platform: "custom_headless", category: "electronics", region: "US", tier: 1 },
  { domain: "target.com", platform: "custom_headless", category: "general-retail", region: "US", tier: 1 },
  { domain: "shopify.com", platform: "shopify", category: "platform", region: "GLOBAL", tier: 1 },
  { domain: "stripe.com", platform: "stripe_custom", category: "payments", region: "GLOBAL", tier: 1 },
  { domain: "woocommerce.com", platform: "woocommerce", category: "platform", region: "GLOBAL", tier: 1 },
  { domain: "bigcommerce.com", platform: "bigcommerce", category: "platform", region: "GLOBAL", tier: 1 },
  { domain: "squarespace.com", platform: "custom_headless", category: "platform", region: "GLOBAL", tier: 1 },
  { domain: "checkoutlint.dev", platform: "stripe_custom", category: "developer-utility", region: "GLOBAL", tier: 1 },
];

const BLOCKED_TLDS = [".gov", ".mil", ".int", ".local", ".internal"];

function sqlEscape(val: string): string {
  return val.replaceAll("'", "''");
}

function generateSqlMigration(): string {
  const lines: string[] = [
    "-- apps/scanner-worker/migrations/0002_seed_curated.sql",
    "-- Auto-generated by scripts/seed-curated-domains.ts (Strictly curated commercial Tier-1 stores)",
    "",
  ];

  for (const item of CURATED_SEED_LIST) {
    const normalized = normalizeTarget(item.domain);
    if (BLOCKED_TLDS.some((tld) => normalized.canonicalHost.endsWith(tld))) {
      throw new Error(`Refusing to seed sensitive TLD: ${normalized.canonicalHost}`);
    }

    lines.push(
      `INSERT INTO domains (domain, etld_plus_one, curated_tier, platform_tag, category_slug, region_code, opt_out_status, is_sensitive_tld)`
    );
    lines.push(
      `VALUES ('${sqlEscape(normalized.canonicalHost)}', '${sqlEscape(normalized.etldPlusOne)}', ${item.tier}, '${sqlEscape(item.platform)}', '${sqlEscape(item.category)}', '${sqlEscape(item.region)}', 'active', 0)`
    );
    lines.push(
      `ON CONFLICT(domain) DO UPDATE SET curated_tier = excluded.curated_tier, category_slug = excluded.category_slug, region_code = excluded.region_code;`
    );
    lines.push("");
  }

  return lines.join("\n");
}

async function main() {
  const args = process.argv.slice(2);
  const liveBatch = args.includes("--live-batch");
  const limitIdx = args.indexOf("--limit");
  const limit = limitIdx !== -1 && args[limitIdx + 1] ? Number.parseInt(args[limitIdx + 1]!, 10) : 5;

  const migrationPath = path.resolve("apps/scanner-worker/migrations/0002_seed_curated.sql");
  const sql = generateSqlMigration();
  fs.writeFileSync(migrationPath, sql, "utf8");
  console.log(`Generated ${migrationPath} with ${CURATED_SEED_LIST.length} curated Tier-1 domains.`);

  if (liveBatch) {
    const slice = CURATED_SEED_LIST.slice(0, Math.max(1, Math.min(limit, CURATED_SEED_LIST.length)));
    const results = [];
    for (const item of slice) {
      console.log(`[batch] Scanning ${item.domain} (concurrency=1, 500ms polite spacing)...`);
      try {
        const res = await runDomainScan(item.domain, { mode: "batch" });
        results.push({
          domain: res.hostname,
          category: item.category,
          platform: res.signals.detectedPlatform,
          wafActive: res.wafActive,
          combinedGrade: res.scores.combinedGrade,
          combinedScore: res.scores.combined,
          trackA: res.scores.trackA.score,
          trackB: res.scores.trackB.score,
          applePay: res.signals.protocols.applePayDomainVerified,
          ucpVersion: res.signals.protocols.ucpVersion,
          acpVersion: res.signals.protocols.acpVersion,
          llmsTxt: res.signals.protocols.llmsTxtValid,
          scannedAt: res.scannedAt,
        });
      } catch (err) {
        console.warn(`[batch] Skipped ${item.domain}: ${err instanceof Error ? err.message : String(err)}`);
      }
    }

    const outDir = path.resolve("data");
    fs.mkdirSync(outDir, { recursive: true });
    const outPath = path.join(outDir, "state-of-agentic-commerce-sample.json");
    fs.writeFileSync(
      outPath,
      JSON.stringify({ generatedAt: new Date().toISOString(), count: results.length, results }, null, 2),
      "utf8"
    );
    console.log(`Saved polite batch dataset snapshot to ${outPath}`);
  }
}

void main();
