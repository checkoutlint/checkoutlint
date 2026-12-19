/**
 * Pluggable DNS-over-HTTPS (DoH) Resolver (Cloudflare 1.1.1.1 + Google DNS fallback).
 * Works identically in Cloudflare Workers, Node.js, and unit tests (via mock injection).
 */

export interface DnsAnswer {
  ipv4: string[];
  ipv6: string[];
}

export interface DnsResolver {
  resolveAddresses(hostname: string, signal?: AbortSignal): Promise<DnsAnswer>;
  resolveTxt?(hostname: string, signal?: AbortSignal): Promise<string[]>;
}

interface DohJsonResponse {
  Status?: number;
  Answer?: Array<{ name?: string; type?: number; data?: string }>;
}

async function queryDoh(
  endpoint: string,
  hostname: string,
  rrType: "A" | "AAAA" | "TXT",
  signal?: AbortSignal
): Promise<string[]> {
  const url = `${endpoint}?name=${encodeURIComponent(hostname)}&type=${rrType}`;
  const timeout = AbortSignal.timeout(2500);
  const combined = signal ? AbortSignal.any([signal, timeout]) : timeout;

  const res = await fetch(url, {
    method: "GET",
    headers: { Accept: "application/dns-json" },
    redirect: "manual",
    signal: combined,
  });

  if (!res.ok) {
    await res.body?.cancel().catch(() => {});
    throw new Error(`DoH HTTP ${res.status}`);
  }

  const json = (await res.json()) as DohJsonResponse;
  const expectedCode = rrType === "A" ? 1 : rrType === "AAAA" ? 28 : 16;
  const answers = json.Answer ?? [];
  return answers
    .filter((a) => a.type === expectedCode && typeof a.data === "string")
    .map((a) => a.data!.replace(/^"|"$/g, "").trim())
    .filter(Boolean);
}

export class CloudflareDohResolver implements DnsResolver {
  private readonly primary = "https://cloudflare-dns.com/dns-query";
  private readonly fallback = "https://dns.google/resolve";

  private async queryWithFallback(
    hostname: string,
    rrType: "A" | "AAAA" | "TXT",
    signal?: AbortSignal
  ): Promise<string[]> {
    try {
      return await queryDoh(this.primary, hostname, rrType, signal);
    } catch {
      return await queryDoh(this.fallback, hostname, rrType, signal);
    }
  }

  async resolveAddresses(hostname: string, signal?: AbortSignal): Promise<DnsAnswer> {
    const [ipv4Res, ipv6Res] = await Promise.allSettled([
      this.queryWithFallback(hostname, "A", signal),
      this.queryWithFallback(hostname, "AAAA", signal),
    ]);

    const ipv4 = ipv4Res.status === "fulfilled" ? ipv4Res.value : [];
    const ipv6 = ipv6Res.status === "fulfilled" ? ipv6Res.value : [];
    return { ipv4, ipv6 };
  }

  async resolveTxt(hostname: string, signal?: AbortSignal): Promise<string[]> {
    return this.queryWithFallback(hostname, "TXT", signal);
  }
}
