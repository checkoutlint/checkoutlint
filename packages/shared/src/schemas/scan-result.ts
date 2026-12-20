/**
 * Canonical ScanResult & Rubric v2026.4 TypeScript Schema
 * Strictly aligned with Protocol Spec 02 §4 + Systems Spec 04 Edge WAF Neutrality ("N/A").
 */

export type LetterGrade =
  | "A+" | "A" | "A-"
  | "B+" | "B" | "B-"
  | "C+" | "C" | "C-"
  | "D+" | "D" | "F";

export type DisplayGrade = LetterGrade | "N/A";

export type CheckStatus =
  | "pass"
  | "warn"
  | "fail"
  | "info"
  | "not_applicable"
  | "not_passively_verifiable";

export type Severity = "critical" | "high" | "medium" | "low" | "info";

export type TrackId = "track_a_checkout_hygiene" | "track_b_agentic_readiness";

export type PillarId =
  | "pillar_1_live_checkout"
  | "pillar_2_agentic_protocols"
  | "pillar_3_ai_crawlers_licensing";

export type ReadinessTier =
  | "agentic_pioneer"      // Track A >= 85 && Track B >= 85
  | "agentic_ready"        // Track A >= 75 && Track B >= 65
  | "ai_discoverable"      // Track A >= 70 && Track B >= 45
  | "checkout_ready"       // Track A >= 70 && Track B < 45
  | "needs_attention"      // Track A 50..69
  | "checkout_at_risk"     // Track A < 50 or critical security/TLS failure
  | "waf_unverified";      // Edge WAF / challenge intercepted root probe (0 penalty, N/A grade)

export interface ProbeTelemetry {
  id: string;
  url: string;
  method: "GET" | "HEAD";
  redirectMode: "manual";
  statusCode: number | null;
  finalUrl: string | null;
  redirectHops: number;
  contentType: string | null;
  bytesRead: number;
  truncated: boolean;
  durationMs: number;
  wafMitigated: boolean;
  error: string | null;
}

export interface EvidenceRecord {
  label: string;
  value: string;
  url?: string;
  snippet?: string; // Truncated <= 512 chars, strictly sanitized
}

export type FixPlatform = "cloudflare" | "nginx" | "vercel" | "shopify" | "generic";

export interface FixPlatformSnippet {
  language: "json" | "nginx" | "text" | "html" | "xml" | "hcl";
  code: string;
}

export interface FixRecommendation {
  fixId: string;
  track?: TrackId;
  title: string;
  impactSummary: string;
  pointsRecoverable: number;
  estimatedMinutes: number;
  platforms: FixPlatform[];
  codeLanguage: "json" | "nginx" | "text" | "html" | "xml" | "hcl";
  codeSnippet: string;
  platformSnippets?: Partial<Record<FixPlatform, FixPlatformSnippet>>;
  docUrl?: string;
}

export interface CheckResult {
  id: string;
  pillar: PillarId;
  track: TrackId;
  title: string;
  status: CheckStatus;
  severity: Severity;
  score: number;
  maxScore: number;
  summary: string;
  details: string;
  evidence: EvidenceRecord[];
  remediation?: FixRecommendation;
}

export interface TrackScore {
  id: TrackId;
  label: string;
  score: number | null; // null when wafActive === true
  maxScore: 100;
  grade: DisplayGrade;
  passedCount: number;
  warnCount: number;
  failedCount: number;
}

export interface CrawlerPolicyEntry {
  userAgent: string;
  operator: string;
  bucket: "ai_search_shopping" | "ai_live_user" | "ai_training_opt_out";
  scored: boolean;
  rootAllowed: boolean;
  productsAllowed: boolean;
  matchedRule: string | null;
  matchedGroup: string;
}

export interface DetectedSignals {
  pageType: "product" | "storefront";
  detectedPlatform:
    | "shopify"
    | "woocommerce"
    | "magento"
    | "bigcommerce"
    | "stripe_custom"
    | "unknown";
  detectedWallets: Array<"stripe" | "apple_pay" | "google_pay" | "shop_pay" | "paypal">;
  cdnOrWaf: "cloudflare" | "fastly" | "akamai" | "cloudfront" | "vercel" | "unknown";
  reachability: "open" | "waf_challenged" | "rate_limited" | "blocked_or_error";
  protocols: {
    applePayDomainVerified: boolean;
    applePaySiblingMismatch: boolean;
    ucpVersion: string | null;
    ucpAp2Mandate: boolean;
    acpVersion: string | null;
    acpTransports: Array<"rest" | "mcp">;
    a2aVersion: "1.0" | "0.x_legacy" | null;
    mcpDiscovered: boolean;
    webMcpHintDetected: boolean;
    rfc9421Directory: boolean;
    x402Detected: boolean;
    llmsTxtValid: boolean;
    llmsFullTxtPresent: boolean;
    contentSignal: {
      raw: string | null;
      search: "yes" | "no" | "unset";
      aiInput: "yes" | "no" | "unset";
      aiTrain: "yes" | "no" | "unset";
    };
    tdmRepValid: boolean;
    tdmReservation: 0 | 1 | null;
    rslLicenseUrl: string | null;
    rslXmlValid: boolean;
  };
  schemaOrg: {
    hasOrganization: boolean;
    hasProduct: boolean;
    hasOffer: boolean;
    hasPriceAndCurrency: boolean;
    hasAvailability: boolean;
    hasMerchantReturnPolicy: boolean;
    hasOfferShippingDetails: boolean;
  };
  ssrMetrics: {
    rawHtmlBytes: number;
    visibleWordCount: number;
    textToHtmlRatio: number;
    emptySpaShellDetected: boolean;
  };
  securityAlerts: string[];
}

export interface ScanResult {
  scanId: string;
  rubricVersion: "2026.4";
  scannedAt: string; // ISO 8601 UTC
  inputUrl: string;
  canonicalUrl: string;
  hostname: string;
  etldPlusOne: string;
  siblingHostname: string | null;
  wafActive: boolean;
  durationMs: number;
  totalBytesTransferred: number;

  scores: {
    combined: number | null; // null when wafActive === true
    combinedGrade: DisplayGrade;
    readinessTier: ReadinessTier;
    readinessLabel: string;
    trackA: TrackScore;
    trackB: TrackScore;
    weights: { trackA: 0.65; trackB: 0.35 };
    guardrailTriggered: string | null;
  };

  signals: DetectedSignals;
  crawlerMatrix: CrawlerPolicyEntry[];
  checks: CheckResult[];
  topFixes: FixRecommendation[];
  probes: ProbeTelemetry[];

  transparencyNotice: {
    passiveOnly: true;
    scannerUserAgent: string;
    nonVerifiableProtocols: Array<{
      protocol: "visa_tap" | "mastercard_agent_pay" | "webmcp_runtime_js";
      reason: string;
    }>;
  };
}

export interface ScanProgressEvent {
  step: string;
  pillar: PillarId | "preflight" | "scoring";
  message: string;
  completedProbes: number;
  maxProbes: number;
  timestampMs: number;
}
