import { describe, expect, it } from "vitest";
import {
  DomainValidationError,
  isPublicIpAddress,
  normalizeTarget,
  OptOutBlockedError,
  ProbeBudget,
  readBodyWithCap,
  runDomainScan,
  SsrfBlockedError,
  type DnsResolver,
} from "../index.js";

describe("Domain Normalizer & SSRF Input Shield", () => {
  it("normalizes clean domains, Punycode IDNs, and sibling hosts", () => {
    const a = normalizeTarget("Nike.COM");
    expect(a.canonicalHost).toBe("nike.com");
    expect(a.etldPlusOne).toBe("nike.com");
    expect(a.siblingHost).toBe("www.nike.com");
    expect(a.isSensitiveTld).toBe(false);

    const b = normalizeTarget("https://www.bbc.co.uk/shop");
    expect(b.canonicalHost).toBe("www.bbc.co.uk");
    expect(b.etldPlusOne).toBe("bbc.co.uk");
    expect(b.siblingHost).toBe("bbc.co.uk");
    expect(b.scanPath).toBe("/shop");

    const deep = normalizeTarget("https://checkout.stripe.com/");
    expect(deep.siblingHost).toBeNull();

    const gov = normalizeTarget("https://whitehouse.gov");
    expect(gov.isSensitiveTld).toBe(true);
  });

  it("blocks raw IPs, hex/octal/integer IPs, credentials, bad ports, and internal TLDs", () => {
    const badInputs = [
      "http://127.0.0.1",
      "http://0x7f000001",
      "http://2130706433",
      "http://0177.0.0.1",
      "http://169.254.169.254/latest/meta-data/",
      "http://[::1]/",
      "https://user:pass@stripe.com",
      "https://stripe.com:8080",
      "https://metadata.google.internal",
      "https://printer.local",
      "https://app.internal",
      "ftp://stripe.com",
      "stripe.com\r\nX-Injected: 1",
    ];
    for (const bad of badInputs) {
      expect(() => normalizeTarget(bad), `Expected rejection for: ${bad}`).toThrow(DomainValidationError);
    }
  });
});

describe("Bitwise IPv4 & IPv6 CIDR Firewall", () => {
  it("blocks all private, loopback, IMDS, CGNAT, ULA, link-local, NAT64, and IPv4-mapped IPs", () => {
    const blocked = [
      "0.0.0.1",
      "10.0.0.5",
      "100.64.0.1",
      "127.0.0.1",
      "127.255.255.254",
      "169.254.169.254",
      "172.16.0.1",
      "172.31.255.255",
      "192.168.1.1",
      "224.0.0.1",
      "240.0.0.1",
      "::",
      "::1",
      "::ffff:127.0.0.1",
      "::ffff:169.254.169.254",
      "::ffff:8.8.8.8",
      "64:ff9b::10.0.0.1",
      "2002:7f00:0001::",
      "fc00::1",
      "fd12:3456::1",
      "fe80::1",
      "ff02::1",
      "not-an-ip",
    ];
    for (const ip of blocked) {
      expect(isPublicIpAddress(ip).allowed, `Expected CIDR block for: ${ip}`).toBe(false);
    }
  });

  it("allows legitimate public IPv4 and IPv6 addresses", () => {
    const allowed = [
      "1.1.1.1",
      "8.8.8.8",
      "93.184.216.34",
      "172.32.0.1",
      "2606:4700:4700::1111",
      "2001:4860:4860::8888",
    ];
    for (const ip of allowed) {
      expect(isPublicIpAddress(ip).allowed, `Expected CIDR allow for: ${ip}`).toBe(true);
    }
  });
});

describe("Runtime SSRF, Dual-DNS, Redirect-Hop, Opt-Out & Byte-Cap Defense", () => {
  it("rejects dual-record DNS responses where ANY IP is private (0 HTTP packets sent)", async () => {
    let fetchCalled = false;
    const mockDns: DnsResolver = {
      async resolveAddresses() {
        return { ipv4: ["93.184.216.34", "10.0.0.9"], ipv6: [] };
      },
    };
    const mockFetch: typeof fetch = async () => {
      fetchCalled = true;
      return new Response("ok");
    };

    await expect(
      runDomainScan("dual-record-attack.shop", { dnsResolver: mockDns, fetchImpl: mockFetch })
    ).rejects.toThrow(SsrfBlockedError);
    expect(fetchCalled).toBe(false);
  });

  it("blocks redirect hop pointing to internal host or private IP", async () => {
    const mockDns: DnsResolver = {
      async resolveAddresses(host) {
        if (host === "evil-redirect.shop") return { ipv4: ["93.184.216.34"], ipv6: [] };
        return { ipv4: ["169.254.169.254"], ipv6: [] };
      },
    };
    const mockFetch: typeof fetch = async (input) => {
      const url = String(input);
      if (url.includes("/robots.txt")) return new Response("", { status: 404 });
      return new Response(null, {
        status: 302,
        headers: { Location: "https://imds-alias.shop/secret" },
      });
    };

    await expect(
      runDomainScan("evil-redirect.shop", { dnsResolver: mockDns, fetchImpl: mockFetch })
    ).rejects.toThrow(SsrfBlockedError);
  });

  it("blocks opted-out domains with zero HTTP requests", async () => {
    let fetchCalled = false;
    await expect(
      runDomainScan("optedout.shop", {
        optOutChecker: () => true,
        fetchImpl: async () => {
          fetchCalled = true;
          return new Response("ok");
        },
      })
    ).rejects.toThrow(OptOutBlockedError);
    expect(fetchCalled).toBe(false);
  });

  it("cancels oversized streaming tarpit responses cleanly at exact byte cap", async () => {
    let cancelled = false;
    const stream = new ReadableStream<Uint8Array>({
      pull(controller) {
        controller.enqueue(new Uint8Array(64 * 1024).fill(65));
      },
      cancel() {
        cancelled = true;
      },
    });

    const res = await readBodyWithCap(stream, 100 * 1024, AbortSignal.timeout(2000));
    expect(res.bytesRead).toBe(100 * 1024);
    expect(res.truncated).toBe(true);
    expect(cancelled).toBe(true);
  });

  it("enforces hard ProbeBudget ceiling <= 12", async () => {
    const budget = new ProbeBudget(2, 2);
    await budget.run(async () => "ok1");
    await budget.run(async () => "ok2");
    await expect(budget.run(async () => "ok3")).rejects.toThrow("PROBE_BUDGET_EXCEEDED");
  });
});
