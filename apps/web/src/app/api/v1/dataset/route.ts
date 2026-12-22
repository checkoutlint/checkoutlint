import { BRAND } from "@checkoutlint/shared";
import { fetchLiveLeaderboardFromScanner, fetchLiveStatsFromScanner } from "@/lib/cf-bridge";
import { CURATED_LEADERBOARD_ENTRIES } from "@/lib/curated-store";

export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const format = (url.searchParams.get("format") ?? "json").toLowerCase();

  const [liveRows, liveStats] = await Promise.all([
    fetchLiveLeaderboardFromScanner(),
    fetchLiveStatsFromScanner(),
  ]);
  const entries = liveRows && liveRows.length >= 5 ? liveRows : CURATED_LEADERBOARD_ENTRIES;
  const evaluated = entries.filter((e) => !e.wafActive);
  const total = evaluated.length || 1;

  // P0.5: Always compute unfiltered curatedTotal / evaluatedCount / wafActiveCount from global D1 stats
  const aggregates = liveStats
    ? {
        curatedTotal: liveStats.curatedTotal,
        evaluatedCount: liveStats.evaluatedCount,
        wafActiveCount: liveStats.wafActiveCount,
        wafActivePct: liveStats.wafActivePct,
        avgCombined: liveStats.avgCombined,
        avgTrackA: liveStats.avgTrackA,
        avgTrackB: liveStats.avgTrackB,
        applePayPct: liveStats.applePayPct,
        aiSearchPct: liveStats.aiSearchPct,
        ucpOrAcpPct: liveStats.ucpOrAcpPct ?? Math.min(100, liveStats.ucpPct + liveStats.acpPct),
        llmsTxtPct: liveStats.llmsTxtPct,
      }
    : {
        curatedTotal: entries.length,
        evaluatedCount: evaluated.length,
        wafActiveCount: entries.filter((e) => e.wafActive).length,
        wafActivePct: Math.round((entries.filter((e) => e.wafActive).length / (entries.length || 1)) * 1000) / 10,
        applePayPct: Math.round((evaluated.filter((e) => e.hasApplePay).length / total) * 100),
        aiSearchPct: Math.round((evaluated.filter((e) => e.allowsAiSearchBots).length / total) * 100),
        ucpOrAcpPct: Math.round((evaluated.filter((e) => e.hasUcp || e.hasAcp).length / total) * 100),
        llmsTxtPct: Math.round((evaluated.filter((e) => e.hasLlmsTxt).length / total) * 100),
      };

  if (format === "csv") {
    const headers = [
      "domain",
      "platform",
      "category",
      "cdn_or_waf",
      "waf_active",
      "combined_grade",
      "combined_score",
      "track_a_grade",
      "track_a_score",
      "track_b_grade",
      "track_b_score",
      "apple_pay_valid",
      "google_ucp_live",
      "stripe_acp_live",
      "a2a_live",
      "llms_txt_valid",
      "ai_search_bots_allowed",
      "last_scanned_at",
    ];
    const rows = entries.map((e) =>
      [
        e.domain,
        e.platform,
        `"${e.category.replaceAll('"', '""')}"`,
        e.cdnOrWaf,
        e.wafActive ? "true" : "false",
        e.combinedGrade,
        e.combinedScore ?? "",
        e.trackAGrade,
        e.trackAScore ?? "",
        e.trackBGrade,
        e.trackBScore ?? "",
        e.hasApplePay ? "true" : "false",
        e.hasUcp ? "true" : "false",
        e.hasAcp ? "true" : "false",
        e.hasA2a ? "true" : "false",
        e.hasLlmsTxt ? "true" : "false",
        e.allowsAiSearchBots ? "true" : "false",
        e.lastScannedAt,
      ].join(",")
    );

    const csv = [headers.join(","), ...rows].join("\n");
    return new Response(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="checkoutlint-state-of-agentic-commerce-v${BRAND.rubricVersion}.csv"`,
        "Cache-Control": "public, max-age=60, s-maxage=120, stale-while-revalidate=300",
        "CDN-Cache-Control": "public, max-age=120",
      },
    });
  }

  return Response.json(
    {
      title: "State of Web Checkout & Agentic Commerce — Open Benchmark Dataset",
      publisher: BRAND.name,
      license: "CC-BY-4.0",
      rubricVersion: BRAND.rubricVersion,
      generatedAt: new Date().toISOString(),
      aggregates,
      domains: entries,
    },
    {
      status: 200,
      headers: {
        "Cache-Control": "public, max-age=60, s-maxage=120, stale-while-revalidate=300",
        "CDN-Cache-Control": "public, max-age=120",
      },
    }
  );
}
