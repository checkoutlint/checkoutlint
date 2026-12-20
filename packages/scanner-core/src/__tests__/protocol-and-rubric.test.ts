import { describe, expect, it } from "vitest";
import { RUBRIC_V2026_4, formatGuardrailReason } from "@checkoutlint/shared";
import {
  evaluateRobotsForAgent,
  hydrateLegacyScanResult,
  parseRobotsTxt,
  runDomainScan,
  type DnsResolver,
} from "../index.js";

const PUBLIC_DNS: DnsResolver = {
  async resolveAddresses() {
    return { ipv4: ["93.184.216.34"], ipv6: [] };
  },
};

function makeHexApplePayPayload(): string {
  const json = JSON.stringify({
    version: 1,
    pspId: "stripe_test_psp",
    merchantIdentifier: "merchant.com.example.shop",
    createdOn: 1735689600,
    signature: "a".repeat(120),
  });
  return Array.from(new TextEncoder().encode(json))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

describe("RFC 9309 Robots Parser", () => {
  it("applies longest-path-match-wins and Allow-wins-tie while extracting Content-Signal & RSL", () => {
    const robots = parseRobotsTxt(`
      License: https://shop.com/license.xml
      Content-Signal: search=yes, ai-input=yes, ai-train=no

      User-agent: GPTBot
      Disallow: /

      User-agent: OAI-SearchBot
      Disallow: /products/
      Allow: /products/featured

      User-agent: *
      Allow: /
    `);

    expect(robots.contentSignal).toEqual({ search: "yes", aiInput: "yes", aiTrain: "no" });
    expect(robots.rslLicenseUrls).toEqual(["https://shop.com/license.xml"]);

    expect(evaluateRobotsForAgent(robots, "GPTBot", "/").allowed).toBe(false);
    expect(evaluateRobotsForAgent(robots, "OAI-SearchBot", "/products/item").allowed).toBe(false);
    expect(evaluateRobotsForAgent(robots, "OAI-SearchBot", "/products/featured").allowed).toBe(true);
    expect(evaluateRobotsForAgent(robots, "PerplexityBot", "/").allowed).toBe(true);
  });
});

describe("End-to-End Dual-Track Rubric v2026.4 Calibration & Edge WAF Neutrality", () => {
  it("halts immediately and returns neutral N/A (never F) when root hits Edge WAF challenge", async () => {
    const urlsHit: string[] = [];
    const mockFetch: typeof fetch = async (input) => {
      const url = String(input);
      urlsHit.push(url);
      if (url.endsWith("/robots.txt")) return new Response("User-agent: *\nAllow: /\n", { status: 200 });
      return new Response("<html><title>Just a moment...</title>__cf_chl_opt</html>", {
        status: 403,
        headers: { server: "cloudflare", "cf-mitigated": "challenge", "content-type": "text/html" },
      });
    };

    const result = await runDomainScan("protected-brand.com", {
      dnsResolver: PUBLIC_DNS,
      fetchImpl: mockFetch,
    });

    expect(result.wafActive).toBe(true);
    expect(result.scores.combined).toBeNull();
    expect(result.scores.combinedGrade).toBe("N/A");
    expect(result.scores.trackA.grade).toBe("N/A");
    expect(result.scores.readinessTier).toBe("waf_unverified");
    // Must halt immediately after robots.txt + root (<=2 requests total, zero evasion retries!)
    expect(urlsHit.length).toBe(2);
  });

  it("scores a full Agentic Commerce Pioneer as A+ (~95-100) while deducting 0 for blocking GPTBot", async () => {
    const validHex = makeHexApplePayPayload();
    const richHtml = `<!doctype html><html><head>
      <link rel="canonical" href="https://pioneer.shop/" />
      <meta property="og:title" content="Pioneer Store" />
      <meta property="og:image" content="https://pioneer.shop/og.png" />
      <script type="application/ld+json">${JSON.stringify({
        "@context": "https://schema.org",
        "@graph": [
          {
            "@type": "OnlineStore",
            name: "Pioneer Store",
            url: "https://pioneer.shop",
            hasMerchantReturnPolicy: {
              "@type": "MerchantReturnPolicy",
              applicableCountry: "US",
              returnPolicyCategory: "https://schema.org/MerchantReturnFiniteReturnWindow",
              merchantReturnDays: 30,
            },
          },
          { "@type": "WebSite", name: "Pioneer Store", url: "https://pioneer.shop" },
        ],
      })}</script>
    </head><body><main>${"Welcome to Pioneer Store with verified fast checkout and global shipping. ".repeat(35)}</main></body></html>`;

    const mockFetch: typeof fetch = async (input) => {
      const url = String(input);
      if (url.startsWith("http://")) {
        return new Response(null, { status: 301, headers: { Location: "https://pioneer.shop/" } });
      }
      if (url.endsWith("/robots.txt")) {
        return new Response(
          "Content-Signal: search=yes, ai-input=yes, ai-train=no\nUser-agent: GPTBot\nDisallow: /\nUser-agent: *\nAllow: /\n",
          { status: 200, headers: { "content-type": "text/plain" } }
        );
      }
      if (url.endsWith("/.well-known/apple-developer-merchantid-domain-association")) {
        return new Response(validHex, { status: 200, headers: { "content-type": "text/plain" } });
      }
      if (url.endsWith("/.well-known/ucp")) {
        return new Response(
          JSON.stringify({
            ucp: {
              version: "2026-08-25",
              services: { "dev.ucp.shopping": [{ version: "2026-08-25", transport: "mcp", endpoint: "https://pioneer.shop/ucp" }] },
              capabilities: { "dev.ucp.common.payment.ap2_mandate": [{ version: "2026-08-25" }] },
            },
            signing_keys: [{ kid: "k1", kty: "EC", crv: "P-256", use: "sig", alg: "ES256", x: "abc", y: "def" }],
          }),
          { status: 200, headers: { "content-type": "application/json" } }
        );
      }
      if (url.endsWith("/.well-known/acp.json")) {
        return new Response(
          JSON.stringify({
            protocol: { name: "acp", version: "2026-04-17", supported_versions: ["2026-04-17"] },
            api_base_url: "https://pioneer.shop/acp",
            transports: ["rest", "mcp"],
            capabilities: { services: ["checkout", "carts"] },
          }),
          { status: 200, headers: { "content-type": "application/json" } }
        );
      }
      if (url.endsWith("/.well-known/agent-card.json")) {
        return new Response(
          JSON.stringify({
            name: "Pioneer Agent",
            description: "Shopping assistant",
            version: "1.0.0",
            supportedInterfaces: [{ url: "https://pioneer.shop/a2a", protocolBinding: "jsonrpc" }],
            capabilities: { streaming: true },
            defaultInputModes: ["text/plain"],
            defaultOutputModes: ["application/json"],
            skills: [{ id: "checkout", name: "Checkout" }],
          }),
          { status: 200, headers: { "content-type": "application/json" } }
        );
      }
      if (url.endsWith("/.well-known/tdmrep.json")) {
        return new Response(JSON.stringify([{ location: "/", "tdm-reservation": 1 }]), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }
      if (url.endsWith("/llms.txt")) {
        return new Response("# Pioneer Store\n\n> Verified catalog.\n\n## Links\n- [Shop](https://pioneer.shop/all)\n", {
          status: 200,
          headers: { "content-type": "text/markdown" },
        });
      }
      if (url.endsWith("/llms-full.txt")) {
        return new Response(null, { status: 200, headers: { "content-type": "text/plain" } });
      }
      if (url.endsWith("/.well-known/http-message-signatures-directory")) {
        return new Response(JSON.stringify({ keys: [{ kty: "OKP", crv: "Ed25519", x: "xyz" }] }), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }
      return new Response(richHtml, {
        status: 200,
        headers: {
          "content-type": "text/html; charset=utf-8",
          "strict-transport-security": "max-age=31536000; includeSubDomains; preload",
          "content-security-policy": "default-src 'self'; script-src 'self' https://js.stripe.com; frame-src 'self' https://hooks.stripe.com",
          "permissions-policy": 'payment=(self "https://js.stripe.com")',
        },
      });
    };

    const result = await runDomainScan("pioneer.shop", {
      dnsResolver: PUBLIC_DNS,
      fetchImpl: mockFetch,
    });

    expect(result.probes.length).toBeLessThanOrEqual(12);
    expect(result.scores.trackA.score).toBe(100);
    expect(result.scores.trackB.score).toBe(100);
    expect(result.scores.combined).toBe(100);
    expect(result.scores.combinedGrade).toBe("A+");
    expect(result.scores.readinessTier).toBe("agentic_pioneer");
    // Verify Visa TAP / Mastercard Agent Pay honesty entry exists with 0 maxScore
    const networkCheck = result.checks.find((c) => c.id === "P2_PAYMENT_NETWORK_AGENT_PROTOCOLS");
    expect(networkCheck?.status).toBe("not_passively_verifiable");
    expect(networkCheck?.maxScore).toBe(0);
  });

  it("flags private JWK leak in UCP and SPA HTML fallback on Apple Pay", async () => {
    const mockFetch: typeof fetch = async (input) => {
      const url = String(input);
      if (url.startsWith("http://")) return new Response(null, { status: 301, headers: { Location: "https://leaky.shop/" } });
      if (url.endsWith("/robots.txt")) return new Response("User-agent: *\nAllow: /\n", { status: 200 });
      if (url.endsWith("/.well-known/apple-developer-merchantid-domain-association")) {
        return new Response("<!doctype html><html><body>SPA 404 fallback</body></html>", {
          status: 200,
          headers: { "content-type": "text/html" },
        });
      }
      if (url.endsWith("/.well-known/ucp")) {
        return new Response(
          JSON.stringify({
            ucp: { version: "2026-08-25", services: { "dev.ucp.shopping": [{ transport: "rest" }] } },
            signing_keys: [{ kid: "bad", kty: "EC", x: "1", y: "2", d: "PRIVATE_SECRET_VALUE" }],
          }),
          { status: 200, headers: { "content-type": "application/json" } }
        );
      }
      if (url.endsWith("/.well-known/tdmrep.json")) {
        // Invalid string "1" instead of integer 1 per W3C spec!
        return new Response(JSON.stringify([{ location: "/", "tdm-reservation": "1" }]), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }
      if (url.includes("/.well-known/") || url.includes("/llms")) return new Response("", { status: 404 });
      return new Response("<html><body><div id='root'></div></body></html>", {
        status: 200,
        headers: {
          "content-type": "text/html",
          "permissions-policy": "payment=()",
        },
      });
    };

    const result = await runDomainScan("leaky.shop", {
      dnsResolver: PUBLIC_DNS,
      fetchImpl: mockFetch,
    });

    const appleCheck = result.checks.find((c) => c.id === "P1_APPLE_PAY_DOMAIN");
    expect(appleCheck?.status).toBe("fail");
    expect(appleCheck?.score).toBe(0);

    const permCheck = result.checks.find((c) => c.id === "P1_PERMISSIONS_POLICY_PAYMENT");
    expect(permCheck?.status).toBe("fail");

    expect(result.signals.protocols.tdmRepValid).toBe(false);
    expect(result.signals.securityAlerts.some((a) => a.startsWith("PRIVATE_JWK_LEAK_IN_UCP"))).toBe(true);
    expect(result.scores.readinessTier).toBe("checkout_at_risk");
  });

  it("maintains strict RUBRIC_V2026_4 sum invariants (100/100) and failure-mode Apple Pay fixes", async () => {
    const trackASum = RUBRIC_V2026_4.trackA.reduce((acc, c) => acc + c.maxPoints, 0);
    const trackBSum = RUBRIC_V2026_4.trackB.reduce((acc, c) => acc + c.maxPoints, 0);
    expect(trackASum).toBe(100);
    expect(trackBSum).toBe(100);

    const formattedGuardrail = formatGuardrailReason("TRACK_A_BELOW_50");
    expect(formattedGuardrail).toBeTruthy();
    expect(formattedGuardrail).not.toContain("TRACK_A_BELOW_50");
    expect(formattedGuardrail?.toLowerCase()).toContain("below 50/100");

    const makeMockForApplePayStatus = (status: number): typeof fetch => async (input) => {
      const url = String(input);
      if (url.startsWith("http://")) return new Response(null, { status: 301, headers: { Location: "https://ap.shop/" } });
      if (url.endsWith("/robots.txt")) return new Response("User-agent: *\nAllow: /\n", { status: 200 });
      if (url.endsWith("/.well-known/apple-developer-merchantid-domain-association")) {
        if (status === 301) {
          return new Response(null, { status: 301, headers: { Location: "https://www.ap.shop/.well-known/apple-developer-merchantid-domain-association" } });
        }
        return new Response("", { status });
      }
      if (url.includes("/.well-known/") || url.includes("/llms")) return new Response("", { status: 404 });
      return new Response("<html><body><main>Storefront catalog ready for checkout.</main></body></html>", {
        status: 200,
        headers: { "content-type": "text/html", "strict-transport-security": "max-age=31536000" },
      });
    };

    const res404 = await runDomainScan("ap.shop", { dnsResolver: PUBLIC_DNS, fetchImpl: makeMockForApplePayStatus(404) });
    const res301 = await runDomainScan("ap.shop", { dnsResolver: PUBLIC_DNS, fetchImpl: makeMockForApplePayStatus(301) });
    const res403 = await runDomainScan("ap.shop", { dnsResolver: PUBLIC_DNS, fetchImpl: makeMockForApplePayStatus(403) });

    const fix404 = res404.checks.find((c) => c.id === "P1_APPLE_PAY_DOMAIN")?.remediation;
    const fix301 = res301.checks.find((c) => c.id === "P1_APPLE_PAY_DOMAIN")?.remediation;
    const fix403 = res403.checks.find((c) => c.id === "P1_APPLE_PAY_DOMAIN")?.remediation;

    expect(fix404?.fixId).toBe("FIX_APPLE_PAY_UPLOAD_MISSING");
    expect(fix301?.fixId).toBe("FIX_APPLE_PAY_REDIRECT_PARITY");
    expect(fix403?.fixId).toBe("FIX_CF_WAF_APPLE_PAY");

    // Verify per-platform snippets are genuinely distinct across tabs!
    expect(fix404?.platformSnippets?.cloudflare?.code).not.toBe(fix404?.platformSnippets?.shopify?.code);
    expect(fix404?.platformSnippets?.nginx?.code).not.toBe(fix404?.platformSnippets?.vercel?.code);
    expect(fix403?.platformSnippets?.cloudflare?.code).not.toBe(fix403?.platformSnippets?.nginx?.code);

    // Verify legacy 2026-12-19 cached report hydrates track + platformSnippets + Apple Pay 404 + bot count
    const legacyScan = structuredClone(res404);
    const apCheck = legacyScan.checks.find((c) => c.id === "P1_APPLE_PAY_DOMAIN");
    if (apCheck?.remediation) {
      apCheck.remediation = {
        fixId: "FIX_CF_WAF_APPLE_PAY",
        title: "Bypass Edge WAF & Redirects for Apple Pay Domain Association",
        impactSummary: "Old text",
        pointsRecoverable: 25,
        estimatedMinutes: 5,
        platforms: ["cloudflare", "generic"],
        codeLanguage: "text",
        codeSnippet: "old snippet",
        docUrl: "https://checkoutlint.dev/fixes/apple-pay-domain-verification-failed",
      };
    }
    const ucpCheck = legacyScan.checks.find((c) => c.id === "P2_GOOGLE_UCP");
    if (ucpCheck?.remediation) {
      delete ucpCheck.remediation.track;
      delete ucpCheck.remediation.platformSnippets;
    }
    const p3Check = legacyScan.checks.find((c) => c.id === "P3_ROBOTS_AI_CRAWLERS");
    if (p3Check) {
      p3Check.summary = "All 6 primary AI Search & Live Shopping crawlers are permitted.";
    }
    legacyScan.topFixes = legacyScan.checks.filter((c) => c.remediation).map((c) => c.remediation!);

    const hydrated = hydrateLegacyScanResult(legacyScan);
    const hydratedAp = hydrated.checks.find((c) => c.id === "P1_APPLE_PAY_DOMAIN")?.remediation;
    expect(hydratedAp?.fixId).toBe("FIX_APPLE_PAY_UPLOAD_MISSING");
    expect(hydratedAp?.track).toBe("track_a_checkout_hygiene");
    expect(hydratedAp?.platformSnippets?.shopify?.code).toBeTruthy();
    const hydratedUcp = hydrated.topFixes.find((f) => f.fixId === "FIX_GOOGLE_UCP_MANIFEST");
    expect(hydratedUcp?.track).toBe("track_b_agentic_readiness");
    expect(hydratedUcp?.platformSnippets?.vercel?.code).toBeTruthy();
    expect(hydrated.checks.find((c) => c.id === "P3_ROBOTS_AI_CRAWLERS")?.summary).toContain(
      "All 7 primary AI Search"
    );
  });
});
