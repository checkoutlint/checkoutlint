/**
 * Instant IndexNow Ping Script (Bing, DuckDuckGo, Yandex & ChatGPT Search discovery).
 * Fetches live https://checkoutlint.dev/sitemap.xml and submits all curated URLs to api.indexnow.org.
 */

const HOST = "checkoutlint.dev";
const KEY = "checkoutlint-indexnow-9f4c7a2e8b1d4a60";
const KEY_LOCATION = `https://${HOST}/${KEY}.txt`;
const SITEMAP_URL = `https://${HOST}/sitemap.xml`;

async function main() {
  const xmlRes = await fetch(`${SITEMAP_URL}?t=${Date.now()}`);
  if (!xmlRes.ok) {
    throw new Error(`Failed to fetch sitemap (${xmlRes.status})`);
  }
  const xml = await xmlRes.text();
  const urls = Array.from(xml.matchAll(/<loc>([^<]+)<\/loc>/g), (m) => m[1]!).filter(Boolean);

  if (urls.length === 0) {
    throw new Error("No <loc> URLs found in sitemap.xml");
  }

  console.log(`Found ${urls.length} curated URLs in ${SITEMAP_URL}. Submitting to IndexNow...`);

  const res = await fetch("https://api.indexnow.org/indexnow", {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify({
      host: HOST,
      key: KEY,
      keyLocation: KEY_LOCATION,
      urlList: urls.slice(0, 10_000),
    }),
  });

  console.log(`IndexNow response: HTTP ${res.status} ${res.statusText}`);
  const text = await res.text();
  if (text) console.log(text);

  if (res.status !== 200 && res.status !== 202) {
    process.exit(1);
  }
}

void main();
