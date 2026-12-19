/**
 * Strict XML/SVG entity escaper preventing XSS injection inside dynamic SVG badges & OG cards.
 */
export function escapeXml(input: string): string {
  return input
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

/**
 * Truncates and sanitizes untrusted remote header/JSON snippets for safe EvidenceRecord output.
 */
export function sanitizeSnippet(input: string, maxLen = 400): string {
  const cleaned = input.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, "").trim();
  if (cleaned.length <= maxLen) return cleaned;
  return `${cleaned.slice(0, maxLen - 1)}…`;
}
