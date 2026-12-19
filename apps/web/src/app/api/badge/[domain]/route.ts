import { normalizeTarget } from "@checkoutlint/scanner-core";
import {
  extractBadgeParamsFromScan,
  renderBadgeSvg,
  type BadgeTheme,
  type BadgeTrack,
} from "@/lib/badge-svg";
import { proxyToScanner } from "@/lib/cf-bridge";
import {
  CURATED_LEADERBOARD_ENTRIES,
  getCachedScan,
  isOptedOutLocal,
} from "@/lib/curated-store";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  context: { params: Promise<{ domain: string }> }
): Promise<Response> {
  const { domain: rawParam } = await context.params;
  const decoded = decodeURIComponent(rawParam);
  const cleanSlug = decoded.endsWith(".svg") ? decoded.slice(0, -4) : decoded;

  const url = new URL(request.url);
  const trackParam = url.searchParams.get("track");
  const themeParam = url.searchParams.get("theme");
  const track: BadgeTrack =
    trackParam === "checkout" || trackParam === "agentic" ? trackParam : "combined";
  const theme: BadgeTheme = themeParam === "light" ? "light" : "dark";

  const svcBadge = await proxyToScanner(
    `/api/v1/badge/${encodeURIComponent(cleanSlug)}.svg?track=${track}&theme=${theme}`
  );
  if (svcBadge) {
    if (svcBadge.status === 410) return svcBadge;
    const text = await svcBadge.text();
    if (!text.includes("Not Scanned")) {
      return new Response(text, {
        status: svcBadge.status,
        headers: svcBadge.headers,
      });
    }
  }

  let grade: Parameters<typeof renderBadgeSvg>[0]["grade"] = "UNSCANNED";
  let score: number | null = null;
  let wafActive = false;

  try {
    const target = normalizeTarget(cleanSlug);
    if (isOptedOutLocal(target.canonicalHost, target.etldPlusOne)) {
      return new Response(null, {
        status: 410,
        headers: { "X-Robots-Tag": "noindex, nofollow" },
      });
    }

    const cached = getCachedScan(target.canonicalHost);
    if (cached) {
      const extracted = extractBadgeParamsFromScan(cached, track);
      grade = extracted.grade;
      score = extracted.score;
      wafActive = extracted.wafActive;
    } else {
      const curated = CURATED_LEADERBOARD_ENTRIES.find(
        (e) => e.domain === target.canonicalHost
      );
      if (curated) {
        wafActive = curated.wafActive;
        if (track === "checkout") {
          grade = curated.trackAGrade;
          score = curated.trackAScore;
        } else if (track === "agentic") {
          grade = curated.trackBGrade;
          score = curated.trackBScore;
        } else {
          grade = curated.combinedGrade;
          score = curated.combinedScore;
        }
      }
    }
  } catch {
    grade = "UNSCANNED";
  }

  const svg = renderBadgeSvg({ grade, score, wafActive, track, theme });
  return new Response(svg, {
    status: 200,
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Cache-Control": "public, max-age=3600, s-maxage=86400",
      "X-Content-Type-Options": "nosniff",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}
