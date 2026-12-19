import { describe, expect, it } from "vitest";
import { renderBadgeSvg } from "../handlers/badge-svg.js";
import {
  constantTimeEqual,
  dailyZeroPiiIpHash,
  generateSecureHexToken,
} from "../security/crypto-utils.js";
import { verifyTurnstileToken } from "../security/turnstile.js";

describe("Scanner Worker Security & Badge Hardening", () => {
  it("escapes XSS payloads in SVG badges strictly", () => {
    const svg = renderBadgeSvg({
      label: `<script>alert("xss")</script>&'`,
      grade: "A+",
      score: 96,
      track: "combined",
      theme: "dark",
    });

    expect(svg).not.toContain("<script>");
    expect(svg).toContain("&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;&amp;&#39;");
    expect(svg).toContain("A+ · 96/100");
  });

  it("renders neutral slate N/A badge when Edge WAF is active (never red F)", () => {
    const svg = renderBadgeSvg({
      grade: "N/A",
      score: null,
      wafActive: true,
      track: "combined",
      theme: "dark",
    });

    expect(svg).toContain("N/A · Edge WAF");
    expect(svg).toContain("#64748B");
    expect(svg).not.toContain("#F43F5E");
  });

  it("verifies constant-time equality accurately", async () => {
    const token = generateSecureHexToken(24);
    expect(token.length).toBe(48);
    expect(await constantTimeEqual(token, token)).toBe(true);
    expect(await constantTimeEqual(token, `${token}a`)).toBe(false);
    expect(await constantTimeEqual(token, "0".repeat(48))).toBe(false);
  });

  it("rotates Zero-PII IP HMAC hash daily and never exposes raw IP", async () => {
    const day1 = await dailyZeroPiiIpHash("203.0.113.42", "master-secret", new Date("2026-12-19T01:00:00Z"));
    const day1Later = await dailyZeroPiiIpHash("203.0.113.42", "master-secret", new Date("2026-12-19T23:00:00Z"));
    const day2 = await dailyZeroPiiIpHash("203.0.113.42", "master-secret", new Date("2026-12-20T01:00:00Z"));

    expect(day1).toBe(day1Later);
    expect(day1).not.toBe(day2);
    expect(day1).not.toContain("203.0.113.42");
  });

  it("fails closed on Turnstile in production when secret or token is missing or hostname mismatches", async () => {
    const missingSecret = await verifyTurnstileToken("valid-looking-token-12345", "scan", "203.0.113.1", {
      secret: undefined,
      allowedHostnamesCsv: "checkoutlint.dev",
      environment: "production",
    });
    expect(missingSecret.ok).toBe(false);

    const wrongHost = await verifyTurnstileToken(
      "valid-looking-token-12345",
      "scan",
      "203.0.113.1",
      {
        secret: "test-secret",
        allowedHostnamesCsv: "checkoutlint.dev",
        environment: "production",
      },
      async () =>
        new Response(
          JSON.stringify({ success: true, action: "scan", hostname: "evil-phishing.example" }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
    );
    expect(wrongHost.ok).toBe(false);
    expect(wrongHost.error).toContain("hostname mismatch");

    const valid = await verifyTurnstileToken(
      "valid-looking-token-12345",
      "scan",
      "203.0.113.1",
      {
        secret: "test-secret",
        allowedHostnamesCsv: "checkoutlint.dev,www.checkoutlint.dev",
        environment: "production",
      },
      async () =>
        new Response(
          JSON.stringify({ success: true, action: "scan", hostname: "checkoutlint.dev" }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
    );
    expect(valid.ok).toBe(true);
  });
});
