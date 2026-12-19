/**
 * Fail-Closed Bitwise IPv4 & IPv6 CIDR SSRF Firewall (Systems Spec 04 §3.2).
 * Blocks all RFC 1918, loopback, link-local, cloud IMDS (169.254.169.254), CGNAT,
 * multicast, ULA, IPv4-mapped, NAT64, 6to4, and Teredo addresses.
 */

interface CidrV4 {
  network: number;
  mask: number;
  reason: string;
}

function parseIpv4ToUint32(ip: string): number | null {
  const parts = ip.split(".");
  if (parts.length !== 4) return null;
  let value = 0;
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    const n = Number(part);
    if (!Number.isInteger(n) || n < 0 || n > 255) return null;
    value = ((value << 8) | n) >>> 0;
  }
  return value;
}

function makeCidrV4(base: string, prefix: number, reason: string): CidrV4 {
  const ip = parseIpv4ToUint32(base);
  if (ip === null) throw new Error(`Invalid CIDR base: ${base}`);
  const mask = prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;
  return { network: (ip & mask) >>> 0, mask, reason };
}

const BLOCKED_IPV4_CIDRS: CidrV4[] = [
  makeCidrV4("0.0.0.0", 8, "unspecified_rfc1122"),
  makeCidrV4("10.0.0.0", 8, "private_rfc1918"),
  makeCidrV4("100.64.0.0", 10, "cgnat_rfc6598"),
  makeCidrV4("127.0.0.0", 8, "loopback"),
  makeCidrV4("169.254.0.0", 16, "link_local_imds"),
  makeCidrV4("172.16.0.0", 12, "private_rfc1918"),
  makeCidrV4("192.0.0.0", 24, "ietf_protocol"),
  makeCidrV4("192.0.2.0", 24, "test_net_1"),
  makeCidrV4("192.88.99.0", 24, "6to4_relay"),
  makeCidrV4("192.168.0.0", 16, "private_rfc1918"),
  makeCidrV4("198.18.0.0", 15, "benchmark_rfc2544"),
  makeCidrV4("198.51.100.0", 24, "test_net_2"),
  makeCidrV4("203.0.113.0", 24, "test_net_3"),
  makeCidrV4("224.0.0.0", 4, "multicast"),
  makeCidrV4("240.0.0.0", 4, "reserved_class_e"),
];

function checkIpv4Uint32(ip: number): { allowed: boolean; reason: string | null } {
  for (const cidr of BLOCKED_IPV4_CIDRS) {
    if (((ip & cidr.mask) >>> 0) === cidr.network) {
      return { allowed: false, reason: cidr.reason };
    }
  }
  return { allowed: true, reason: null };
}

/**
 * Parses an IPv6 address (including compressed `::` and dotted-quad IPv4-embedded suffixes)
 * into eight 16-bit unsigned integers. Returns null on any invalid syntax (fail-closed).
 */
function parseIpv6ToHextets(raw: string): number[] | null {
  let ip = raw.trim().toLowerCase();
  if (ip.startsWith("[") && ip.endsWith("]")) ip = ip.slice(1, -1);
  // Strip zone index (e.g. %eth0) — immediately reject link-local zoned addresses later too
  const zoneIdx = ip.indexOf("%");
  if (zoneIdx !== -1) return null;

  // Handle IPv4-embedded suffix (e.g., ::ffff:127.0.0.1)
  if (ip.includes(".")) {
    const lastColon = ip.lastIndexOf(":");
    if (lastColon === -1) return null;
    const v4Part = ip.slice(lastColon + 1);
    const v4 = parseIpv4ToUint32(v4Part);
    if (v4 === null) return null;
    const hi = ((v4 >>> 16) & 0xffff).toString(16);
    const lo = (v4 & 0xffff).toString(16);
    ip = `${ip.slice(0, lastColon)}:${hi}:${lo}`;
  }

  const doubleColonParts = ip.split("::");
  if (doubleColonParts.length > 2) return null;

  const left = doubleColonParts[0] ? doubleColonParts[0].split(":") : [];
  const right = doubleColonParts.length === 2 && doubleColonParts[1] ? doubleColonParts[1].split(":") : [];

  if (doubleColonParts.length === 1 && left.length !== 8) return null;
  if (doubleColonParts.length === 2 && left.length + right.length >= 8) return null;

  const missing = 8 - (left.length + right.length);
  const full = [
    ...left,
    ...Array<string>(missing).fill("0"),
    ...right,
  ];
  if (full.length !== 8) return null;

  const hextets: number[] = [];
  for (const h of full) {
    if (!/^[0-9a-f]{1,4}$/.test(h)) return null;
    hextets.push(parseInt(h, 16));
  }
  return hextets;
}

function checkIpv6Hextets(h: number[]): { allowed: boolean; reason: string | null } {
  const h0 = h[0]!;
  const h1 = h[1]!;
  const h2 = h[2]!;
  const h3 = h[3]!;
  const h4 = h[4]!;
  const h5 = h[5]!;
  const h6 = h[6]!;
  const h7 = h[7]!;

  // ::/128 (unspecified) and ::1/128 (loopback)
  if (h0 === 0 && h1 === 0 && h2 === 0 && h3 === 0 && h4 === 0 && h5 === 0 && h6 === 0) {
    if (h7 === 0) return { allowed: false, reason: "ipv6_unspecified" };
    if (h7 === 1) return { allowed: false, reason: "ipv6_loopback" };
  }

  // ::ffff:0:0/96 (IPv4-mapped) & ::ffff:0:0:0/96 (IPv4-translated)
  if (
    (h0 === 0 && h1 === 0 && h2 === 0 && h3 === 0 && h4 === 0 && h5 === 0xffff) ||
    (h0 === 0 && h1 === 0 && h2 === 0 && h3 === 0 && h4 === 0xffff && h5 === 0)
  ) {
    const embeddedV4 = (((h6 << 16) | h7) >>> 0);
    const v4Check = checkIpv4Uint32(embeddedV4);
    if (!v4Check.allowed) return { allowed: false, reason: `ipv4_mapped_${v4Check.reason}` };
    // Even public IPv4-mapped IPv6 literals are unnecessary in DNS AAAA; block for defense-in-depth
    return { allowed: false, reason: "ipv4_mapped_blocked" };
  }

  // 64:ff9b::/96 & 64:ff9b:1::/48 (NAT64)
  if (h0 === 0x0064 && h1 === 0xff9b) {
    return { allowed: false, reason: "ipv6_nat64" };
  }

  // 2002::/16 (6to4 tunneling)
  if (h0 === 0x2002) {
    return { allowed: false, reason: "ipv6_6to4" };
  }

  // 100::/64 (discard-only RFC 6666)
  if (h0 === 0x0100 && h1 === 0 && h2 === 0 && h3 === 0) {
    return { allowed: false, reason: "ipv6_discard" };
  }

  // 2001:db8::/32 (documentation) & 2001:0::/32 (Teredo) & 2001:2::/48 (benchmark)
  if (h0 === 0x2001 && (h1 === 0x0db8 || h1 === 0x0000 || (h1 === 0x0002 && h2 === 0))) {
    return { allowed: false, reason: "ipv6_reserved_2001" };
  }

  // fc00::/7 (Unique Local Address)
  if ((h0 & 0xfe00) === 0xfc00) {
    return { allowed: false, reason: "ipv6_ula" };
  }

  // fe80::/10 (Link-Local) & fec0::/10 (deprecated Site-Local)
  if ((h0 & 0xffc0) === 0xfe80 || (h0 & 0xffc0) === 0xfec0) {
    return { allowed: false, reason: "ipv6_link_local" };
  }

  // ff00::/8 (Multicast)
  if ((h0 & 0xff00) === 0xff00) {
    return { allowed: false, reason: "ipv6_multicast" };
  }

  return { allowed: true, reason: null };
}

/**
 * Validates any IPv4 or IPv6 string. Fails closed on unparseable inputs.
 */
export function isPublicIpAddress(ip: string): { allowed: boolean; reason: string | null } {
  const trimmed = ip.trim();
  if (!trimmed) return { allowed: false, reason: "empty_ip" };

  if (trimmed.includes(":")) {
    const hextets = parseIpv6ToHextets(trimmed);
    if (!hextets) return { allowed: false, reason: "invalid_ipv6" };
    return checkIpv6Hextets(hextets);
  }

  const v4 = parseIpv4ToUint32(trimmed);
  if (v4 === null) return { allowed: false, reason: "invalid_ipv4" };
  return checkIpv4Uint32(v4);
}
