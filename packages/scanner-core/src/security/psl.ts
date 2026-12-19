/**
 * Compact embedded Public Suffix List (multi-part commercial & sovereign suffixes)
 * Handles accurate eTLD+1 extraction and apex <-> www. sibling host computation
 * with zero runtime dependencies (Workers + Node + CLI compatible).
 */
const MULTI_PART_SUFFIXES = new Set([
  // UK
  "co.uk", "org.uk", "ac.uk", "gov.uk", "me.uk", "ltd.uk", "plc.uk", "net.uk",
  // Australia & NZ
  "com.au", "net.au", "org.au", "gov.au", "edu.au", "co.nz", "net.nz", "org.nz", "govt.nz",
  // Europe
  "gouv.fr", "asso.fr", "com.es", "nom.es", "org.es", "gob.es", "co.nl",
  "com.pt", "com.pl", "com.tr", "com.gr", "co.at", "or.at", "bund.de", "gov.de",
  // Americas
  "com.br", "org.br", "net.br", "gov.br", "com.mx", "org.mx", "gob.mx",
  "com.ar", "com.co", "com.pe", "com.cl", "gc.ca", "gov.ca",
  // Asia & MENA / Africa
  "co.jp", "ne.jp", "or.jp", "go.jp", "co.kr", "or.kr", "com.cn", "net.cn", "org.cn",
  "com.hk", "com.sg", "com.tw", "co.in", "net.in", "org.in", "gov.in", "co.id", "com.my",
  "co.il", "com.sa", "net.sa", "org.sa", "gov.sa", "co.ae", "com.ae", "gov.ae",
  "com.eg", "co.za", "org.za", "gov.za", "co.ma", "net.ma", "org.ma", "gov.ma", "ac.ma",
  "com.ng", "co.ke", "com.qa", "com.kw", "com.bh", "com.om",
  // Cloud / Platform shared suffixes (not public registries, kept intentionally excluded from eTLD+1 collapse)
]);

export function extractEtldPlusOne(hostname: string): string {
  const labels = hostname.toLowerCase().split(".").filter(Boolean);
  if (labels.length <= 2) return labels.join(".");

  const lastTwo = `${labels[labels.length - 2]}.${labels[labels.length - 1]}`;
  if (MULTI_PART_SUFFIXES.has(lastTwo)) {
    if (labels.length === 2) return lastTwo;
    return `${labels[labels.length - 3]}.${lastTwo}`;
  }

  return lastTwo;
}

/**
 * Computes sibling host ONLY when scanning apex (example.com -> www.example.com)
 * or www. (www.example.com -> example.com). Deep subdomains return null per Spec 02 §6.4.
 */
export function computeSiblingHost(canonicalHost: string, etldPlusOne: string): string | null {
  if (canonicalHost === etldPlusOne) {
    return `www.${canonicalHost}`;
  }
  if (canonicalHost === `www.${etldPlusOne}`) {
    return etldPlusOne;
  }
  return null;
}
