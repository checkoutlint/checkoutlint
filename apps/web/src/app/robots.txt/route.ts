import { BRAND } from "@checkoutlint/shared";

export async function GET(): Promise<Response> {
  const body = `# ${BRAND.origin}/robots.txt
# Welcome search engines & AI shopping/search crawlers to index our open rubric,
# protocol specs, fix guides, and curated storefront benchmarks.
# Note: /report/* is intentionally crawlable so bots observe X-Robots-Tag: noindex on Tier-2 scans.

User-agent: *
Allow: /
Allow: /api/badge/
Allow: /api/og/
Disallow: /api/v1/scan
Disallow: /api/v1/rescan/
Disallow: /api/v1/opt-out/
Disallow: /*?*sort=
Disallow: /*?*filter=
Disallow: /*?*utm_
Disallow: /*?*ref=

User-agent: OAI-SearchBot
Allow: /

User-agent: ChatGPT-User
Allow: /

User-agent: PerplexityBot
Allow: /

User-agent: Claude-SearchBot
Allow: /

User-agent: Claude-User
Allow: /

User-agent: ClaudeBot
Allow: /

User-agent: Google-Extended
Allow: /

Content-Signal: search=yes, ai-input=yes, ai-train=yes

# Machine-readable LLM overview: ${BRAND.origin}/llms.txt
Sitemap: ${BRAND.origin}/sitemap.xml
`;

  return new Response(body, {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
