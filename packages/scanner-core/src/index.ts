import { BRAND, LEGAL_COPY } from "@checkoutlint/shared";
import type {
  FixRecommendation,
  ProbeTelemetry,
  ScanProgressEvent,
  ScanResult,
} from "@checkoutlint/shared";
import { normalizeTarget } from "./security/domain-normalizer.js";
import type { DnsResolver } from "./security/doh-resolver.js";
import {
  createSafeFetcher,
  HARD_BYTE_CEILINGS,
  ProbeBudget,
  type FetchImpl,
  type OptOutChecker,
  type SafeFetchResult,
} from "./security/safe-fetch.js";
import { detectCdnOrWafVendor, detectEdgeWaf } from "./parsers/waf-detector.js";
import { evaluateRobotsForAgent, parseRobotsTxt } from "./parsers/robots-rfc9309.js";
import { inspectHtml } from "./parsers/html-extract.js";
import {
  evaluateApplePayCheck,
  evaluatePaymentHeadersChecks,
  evaluateSchemaCheck,
  evaluateSsrHealthCheck,
  evaluateTransportCheck,
} from "./checks/pillar1-checks.js";
import { evaluatePillar2Checks } from "./checks/pillar2-checks.js";
import { evaluatePillar3Checks } from "./checks/pillar3-checks.js";
import { computeRubric2026Scores } from "./scoring/rubric-2026-4.js";

export * from "./security/domain-normalizer.js";
export * from "./security/ip-cidr-firewall.js";
export * from "./security/doh-resolver.js";
export * from "./security/safe-fetch.js";
export * from "./security/secret-redactor.js";
export * from "./parsers/waf-detector.js";
export * from "./parsers/robots-rfc9309.js";
export * from "./parsers/html-extract.js";
export * from "./parsers/csp-parser.js";
export * from "./scoring/rubric-2026-4.js";
export * from "./scoring/fix-registry.js";

export interface ScanOptions {
  mode?: "on_demand" | "batch";
  dnsResolver?: DnsResolver;
  optOutChecker?: OptOutChecker;
  fetchImpl?: FetchImpl;
  onProgress?: (event: ScanProgressEvent) => void;
}

function generateScanId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `scan_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Primary Entrypoint — Runs a passive, ethical, SSRF-hardened CheckoutLint scan
 * strictly within <= 12 logical HTTP requests and ~30-80 KB wire budget.
 */
export async function runDomainScan(rawInput: string, options: ScanOptions = {}): Promise<ScanResult> {
  const startMs = Date.now();
  const mode = options.mode ?? "on_demand";
  const target = normalizeTarget(rawInput);

  // Batch crawls obey strict concurrency=1 + 500ms spacing per Legal Spec 01 §3.5
  const budget = new ProbeBudget(
    HARD_BYTE_CEILINGS.MAX_PROBES_PER_SCAN,
    mode === "batch" ? 1 : 2,
    mode === "batch" ? 500 : 0
  );

  const overallTimeoutMs = mode === "batch" ? 25_000 : HARD_BYTE_CEILINGS.OVERALL_SCAN_DEADLINE_MS;
  const scanSignal = AbortSignal.timeout(overallTimeoutMs);

  const safeFetch = createSafeFetcher({
    dnsResolver: options.dnsResolver,
    optOutChecker: options.optOutChecker,
    fetchImpl: options.fetchImpl,
    scanSignal,
    budget,
  });

  const emit = (step: string, pillar: ScanProgressEvent["pillar"], message: string): void => {
    options.onProgress?.({
      step,
      pillar,
      message,
      completedProbes: budget.probesUsed,
      maxProbes: HARD_BYTE_CEILINGS.MAX_PROBES_PER_SCAN,
      timestampMs: Date.now() - startMs,
    });
  };

  const probes: ProbeTelemetry[] = [];
  const record = (res: SafeFetchResult): SafeFetchResult => {
    probes.push(res.telemetry);
    return res;
  };

  // --- PHASE 0: Fetch robots.txt first (Ethical crawler check + AI crawler matrix) ---
  emit("robots", "preflight", `Checking /robots.txt on ${target.canonicalHost}`);
  const robotsRes = record(
    await safeFetch({
      probeId: "robots_txt",
      url: `https://${target.canonicalHost}/robots.txt`,
      method: "GET",
      maxRedirects: 2,
      maxBytes: 64 * 1024,
      accept: "text/plain,*/*",
    })
  );

  const parsedRobots = robotsRes.telemetry.statusCode === 200 ? parseRobotsTxt(robotsRes.bodyText) : null;

  // Respect explicit CheckoutLintBot disallow (and wildcard `*` disallow in batch mode) per Legal Spec 01 §3.3
  if (parsedRobots) {
    const botEval = evaluateRobotsForAgent(parsedRobots, BRAND.botName, "/");
    const explicitBotBlock = botEval.matchedGroup.toLowerCase() === BRAND.botName.toLowerCase() && !botEval.allowed;
    const batchWildcardBlock = mode === "batch" && !botEval.allowed;
    if (explicitBotBlock || batchWildcardBlock) {
      throw new Error(`ROBOTS_DISALLOWED: ${target.canonicalHost} disallows ${BRAND.botName} via robots.txt (${botEval.matchedRule}).`);
    }
  }

  // --- PHASE 1: Fetch Canonical HTTPS Root & Check Edge WAF Neutrality ---
  emit("https_root", "pillar_1_live_checkout", `Probing HTTPS storefront on ${target.canonicalHost}`);
  const httpsRes = record(
    await safeFetch({
      probeId: "https_root",
      url: target.httpsUrl,
      method: "GET",
      maxRedirects: 3,
      maxBytes: 320 * 1024,
      accept: "text/html,application/xhtml+xml,*/*",
      readNon2xxBody: true,
    })
  );

  const rootWaf = detectEdgeWaf(httpsRes.telemetry.statusCode, httpsRes.headers, httpsRes.bodyText);
  const cdnOrWaf = detectCdnOrWafVendor(httpsRes.headers);

  // Determine canonical host after redirects (e.g. example.com -> www.example.com)
  let effectiveCanonicalUrl = httpsRes.telemetry.finalUrl ?? target.httpsUrl;
  let effectiveHost = target.canonicalHost;
  try {
    effectiveHost = new URL(effectiveCanonicalUrl).hostname.toLowerCase();
  } catch {
    // Keep target.canonicalHost
  }

  // Legal Spec 01 §2.2 + Systems Spec 04 Invariant #1:
  // If root probe hits Edge WAF challenge / 403 / 429 / 503 -> HALT IMMEDIATELY, emit N/A!
  if (rootWaf.isWafChallenge) {
    emit("waf_halt", "scoring", LEGAL_COPY.wafNeutralityLabel);
    const wafChecks = [
      {
        id: "P3_LIVE_WAF_REACHABILITY",
        pillar: "pillar_3_ai_crawlers_licensing" as const,
        track: "track_b_agentic_readiness" as const,
        title: "Live Programmatic Agent Reachability",
        status: "warn" as const,
        severity: "info" as const,
        score: 0,
        maxScore: 8,
        summary: `${LEGAL_COPY.wafNeutralityLabel} (${rootWaf.signal ?? "edge challenge"}).`,
        details: LEGAL_COPY.wafNeutralitySummary,
        evidence: [
          { label: "HTTP Status", value: String(httpsRes.telemetry.statusCode ?? "error"), url: effectiveCanonicalUrl },
          { label: "Detected Edge", value: rootWaf.vendor },
        ],
      },
    ];

    const scores = computeRubric2026Scores({
      checks: wafChecks,
      wafActive: true,
      httpsValid: false,
      securityAlerts: [],
    });

    return {
      scanId: generateScanId(),
      rubricVersion: BRAND.rubricVersion,
      scannedAt: new Date().toISOString(),
      inputUrl: rawInput,
      canonicalUrl: effectiveCanonicalUrl,
      hostname: target.canonicalHost,
      etldPlusOne: target.etldPlusOne,
      siblingHostname: target.siblingHost,
      wafActive: true,
      durationMs: Date.now() - startMs,
      totalBytesTransferred: budget.totalBytesTransferred,
      scores,
      signals: {
        pageType: "storefront",
        detectedPlatform: "unknown",
        detectedWallets: [],
        cdnOrWaf,
        reachability: rootWaf.isRateLimited ? "rate_limited" : "waf_challenged",
        protocols: {
          applePayDomainVerified: false,
          applePaySiblingMismatch: false,
          ucpVersion: null,
          ucpAp2Mandate: false,
          acpVersion: null,
          acpTransports: [],
          a2aVersion: null,
          mcpDiscovered: false,
          webMcpHintDetected: false,
          rfc9421Directory: false,
          x402Detected: false,
          llmsTxtValid: false,
          llmsFullTxtPresent: false,
          contentSignal: { raw: null, search: "unset", aiInput: "unset", aiTrain: "unset" },
          tdmRepValid: false,
          tdmReservation: null,
          rslLicenseUrl: null,
          rslXmlValid: false,
        },
        schemaOrg: {
          hasOrganization: false,
          hasProduct: false,
          hasOffer: false,
          hasPriceAndCurrency: false,
          hasAvailability: false,
          hasMerchantReturnPolicy: false,
          hasOfferShippingDetails: false,
        },
        ssrMetrics: {
          rawHtmlBytes: httpsRes.telemetry.bytesRead,
          visibleWordCount: 0,
          textToHtmlRatio: 0,
          emptySpaShellDetected: false,
        },
        securityAlerts: [],
      },
      crawlerMatrix: [],
      checks: wafChecks,
      topFixes: [],
      probes,
      transparencyNotice: {
        passiveOnly: true,
        scannerUserAgent: BRAND.botUserAgent,
        nonVerifiableProtocols: [
          { protocol: "visa_tap", reason: "Requires outbound signed Visa-registered agent requests verified at the merchant WAF." },
          { protocol: "mastercard_agent_pay", reason: "Operates via issuer/PSP back-channel tokenized authorization rails." },
          { protocol: "webmcp_runtime_js", reason: "Runtime navigator.modelContext.registerTool() calls require headless JS execution." },
        ],
      },
    };
  }

  // --- PHASE 2: Core Protocol Probes (Strict <= 12 total probes, concurrency semaphore <= 2) ---
  emit("protocols", "pillar_2_agentic_protocols", "Checking Apple Pay, Google UCP, Stripe ACP, A2A, TDMRep & llms.txt");

  const applePrimaryHost = effectiveHost;
  const appleSiblingHost =
    target.siblingHost && target.siblingHost !== applePrimaryHost
      ? target.siblingHost
      : effectiveHost !== target.canonicalHost
        ? target.canonicalHost
        : null;

  const [httpRes, applePrimaryRes, appleSiblingRes, ucpRes, acpRes, a2aRes, tdmRes, llmsRes] = await Promise.all([
    safeFetch({
      probeId: "http_redirect",
      url: target.httpUrl,
      method: "HEAD",
      maxRedirects: 0,
      maxBytes: 0,
    }).then(record),
    safeFetch({
      probeId: "apple_pay_primary",
      url: `https://${applePrimaryHost}/.well-known/apple-developer-merchantid-domain-association`,
      method: "GET",
      maxRedirects: 0, // Strict zero-redirect rule per Apple Pay spec
      maxBytes: 16 * 1024,
    }).then(record),
    appleSiblingHost
      ? safeFetch({
          probeId: "apple_pay_sibling",
          url: `https://${appleSiblingHost}/.well-known/apple-developer-merchantid-domain-association`,
          method: "GET",
          maxRedirects: 0,
          maxBytes: 16 * 1024,
        }).then(record)
      : Promise.resolve(null),
    safeFetch({
      probeId: "google_ucp",
      url: `https://${effectiveHost}/.well-known/ucp`,
      method: "GET",
      maxRedirects: 2,
      maxBytes: 32 * 1024,
      accept: "application/json",
    }).then(record),
    safeFetch({
      probeId: "stripe_acp",
      url: `https://${effectiveHost}/.well-known/acp.json`,
      method: "GET",
      maxRedirects: 2,
      maxBytes: 32 * 1024,
      accept: "application/json",
    }).then(record),
    safeFetch({
      probeId: "a2a_agent_card",
      url: `https://${effectiveHost}/.well-known/agent-card.json`,
      method: "GET",
      maxRedirects: 2,
      maxBytes: 32 * 1024,
      accept: "application/json",
    }).then(record),
    safeFetch({
      probeId: "w3c_tdmrep",
      url: `https://${effectiveHost}/.well-known/tdmrep.json`,
      method: "GET",
      maxRedirects: 2,
      maxBytes: 16 * 1024,
      accept: "application/json",
    }).then(record),
    safeFetch({
      probeId: "llms_txt",
      url: `https://${effectiveHost}/llms.txt`,
      method: "GET",
      maxRedirects: 2,
      maxBytes: 32 * 1024,
      accept: "text/plain,text/markdown,*/*",
    }).then(record),
  ]);

  // --- PHASE 3: Conditional Probes (Only within remaining <= 12 probe budget!) ---
  let rfc9421Res: SafeFetchResult | null = null;
  let llmsFullRes: SafeFetchResult | null = null;
  let rslRes: SafeFetchResult | null = null;
  let mcpCardRes: SafeFetchResult | null = null;

  const conditionalTasks: Array<Promise<void>> = [];

  if (budget.remainingProbes >= 1) {
    conditionalTasks.push(
      safeFetch({
        probeId: "rfc9421_directory",
        url: `https://${effectiveHost}/.well-known/http-message-signatures-directory`,
        method: "GET",
        maxRedirects: 1,
        maxBytes: 16 * 1024,
        accept: "application/http-message-signatures-directory+json,application/json",
      }).then((r) => {
        rfc9421Res = record(r);
      })
    );
  }

  const candidateRsl = parsedRobots?.rslLicenseUrls[0];
  let sameOriginRslUrl: string | null = null;
  if (candidateRsl) {
    try {
      const parsedRsl = new URL(candidateRsl);
      if (parsedRsl.protocol === "https:" && parsedRsl.hostname.toLowerCase() === effectiveHost) {
        sameOriginRslUrl = parsedRsl.toString();
      }
    } catch {
      sameOriginRslUrl = null;
    }
  }

  if (llmsRes.telemetry.statusCode === 200 && budget.remainingProbes >= 1) {
    conditionalTasks.push(
      safeFetch({
        probeId: "llms_full_txt",
        url: `https://${effectiveHost}/llms-full.txt`,
        method: "HEAD",
        maxRedirects: 2,
        maxBytes: 0,
      }).then((r) => {
        llmsFullRes = record(r);
      })
    );
  } else if (sameOriginRslUrl && budget.remainingProbes >= 1) {
    conditionalTasks.push(
      safeFetch({
        probeId: "rsl_license_xml",
        url: sameOriginRslUrl,
        method: "GET",
        maxRedirects: 1,
        maxBytes: 32 * 1024,
        accept: "application/rsl+xml,application/xml,text/xml",
      }).then((r) => {
        rslRes = record(r);
      })
    );
  } else if (budget.remainingProbes >= 1) {
    conditionalTasks.push(
      safeFetch({
        probeId: "mcp_server_card",
        url: `https://${effectiveHost}/.well-known/mcp/server-card.json`,
        method: "GET",
        maxRedirects: 1,
        maxBytes: 16 * 1024,
        accept: "application/json",
      }).then((r) => {
        mcpCardRes = record(r);
      })
    );
  }

  await Promise.all(conditionalTasks);

  // --- PHASE 4: Deterministic Evaluation & Dual-Track Rubric v2026.4 Scoring ---
  emit("scoring", "scoring", "Computing Dual-Track Rubric v2026.4 scores");

  const htmlInfo = inspectHtml(httpsRes.bodyText, httpsRes.headers);

  const appleEval = evaluateApplePayCheck(applePrimaryHost, appleSiblingHost, applePrimaryRes, appleSiblingRes);
  const transportEval = evaluateTransportCheck(effectiveHost, httpRes, httpsRes);
  const [cspCheck, permCheck] = evaluatePaymentHeadersChecks(effectiveHost, httpsRes.headers, htmlInfo.detectedWallets);
  const schemaEval = evaluateSchemaCheck(effectiveHost, htmlInfo);
  const ssrCheck = evaluateSsrHealthCheck(httpsRes, htmlInfo);

  const p2Eval = evaluatePillar2Checks({
    hostname: effectiveHost,
    ucpRes,
    acpRes,
    a2aRes,
    rfc9421Res,
    mcpCardRes,
    httpsRes,
    webMcpHintDetected: htmlInfo.webMcpHintDetected,
  });

  const p3Eval = evaluatePillar3Checks({
    hostname: effectiveHost,
    robotsRes,
    parsedRobots,
    httpsRes,
    llmsRes,
    llmsFullRes,
    tdmRes,
    rslRes,
    tdmMetaReservation: htmlInfo.tdmMetaReservation,
  });

  const checks = [
    appleEval.check,
    transportEval.check,
    cspCheck,
    permCheck,
    schemaEval.check,
    ssrCheck,
    ...p2Eval.checks,
    ...p3Eval.checks,
  ];

  const scores = computeRubric2026Scores({
    checks,
    wafActive: false,
    httpsValid: transportEval.httpsValid,
    securityAlerts: p2Eval.securityAlerts,
  });

  // Deduplicate and rank top fixes by (pointsRecoverable DESC, estimatedMinutes ASC)
  const fixMap = new Map<string, FixRecommendation>();
  for (const c of checks) {
    if (c.remediation && !fixMap.has(c.remediation.fixId)) {
      fixMap.set(c.remediation.fixId, c.remediation);
    }
  }
  const topFixes = [...fixMap.values()].sort(
    (a, b) => b.pointsRecoverable - a.pointsRecoverable || a.estimatedMinutes - b.estimatedMinutes
  );

  return {
    scanId: generateScanId(),
    rubricVersion: BRAND.rubricVersion,
    scannedAt: new Date().toISOString(),
    inputUrl: rawInput,
    canonicalUrl: effectiveCanonicalUrl,
    hostname: target.canonicalHost,
    etldPlusOne: target.etldPlusOne,
    siblingHostname: target.siblingHost,
    wafActive: false,
    durationMs: Date.now() - startMs,
    totalBytesTransferred: budget.totalBytesTransferred,
    scores,
    signals: {
      pageType: schemaEval.pageType,
      detectedPlatform: htmlInfo.detectedPlatform,
      detectedWallets: htmlInfo.detectedWallets,
      cdnOrWaf,
      reachability: p3Eval.reachability,
      protocols: {
        applePayDomainVerified: appleEval.verified,
        applePaySiblingMismatch: appleEval.siblingMismatch,
        ucpVersion: p2Eval.ucpVersion,
        ucpAp2Mandate: p2Eval.ucpAp2Mandate,
        acpVersion: p2Eval.acpVersion,
        acpTransports: p2Eval.acpTransports,
        a2aVersion: p2Eval.a2aVersion,
        mcpDiscovered: p2Eval.mcpDiscovered,
        webMcpHintDetected: htmlInfo.webMcpHintDetected,
        rfc9421Directory: p2Eval.rfc9421Directory,
        x402Detected: p2Eval.x402Detected,
        llmsTxtValid: p3Eval.llmsTxtValid,
        llmsFullTxtPresent: p3Eval.llmsFullTxtPresent,
        contentSignal: p3Eval.contentSignal,
        tdmRepValid: p3Eval.tdmRepValid,
        tdmReservation: p3Eval.tdmReservation,
        rslLicenseUrl: p3Eval.rslLicenseUrl,
        rslXmlValid: p3Eval.rslXmlValid,
      },
      schemaOrg: schemaEval.schemaOrg,
      ssrMetrics: {
        rawHtmlBytes: httpsRes.telemetry.bytesRead,
        visibleWordCount: htmlInfo.visibleWordCount,
        textToHtmlRatio: htmlInfo.textToHtmlRatio,
        emptySpaShellDetected: htmlInfo.emptySpaShellDetected,
      },
      securityAlerts: p2Eval.securityAlerts,
    },
    crawlerMatrix: p3Eval.crawlerMatrix,
    checks,
    topFixes,
    probes,
    transparencyNotice: {
      passiveOnly: true,
      scannerUserAgent: BRAND.botUserAgent,
      nonVerifiableProtocols: [
        { protocol: "visa_tap", reason: "Requires outbound signed Visa-registered agent requests verified at the merchant WAF." },
        { protocol: "mastercard_agent_pay", reason: "Operates via issuer/PSP back-channel tokenized authorization rails." },
        { protocol: "webmcp_runtime_js", reason: "Runtime navigator.modelContext.registerTool() calls require headless JS execution." },
      ],
    },
  };
}
