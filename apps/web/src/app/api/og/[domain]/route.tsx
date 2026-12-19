import { ImageResponse } from "next/og";
import { normalizeTarget } from "@checkoutlint/scanner-core";
import { BRAND } from "@checkoutlint/shared";
import type { DisplayGrade, ScanResult } from "@checkoutlint/shared";
import { proxyToScanner } from "@/lib/cf-bridge";
import {
  CURATED_LEADERBOARD_ENTRIES,
  getCachedScan,
  isOptedOutLocal,
} from "@/lib/curated-store";

export const dynamic = "force-dynamic";

function gradeAccentHex(grade: DisplayGrade, wafActive: boolean): string {
  if (wafActive || grade === "N/A") return "#818CF8"; // Indigo-Slate neutral
  if (grade.startsWith("A")) return "#10B981"; // Emerald
  if (grade.startsWith("B")) return "#06B6D4"; // Cyan
  if (grade.startsWith("C")) return "#F59E0B"; // Amber
  return "#F43F5E"; // Muted Rose
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ domain: string }> }
): Promise<Response> {
  const { domain: rawParam } = await context.params;
  const decoded = decodeURIComponent(rawParam).replace(/\.png$/i, "");

  let hostname = decoded.toLowerCase();
  let etldPlusOne = hostname;
  try {
    const normalized = normalizeTarget(decoded);
    hostname = normalized.canonicalHost;
    etldPlusOne = normalized.etldPlusOne;
  } catch {
    hostname = decoded.slice(0, 60);
  }

  if (isOptedOutLocal(hostname, etldPlusOne)) {
    return new Response("Opted out", {
      status: 410,
      headers: { "X-Robots-Tag": "noindex, nofollow" },
    });
  }

  let cached: ScanResult | null = getCachedScan(hostname);
  if (!cached) {
    const svcRes = await proxyToScanner(`/api/v1/report/${encodeURIComponent(hostname)}`);
    if (svcRes?.status === 410) {
      return new Response("Opted out", {
        status: 410,
        headers: { "X-Robots-Tag": "noindex, nofollow" },
      });
    }
    if (svcRes?.ok) {
      const json = (await svcRes.json().catch(() => ({}))) as { result?: ScanResult };
      if (json.result) cached = json.result;
    }
  }
  const curated = CURATED_LEADERBOARD_ENTRIES.find((e) => e.domain === hostname);

  const wafActive = cached ? cached.wafActive : (curated?.wafActive ?? false);
  const combinedGrade: DisplayGrade = cached
    ? cached.scores.combinedGrade
    : (curated?.combinedGrade ?? "N/A");
  const combinedScore = cached ? cached.scores.combined : (curated?.combinedScore ?? null);
  const trackAGrade: DisplayGrade = cached
    ? cached.scores.trackA.grade
    : (curated?.trackAGrade ?? "N/A");
  const trackAScore = cached ? cached.scores.trackA.score : (curated?.trackAScore ?? null);
  const trackBGrade: DisplayGrade = cached
    ? cached.scores.trackB.grade
    : (curated?.trackBGrade ?? "N/A");
  const trackBScore = cached ? cached.scores.trackB.score : (curated?.trackBScore ?? null);
  const platform = cached
    ? cached.signals.detectedPlatform.replace("_", " ")
    : (curated?.platform.replace("_", " ") ?? "storefront");
  const observedDate = (cached?.scannedAt ?? curated?.lastScannedAt ?? new Date().toISOString()).slice(
    0,
    10
  );

  const protocolPills = [
    {
      name: "Apple Pay",
      ok: cached ? cached.signals.protocols.applePayDomainVerified : Boolean(curated?.hasApplePay),
    },
    {
      name: "Google UCP",
      ok: cached ? Boolean(cached.signals.protocols.ucpVersion) : Boolean(curated?.hasUcp),
    },
    {
      name: "Stripe ACP",
      ok: cached ? Boolean(cached.signals.protocols.acpVersion) : Boolean(curated?.hasAcp),
    },
    {
      name: "AI Search Bots",
      ok: cached
        ? cached.crawlerMatrix
            .filter((c) => c.bucket === "ai_search_shopping")
            .every((c) => c.rootAllowed)
        : Boolean(curated?.allowsAiSearchBots),
    },
    {
      name: "/llms.txt",
      ok: cached ? cached.signals.protocols.llmsTxtValid : Boolean(curated?.hasLlmsTxt),
    },
  ];

  const mainAccent = gradeAccentHex(combinedGrade, wafActive);

  const image = new ImageResponse(
    (
      <div
        style={{
          width: "1200px",
          height: "630px",
          backgroundColor: "#090D16",
          color: "#F8FAFC",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "52px 60px",
          fontFamily: "sans-serif",
          border: "2px solid #1E293B",
        }}
      >
        {/* Top Row: Brand wordmark (zero third-party logos) + UTC Stamp */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
            <div
              style={{
                width: "40px",
                height: "40px",
                borderRadius: "10px",
                backgroundColor: "rgba(6, 182, 212, 0.16)",
                border: "2px solid rgba(6, 182, 212, 0.55)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
                <path
                  d="M5 13l4 4L19 7"
                  stroke="#22D3EE"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <span style={{ fontSize: "26px", fontWeight: 700, letterSpacing: "-0.02em" }}>
                {BRAND.name}
              </span>
              <span style={{ fontSize: "13px", color: "#94A3B8", letterSpacing: "0.06em" }}>
                PUBLIC ENDPOINT TELEMETRY · RUBRIC v{BRAND.rubricVersion}
              </span>
            </div>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "12px",
              padding: "10px 18px",
              borderRadius: "999px",
              backgroundColor: "#0F172A",
              border: "1px solid #1E293B",
              color: "#CBD5E1",
              fontSize: "15px",
            }}
          >
            <span>Observed {observedDate} UTC</span>
          </div>
        </div>

        {/* Middle Row: Domain + Dual-Track Cards */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "24px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
            <span
              style={{
                fontSize: "52px",
                fontWeight: 800,
                letterSpacing: "-0.03em",
                color: "#F8FAFC",
              }}
            >
              {hostname}
            </span>
            <span
              style={{
                padding: "6px 14px",
                borderRadius: "8px",
                backgroundColor: "#0F172A",
                border: "1px solid #334155",
                color: "#94A3B8",
                fontSize: "18px",
                textTransform: "capitalize",
              }}
            >
              {platform}
            </span>
          </div>

          {wafActive ? (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "32px 36px",
                borderRadius: "20px",
                backgroundColor: "rgba(99, 102, 241, 0.12)",
                border: "1px solid rgba(129, 140, 248, 0.45)",
              }}
            >
              <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                <span style={{ fontSize: "16px", color: "#A5B4FC", fontWeight: 700 }}>
                  PASSIVE SCAN HALTED · ZERO BYPASS ATTEMPTS
                </span>
                <span style={{ fontSize: "34px", fontWeight: 800, color: "#F8FAFC" }}>
                  Grade: N/A — Edge WAF Active (Not Evaluated)
                </span>
                <span style={{ fontSize: "18px", color: "#CBD5E1" }}>
                  Edge bot mitigation intercepted automated requests. Never penalized as F.
                </span>
              </div>
              <div
                style={{
                  fontSize: "56px",
                  fontWeight: 800,
                  color: "#A5B4FC",
                  paddingLeft: "28px",
                }}
              >
                N/A
              </div>
            </div>
          ) : (
            <div style={{ display: "flex", gap: "20px" }}>
              {/* Combined Grade */}
              <div
                style={{
                  flex: 1,
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between",
                  padding: "26px 28px",
                  borderRadius: "20px",
                  backgroundColor: "#0F172A",
                  border: `2px solid ${mainAccent}`,
                }}
              >
                <span style={{ fontSize: "14px", color: "#94A3B8", fontWeight: 700 }}>
                  COMBINED READINESS
                </span>
                <div style={{ display: "flex", alignItems: "baseline", gap: "14px", marginTop: "10px" }}>
                  <span style={{ fontSize: "64px", fontWeight: 800, color: mainAccent }}>
                    {combinedGrade}
                  </span>
                  <span style={{ fontSize: "24px", color: "#CBD5E1", fontWeight: 600 }}>
                    {combinedScore !== null ? `${combinedScore}/100` : "Unscanned"}
                  </span>
                </div>
              </div>

              {/* Track A */}
              <div
                style={{
                  flex: 1,
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between",
                  padding: "26px 28px",
                  borderRadius: "20px",
                  backgroundColor: "#0F172A",
                  border: "1px solid #1E293B",
                }}
              >
                <span style={{ fontSize: "14px", color: "#22D3EE", fontWeight: 700 }}>
                  TRACK A · CHECKOUT &amp; WALLETS (65%)
                </span>
                <div style={{ display: "flex", alignItems: "baseline", gap: "12px", marginTop: "10px" }}>
                  <span
                    style={{
                      fontSize: "52px",
                      fontWeight: 800,
                      color: gradeAccentHex(trackAGrade, false),
                    }}
                  >
                    {trackAGrade}
                  </span>
                  <span style={{ fontSize: "22px", color: "#94A3B8" }}>
                    {trackAScore !== null ? `${trackAScore}/100` : "—"}
                  </span>
                </div>
              </div>

              {/* Track B */}
              <div
                style={{
                  flex: 1,
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between",
                  padding: "26px 28px",
                  borderRadius: "20px",
                  backgroundColor: "#0F172A",
                  border: "1px solid #1E293B",
                }}
              >
                <span style={{ fontSize: "14px", color: "#34D399", fontWeight: 700 }}>
                  TRACK B · AGENTIC &amp; AI BOTS (35%)
                </span>
                <div style={{ display: "flex", alignItems: "baseline", gap: "12px", marginTop: "10px" }}>
                  <span
                    style={{
                      fontSize: "52px",
                      fontWeight: 800,
                      color: gradeAccentHex(trackBGrade, false),
                    }}
                  >
                    {trackBGrade}
                  </span>
                  <span style={{ fontSize: "22px", color: "#94A3B8" }}>
                    {trackBScore !== null ? `${trackBScore}/100` : "—"}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Plain-text Protocol Observation Pills */}
          {!wafActive && (
            <div style={{ display: "flex", gap: "12px", flexWrap: "wrap" }}>
              {protocolPills.map((pill) => (
                <div
                  key={pill.name}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "8px",
                    padding: "8px 16px",
                    borderRadius: "10px",
                    backgroundColor: pill.ok ? "rgba(16, 185, 129, 0.14)" : "#0F172A",
                    border: pill.ok
                      ? "1px solid rgba(16, 185, 129, 0.45)"
                      : "1px solid #1E293B",
                    color: pill.ok ? "#6EE7B7" : "#94A3B8",
                    fontSize: "15px",
                    fontWeight: 600,
                  }}
                >
                  <div
                    style={{
                      width: "9px",
                      height: "9px",
                      borderRadius: "999px",
                      backgroundColor: pill.ok ? "#10B981" : "#475569",
                    }}
                  />
                  <span>{pill.name}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Mandatory Bottom Legal Micro-Disclaimer */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            borderTop: "1px solid #1E293B",
            paddingTop: "18px",
            color: "#64748B",
            fontSize: "14px",
          }}
        >
          <span>
            Independent automated passive HTTP observation (Rubric v{BRAND.rubricVersion}) · Not an
            official audit or endorsement
          </span>
          <span style={{ color: "#22D3EE", fontWeight: 700 }}>{BRAND.domain}</span>
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
      headers: {
        "Cache-Control": "public, max-age=3600, s-maxage=86400",
        "X-Robots-Tag": "noindex, nofollow",
      },
    }
  );

  return image;
}
