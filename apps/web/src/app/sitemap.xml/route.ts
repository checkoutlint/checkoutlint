import { BRAND, escapeXml } from "@checkoutlint/shared";
import { fetchLiveLeaderboardFromScanner } from "@/lib/cf-bridge";
import { COMPARISON_GUIDES } from "@/lib/comparisons-data";
import { CURATED_LEADERBOARD_ENTRIES, isOptedOutLocal } from "@/lib/curated-store";
import { LEADERBOARD_SEGMENTS } from "@/lib/leaderboard-segments";
import { FIX_GUIDES, PROTOCOL_GUIDES } from "@/lib/protocols-data";

export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  const staticUrls = [
    { path: "/", priority: "1.0", changefreq: "daily" },
    { path: "/leaderboard", priority: "0.9", changefreq: "daily" },
    { path: "/compare", priority: "0.9", changefreq: "weekly" },
    { path: "/reports/state-of-agentic-commerce-2027", priority: "0.9", changefreq: "weekly" },
    { path: "/protocols", priority: "0.9", changefreq: "weekly" },
    { path: "/fixes", priority: "0.9", changefreq: "weekly" },
    { path: "/methodology", priority: "0.8", changefreq: "monthly" },
    { path: "/badges", priority: "0.7", changefreq: "monthly" },
    { path: "/api-docs", priority: "0.8", changefreq: "monthly" },
    { path: "/pricing", priority: "0.8", changefreq: "monthly" },
    { path: "/login", priority: "0.5", changefreq: "monthly" },
    { path: "/support", priority: "0.6", changefreq: "monthly" },
    { path: "/bot", priority: "0.6", changefreq: "monthly" },
    { path: "/opt-out", priority: "0.6", changefreq: "monthly" },
    { path: "/privacy", priority: "0.4", changefreq: "yearly" },
    { path: "/terms", priority: "0.4", changefreq: "yearly" },
  ];

  const protocolUrls = PROTOCOL_GUIDES.map((p) => ({
    path: `/protocols/${p.slug}`,
    priority: "0.8",
    changefreq: "weekly",
  }));

  const fixUrls = FIX_GUIDES.map((f) => ({
    path: `/fixes/${f.slug}`,
    priority: "0.8",
    changefreq: "weekly",
  }));

  // SEO Crawl-Budget Shield: ONLY curated, non-WAF, non-opted-out Tier-1 domains appear in sitemap!
  const liveRows = await fetchLiveLeaderboardFromScanner();
  const sourceEntries = liveRows && liveRows.length >= 5 ? liveRows : CURATED_LEADERBOARD_ENTRIES;
  const curatedReportUrls = sourceEntries.filter(
    (entry) => !entry.wafActive && !isOptedOutLocal(entry.domain)
  ).map((entry) => ({
    path: `/report/${encodeURIComponent(entry.domain)}`,
    priority: "0.7",
    changefreq: "weekly",
    lastmod: entry.lastScannedAt,
  }));

  const segmentUrls = LEADERBOARD_SEGMENTS.map((s) => ({
    path: `/leaderboard/${s.slug}`,
    priority: "0.85",
    changefreq: "daily",
  }));

  const compareUrls = COMPARISON_GUIDES.map((c) => ({
    path: `/compare/${c.slug}`,
    priority: "0.85",
    changefreq: "weekly",
  }));

  const allUrls = [
    ...staticUrls,
    ...segmentUrls,
    ...compareUrls,
    ...protocolUrls,
    ...fixUrls,
    ...curatedReportUrls,
  ];

  const xml = [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">`,
    ...allUrls.map((u) => {
      const loc = escapeXml(`${BRAND.origin}${u.path}`);
      const lastmod =
        "lastmod" in u && typeof u.lastmod === "string"
          ? `<lastmod>${escapeXml(u.lastmod)}</lastmod>`
          : "";
      return `  <url><loc>${loc}</loc>${lastmod}<changefreq>${u.changefreq}</changefreq><priority>${u.priority}</priority></url>`;
    }),
    `</urlset>`,
  ].join("\n");

  return new Response(xml, {
    status: 200,
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
