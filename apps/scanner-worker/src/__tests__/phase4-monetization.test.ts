import { describe, expect, it } from "vitest";
import { PADDLE_BILLING, type ScanResult } from "@checkoutlint/shared";
import { getDomainLimitForPlan } from "../handlers/monitor-app.js";
import { buildSlackAlertPayload, detectRegressions } from "../handlers/monitor-cron.js";
import { resolvePlanTierFromPaddleEvent, verifyPaddleSignature } from "../handlers/paddle-webhook.js";
import { decryptAlertDestination, encryptAlertDestination } from "../security/aes-gcm.js";
import {
  buildSessionSetCookieHeader,
  extractSessionCookie,
  hashPassword,
  signSessionToken,
  verifyPassword,
  verifySessionToken,
} from "../security/auth-crypto.js";

function makeBaseScan(overrides: Partial<ScanResult> = {}): ScanResult {
  return {
    scanId: "s-1",
    rubricVersion: "2026.4",
    scannedAt: "2026-12-19T00:00:00Z",
    inputUrl: "shop.example.com",
    canonicalUrl: "https://shop.example.com/",
    hostname: "shop.example.com",
    etldPlusOne: "example.com",
    siblingHostname: null,
    wafActive: false,
    durationMs: 1200,
    totalBytesTransferred: 32_000,
    scores: {
      combined: 85,
      combinedGrade: "A-",
      readinessTier: "agentic_ready",
      readinessLabel: "Agentic Ready",
      trackA: {
        id: "track_a_checkout_hygiene",
        label: "Track A",
        score: 94,
        maxScore: 100,
        grade: "A",
        passedCount: 6,
        warnCount: 0,
        failedCount: 0,
      },
      trackB: {
        id: "track_b_agentic_readiness",
        label: "Track B",
        score: 68,
        maxScore: 100,
        grade: "C+",
        passedCount: 5,
        warnCount: 0,
        failedCount: 0,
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
        rawHtmlBytes: 24_000,
        visibleWordCount: 520,
        textToHtmlRatio: 0.14,
        emptySpaShellDetected: false,
      },
      securityAlerts: [],
    },
    crawlerMatrix: [
      {
        userAgent: "OAI-SearchBot",
        operator: "OpenAI",
        bucket: "ai_search_shopping",
        scored: true,
        rootAllowed: true,
        productsAllowed: true,
        matchedRule: "Allow: /",
        matchedGroup: "*",
      },
    ],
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

describe("Phase 4 Monetization & Regression Watchdog", () => {
  it("encrypts and decrypts alert destinations via AES-256-GCM and rejects tampering", async () => {
    const secret = "test-master-encryption-secret-32bytes";
    const webhook = "https://hooks.slack.com/services/T000/B000/XXXX";

    const enc1 = await encryptAlertDestination(webhook, secret);
    const enc2 = await encryptAlertDestination(webhook, secret);
    expect(enc1).not.toBe(enc2); // Unique random IV every time
    expect(enc1).not.toContain("hooks.slack.com");
    expect(await decryptAlertDestination(enc1, secret)).toBe(webhook);

    await expect(decryptAlertDestination(enc1, "wrong-secret")).rejects.toThrow();
  });

  it("verifies Paddle-Signature HMAC-SHA256 and rejects tampered or expired timestamps", async () => {
    const secret = "pdl_ntfset_test_secret_12345";
    const rawBody = JSON.stringify({ event_type: "subscription.activated", data: { id: "sub_1" } });
    const now = 1_800_000_000;

    const key = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(secret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"]
    );
    const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${now}:${rawBody}`));
    const h1 = Array.from(new Uint8Array(sig), (b) => b.toString(16).padStart(2, "0")).join("");

    const valid = await verifyPaddleSignature(rawBody, `ts=${now};h1=${h1}`, secret, now + 30);
    expect(valid.valid).toBe(true);

    const tampered = await verifyPaddleSignature(`${rawBody} `, `ts=${now};h1=${h1}`, secret, now + 30);
    expect(tampered.valid).toBe(false);

    const expired = await verifyPaddleSignature(rawBody, `ts=${now};h1=${h1}`, secret, now + 999);
    expect(expired.valid).toBe(false);

    // Verify all 4 live Paddle Price IDs map deterministically to plan tiers
    expect(
      resolvePlanTierFromPaddleEvent({
        items: [{ price: { id: PADDLE_BILLING.products.pro_monitor.monthlyPriceId } }],
      })
    ).toBe("pro_monitor");
    expect(
      resolvePlanTierFromPaddleEvent({
        items: [{ price: { id: PADDLE_BILLING.products.pro_monitor.annualPriceId } }],
      })
    ).toBe("pro_monitor");
    expect(
      resolvePlanTierFromPaddleEvent({
        items: [{ price: { id: PADDLE_BILLING.products.agency.monthlyPriceId } }],
      })
    ).toBe("agency");
    expect(
      resolvePlanTierFromPaddleEvent({
        items: [{ price: { id: PADDLE_BILLING.products.agency.annualPriceId } }],
      })
    ).toBe("agency");
  });

  it("detects Apple Pay, UCP, and score regressions while ignoring Edge WAF N/A", () => {
    const prev = makeBaseScan();
    const regressed = makeBaseScan({
      scores: {
        ...prev.scores,
        combined: 60,
        combinedGrade: "C",
      },
      signals: {
        ...prev.signals,
        protocols: {
          ...prev.signals.protocols,
          applePayDomainVerified: false,
          ucpVersion: null,
        },
      },
    });

    const findings = detectRegressions(prev, regressed);
    expect(findings.map((f) => f.code)).toContain("APPLE_PAY_REGRESSION");
    expect(findings.map((f) => f.code)).toContain("SCORE_DROP");
    expect(findings.map((f) => f.code)).toContain("PROTOCOL_OFFLINE");

    const slack = buildSlackAlertPayload(regressed, findings);
    expect(String(slack.text)).toContain("shop.example.com");

    // Neutral WAF never triggers false regression alarm
    const wafScan = makeBaseScan({ wafActive: true });
    expect(detectRegressions(prev, wafScan)).toEqual([]);
  });

  it("hashes passwords with PBKDF2-SHA256 and signs/verifies HttpOnly session cookies", async () => {
    const hash = await hashPassword("Sup3rS3cureMonitor!");
    expect(hash.startsWith("pbkdf2_sha256:100000:")).toBe(true);
    expect(await verifyPassword("Sup3rS3cureMonitor!", hash)).toBe(true);
    expect(await verifyPassword("wrong-password", hash)).toBe(false);

    const secret = "session-signing-secret-test-key";
    const token = await signSessionToken({ userId: "usr_123", email: "eng@merchant.com" }, secret, 3600);
    const claims = await verifySessionToken(token, secret);
    expect(claims?.userId).toBe("usr_123");
    expect(claims?.email).toBe("eng@merchant.com");

    // Reject tampered signature or wrong secret
    expect(await verifySessionToken(`${token}x`, secret)).toBeNull();
    expect(await verifySessionToken(token, "wrong-secret")).toBeNull();

    const setCookie = buildSessionSetCookieHeader(token, true);
    expect(setCookie).toContain("cl_session=");
    expect(setCookie).toContain("HttpOnly");
    expect(setCookie).toContain("Secure");
    expect(setCookie).toContain("SameSite=Lax");

    const req = new Request("https://checkoutlint.dev/api/v1/app/me", {
      headers: { Cookie: `foo=bar; cl_session=${encodeURIComponent(token)}` },
    });
    expect(extractSessionCookie(req)).toBe(token);
  });

  it("enforces strict Free Sandbox (1 domain) vs Pro (10) vs Agency (50) domain limits", () => {
    expect(getDomainLimitForPlan("free_sandbox")).toBe(1);
    expect(getDomainLimitForPlan("pro_monitor")).toBe(10);
    expect(getDomainLimitForPlan("agency")).toBe(50);
  });
});
