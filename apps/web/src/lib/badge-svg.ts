import { BRAND, escapeXml } from "@checkoutlint/shared";
import type { DisplayGrade, ScanResult } from "@checkoutlint/shared";

export type BadgeTrack = "combined" | "checkout" | "agentic";
export type BadgeTheme = "dark" | "light";

export interface BadgeRenderOptions {
  label?: string;
  grade: DisplayGrade | "UNSCANNED";
  score: number | null;
  wafActive?: boolean;
  track?: BadgeTrack;
  theme?: BadgeTheme;
}

function getGradeAccentColor(grade: DisplayGrade | "UNSCANNED", wafActive: boolean): string {
  if (wafActive || grade === "N/A") return "#64748B";
  if (grade === "UNSCANNED") return "#475569";
  if (grade.startsWith("A")) return "#10B981";
  if (grade.startsWith("B")) return "#06B6D4";
  if (grade.startsWith("C")) return "#F59E0B";
  return "#F43F5E";
}

function getTrackLabel(track: BadgeTrack): string {
  if (track === "checkout") return `${BRAND.name} · Checkout`;
  if (track === "agentic") return `${BRAND.name} · Agentic`;
  return BRAND.name;
}

export function renderBadgeSvg(options: BadgeRenderOptions): string {
  const track = options.track ?? "combined";
  const theme = options.theme ?? "dark";
  const wafActive = options.wafActive ?? false;

  const leftText = escapeXml(options.label ?? getTrackLabel(track));
  const rightText = escapeXml(
    wafActive || options.grade === "N/A"
      ? "N/A · Edge WAF"
      : options.grade === "UNSCANNED"
        ? "Not Scanned"
        : options.score !== null
          ? `${options.grade} · ${options.score}/100`
          : options.grade
  );

  const leftBg = theme === "light" ? "#F8FAFC" : "#0F172A";
  const leftBorder = theme === "light" ? "#CBD5E1" : "#1E293B";
  const leftFg = theme === "light" ? "#0F172A" : "#F8FAFC";
  const rightBg = getGradeAccentColor(options.grade, wafActive);

  const leftWidth = Math.max(106, Math.min(182, leftText.length * 6.8 + 26));
  const rightWidth = Math.max(92, Math.min(144, rightText.length * 6.6 + 22));
  const totalWidth = Math.round(leftWidth + rightWidth);
  const leftCenter = Math.round((leftWidth + 10) / 2);
  const rightCenter = Math.round(leftWidth + rightWidth / 2);
  const ariaLabel = escapeXml(`${leftText}: ${rightText}`);
  const descText = escapeXml(
    `Live ${BRAND.name} web checkout, Apple Pay, Google UCP, Stripe ACP, and agentic commerce protocol readiness badge (${rightText}).`
  );

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${totalWidth}" height="28" viewBox="0 0 ${totalWidth} 28" role="img" aria-label="${ariaLabel}">`,
    `  <title>${ariaLabel}</title>`,
    `  <desc>${descText}</desc>`,
    `  <defs>`,
    `    <clipPath id="cl-badge-round"><rect width="${totalWidth}" height="28" rx="6" fill="#fff"/></clipPath>`,
    `  </defs>`,
    `  <g clip-path="url(#cl-badge-round)">`,
    `    <rect width="${Math.round(leftWidth)}" height="28" fill="${leftBg}"/>`,
    `    <rect x="${Math.round(leftWidth)}" width="${Math.round(rightWidth)}" height="28" fill="${rightBg}"/>`,
    `    <rect x="0.5" y="0.5" width="${totalWidth - 1}" height="27" rx="5.5" fill="none" stroke="${leftBorder}" stroke-opacity="0.8"/>`,
    `  </g>`,
    `  <g transform="translate(9, 8)" fill="none" stroke="#06B6D4" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">`,
    `    <path d="M2 6.5 L5 9.5 L10 3"/>`,
    `  </g>`,
    `  <g font-family="ui-sans-serif, system-ui, -apple-system, Segoe UI, sans-serif" font-size="11.5" font-weight="600" text-anchor="middle">`,
    `    <text x="${leftCenter}" y="18" fill="${leftFg}">${leftText}</text>`,
    `    <text x="${rightCenter}" y="18" fill="#FFFFFF" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-weight="700">${rightText}</text>`,
    `  </g>`,
    `</svg>`,
  ].join("\n");
}

export function extractBadgeParamsFromScan(
  scan: ScanResult | null,
  track: BadgeTrack
): { grade: DisplayGrade | "UNSCANNED"; score: number | null; wafActive: boolean } {
  if (!scan) return { grade: "UNSCANNED", score: null, wafActive: false };
  if (scan.wafActive) return { grade: "N/A", score: null, wafActive: true };
  if (track === "checkout") {
    return { grade: scan.scores.trackA.grade, score: scan.scores.trackA.score, wafActive: false };
  }
  if (track === "agentic") {
    return { grade: scan.scores.trackB.grade, score: scan.scores.trackB.score, wafActive: false };
  }
  return { grade: scan.scores.combinedGrade, score: scan.scores.combined, wafActive: false };
}
