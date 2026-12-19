/**
 * O(1) Edge Opt-Out Guard backed by Cloudflare KV (`OPT_OUT_KV`).
 * Checks both exact host (`optout:<host>`) and registrable root wildcard (`optout:wildcard:<etldPlusOne>`).
 */

export async function isDomainOptedOut(
  kv: KVNamespace | undefined,
  hostname: string,
  etldPlusOne: string
): Promise<boolean> {
  if (!kv) return false;
  const host = hostname.toLowerCase();
  const root = etldPlusOne.toLowerCase();

  const [exact, wildcard] = await Promise.all([
    kv.get(`optout:${host}`),
    kv.get(`optout:wildcard:${root}`),
  ]);

  return exact !== null || wildcard !== null;
}

export async function markDomainOptedOut(
  kv: KVNamespace,
  hostname: string,
  etldPlusOne: string,
  scope: "exact" | "wildcard_subdomains"
): Promise<void> {
  const payload = JSON.stringify({
    optedOutAt: new Date().toISOString(),
    scope,
  });

  if (scope === "wildcard_subdomains") {
    await kv.put(`optout:wildcard:${etldPlusOne.toLowerCase()}`, payload);
  }
  await kv.put(`optout:${hostname.toLowerCase()}`, payload);
}
