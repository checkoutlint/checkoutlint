import { LEGAL_COPY } from "@checkoutlint/shared";
import type {
  CheckResult,
  DisplayGrade,
  LetterGrade,
  ReadinessTier,
  TrackScore,
} from "@checkoutlint/shared";

/**
 * Dual-Track Deterministic Rubric v2026.4 Scoring Engine
 * (Protocol Spec 02 §3 + Systems Spec 04 Edge WAF Neutrality Invariant).
 */

export function scoreToLetterGrade(score: number): LetterGrade {
  if (score >= 95) return "A+";
  if (score >= 90) return "A";
  if (score >= 85) return "A-";
  if (score >= 80) return "B+";
  if (score >= 75) return "B";
  if (score >= 70) return "B-";
  if (score >= 65) return "C+";
  if (score >= 60) return "C";
  if (score >= 55) return "C-";
  if (score >= 50) return "D+";
  if (score >= 40) return "D";
  return "F";
}

function summarizeTrack(
  id: TrackScore["id"],
  label: string,
  checks: CheckResult[],
  wafActive: boolean
): TrackScore {
  const trackChecks = checks.filter((c) => c.track === id);
  const passedCount = trackChecks.filter((c) => c.status === "pass").length;
  const warnCount = trackChecks.filter((c) => c.status === "warn").length;
  const failedCount = trackChecks.filter((c) => c.status === "fail").length;

  if (wafActive) {
    return {
      id,
      label,
      score: null,
      maxScore: 100,
      grade: "N/A",
      passedCount,
      warnCount,
      failedCount,
    };
  }

  const rawSum = trackChecks.reduce((sum, c) => sum + c.score, 0);
  const clamped = Math.max(0, Math.min(100, Math.round(rawSum)));

  return {
    id,
    label,
    score: clamped,
    maxScore: 100,
    grade: scoreToLetterGrade(clamped),
    passedCount,
    warnCount,
    failedCount,
  };
}

export interface ComputedScores {
  combined: number | null;
  combinedGrade: DisplayGrade;
  readinessTier: ReadinessTier;
  readinessLabel: string;
  trackA: TrackScore;
  trackB: TrackScore;
  weights: { trackA: 0.65; trackB: 0.35 };
  guardrailTriggered: string | null;
}

export function computeRubric2026Scores(params: {
  checks: CheckResult[];
  wafActive: boolean;
  httpsValid: boolean;
  securityAlerts: string[];
}): ComputedScores {
  const { checks, wafActive, httpsValid, securityAlerts } = params;

  const trackA = summarizeTrack(
    "track_a_checkout_hygiene",
    "Live Checkout & Wallet Hygiene",
    checks,
    wafActive
  );
  const trackB = summarizeTrack(
    "track_b_agentic_readiness",
    "Agentic Commerce & AI Readiness",
    checks,
    wafActive
  );

  // Legal Spec 01 §2.2 + Systems Spec 04 Invariant #1: Edge WAF Neutrality ("N/A", NEVER "F")
  if (wafActive || trackA.score === null || trackB.score === null) {
    return {
      combined: null,
      combinedGrade: "N/A",
      readinessTier: "waf_unverified",
      readinessLabel: LEGAL_COPY.wafNeutralityLabel,
      trackA,
      trackB,
      weights: { trackA: 0.65, trackB: 0.35 },
      guardrailTriggered: "EDGE_WAF_NEUTRALITY",
    };
  }

  const combined = Math.round(trackA.score * 0.65 + trackB.score * 0.35);
  const combinedGrade = scoreToLetterGrade(combined);

  let guardrailTriggered: string | null = null;
  let readinessTier: ReadinessTier;
  let readinessLabel: string;

  if (securityAlerts.length > 0) {
    guardrailTriggered = `SECURITY_ALERT:${securityAlerts[0]}`;
    readinessTier = "checkout_at_risk";
    readinessLabel = "Action Required — Manifest Credential Exposure";
  } else if (!httpsValid) {
    guardrailTriggered = "HTTPS_TRANSPORT_FAILED";
    readinessTier = "checkout_at_risk";
    readinessLabel = "Action Required — HTTPS Transport";
  } else if (trackA.score < 50) {
    guardrailTriggered = "TRACK_A_BELOW_50";
    readinessTier = "checkout_at_risk";
    readinessLabel = "Action Required — Checkout Hygiene";
  } else if (trackA.score >= 85 && trackB.score >= 85) {
    readinessTier = "agentic_pioneer";
    readinessLabel = "Agentic Commerce Pioneer";
  } else if (trackA.score >= 75 && trackB.score >= 65) {
    readinessTier = "agentic_ready";
    readinessLabel = "Agentic Checkout Ready";
  } else if (trackA.score >= 70 && trackB.score >= 45) {
    readinessTier = "ai_discoverable";
    readinessLabel = "AI-Discoverable Commerce";
  } else if (trackA.score >= 70) {
    readinessTier = "checkout_ready";
    readinessLabel = "Checkout Ready · Agentic Opportunity";
  } else {
    readinessTier = "needs_attention";
    readinessLabel = "Checkout Hygiene Needs Attention";
  }

  return {
    combined,
    combinedGrade,
    readinessTier,
    readinessLabel,
    trackA,
    trackB,
    weights: { trackA: 0.65, trackB: 0.35 },
    guardrailTriggered,
  };
}
