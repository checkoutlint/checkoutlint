import { describe, expect, it } from "vitest";
import type { ScanResult } from "@checkoutlint/shared";
import {
  evaluateCiGates,
  formatAgentPrompt,
  formatMarkdownReport,
  parseCliArgs,
} from "../index.js";

function makeStubScan(overrides: Partial<ScanResult> = {}): ScanResult {
  return {
    scanId: "test-1",
    rubricVersion: "2026.4",
    scannedAt: "2026-12-19T00:00:00Z",
    inputUrl: "example.com",
    canonicalUrl: "https://example.com/",
    hostname: "example.com",
    etldPlusOne: "example.com",
    siblingHostname: "www.example.com",
    wafActive: false,
    durationMs: 1400,
    totalBytesTransferred: 45_000,
    scores: {
      combined: 78,
      combinedGrade: "B",
      readinessTier: "agentic_ready",
      readinessLabel: "Agentic Ready",
      trackA: {
        id: "track_a_checkout_hygiene",
        label: "Track A",
        score: 85,
        maxScore: 100,
        grade: "A-",
        passedCount: 5,
        warnCount: 1,
        failedCount: 0,
      },
      trackB: {
        id: "track_b_agentic_readiness",
        label: "Track B",
        score: 65,
        maxScore: 100,
        grade: "C+",
        passedCount: 4,
        warnCount: 1,
        failedCount: 1,
      },
      weights: { trackA: 0.65, trackB: 0.35 },
      guardrailTriggered: null,
    },
    signals: {
      pageType: "storefront",
      detectedPlatform: "shopify",
      detectedWallets: ["apple_pay"],
      cdnOrWaf: "cloudflare",
      reachability: "open",
      protocols: {
        applePayDomainVerified: true,
        applePaySiblingMismatch: false,
        ucpVersion: "2026-08-25",
        ucpAp2Mandate: false,
        acpVersion: null,
        acpTransports: [],
        a2aVersion: null,
        mcpDiscovered: false,
        webMcpHintDetected: false,
        rfc9421Directory: false,
        x402Detected: false,
        llmsTxtValid: true,
        llmsFullTxtPresent: false,
        contentSignal: { raw: null, search: "unset", aiInput: "unset", aiTrain: "unset" },
        tdmRepValid: false,
        tdmReservation: null,
        rslLicenseUrl: null,
        rslXmlValid: false,
      },
      schemaOrg: {
        hasOrganization: true,
        hasProduct: false,
        hasOffer: false,
        hasPriceAndCurrency: false,
        hasAvailability: false,
        hasMerchantReturnPolicy: false,
        hasOfferShippingDetails: false,
      },
      ssrMetrics: {
        rawHtmlBytes: 25_000,
        visibleWordCount: 500,
        textToHtmlRatio: 0.12,
        emptySpaShellDetected: false,
      },
      securityAlerts: [],
    },
    crawlerMatrix: [],
    checks: [],
    topFixes: [],
    probes: [],
    transparencyNotice: {
      passiveOnly: true,
      scannerUserAgent: "CheckoutLintBot/1.0",
      nonVerifiableProtocols: [],
    },
    ...overrides,
  };
}

describe("CheckoutLint CLI", () => {
  it("parses check and prompt flags accurately", () => {
    const parsed = parseCliArgs([
      "check",
      "allbirds.com",
      "--min-score",
      "70",
      "--min-track-a",
      "80",
      "--fail-on-apple-pay",
      "--markdown",
    ]);
    expect(parsed.command).toBe("check");
    expect(parsed.target).toBe("allbirds.com");
    expect(parsed.minScore).toBe(70);
    expect(parsed.minTrackA).toBe(80);
    expect(parsed.failOnApplePay).toBe(true);
    expect(parsed.markdown).toBe(true);

    const promptArgs = parseCliArgs(["prompt", "shopify.com"]);
    expect(promptArgs.command).toBe("prompt");
    expect(promptArgs.target).toBe("shopify.com");
  });

  it("enforces threshold CI gates while keeping Edge WAF N/A neutral by default", () => {
    const scan = makeStubScan();
    const passGate = evaluateCiGates(scan, parseCliArgs(["check", "example.com", "--min-score", "75"]));
    expect(passGate.passed).toBe(true);
    expect(passGate.exitCode).toBe(0);

    const failGate = evaluateCiGates(scan, parseCliArgs(["check", "example.com", "--min-score", "90"]));
    expect(failGate.passed).toBe(false);
    expect(failGate.exitCode).toBe(1);

    const wafScan = makeStubScan({ wafActive: true });
    const neutralWaf = evaluateCiGates(wafScan, parseCliArgs(["check", "example.com", "--min-score", "90"]));
    expect(neutralWaf.passed).toBe(true);

    const strictWaf = evaluateCiGates(
      wafScan,
      parseCliArgs(["check", "example.com", "--min-score", "90", "--strict-waf"])
    );
    expect(strictWaf.passed).toBe(false);
  });

  it("renders clean Markdown PR table and Cursor/Claude prompt", () => {
    const scan = makeStubScan();
    const md = formatMarkdownReport(scan, { passed: true, exitCode: 0, reasons: [] });
    expect(md).toContain("CheckoutLint Protocol Readiness");
    expect(md).toContain("**78/100**");
    expect(md).toContain("Track A — Checkout & Wallets");

    const prompt = formatAgentPrompt(scan);
    expect(prompt).toContain("npx checkoutlint check example.com");
  });
});
