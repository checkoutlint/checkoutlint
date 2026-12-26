import { NextResponse, type NextRequest } from "next/server";
import { isCuratedTier1Domain, isOptedOutLocal } from "./lib/curated-store";

const DOMAIN_REGEX =
  /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;

function normalizeRouteDomain(raw: string): string | null {
  let s = raw.trim().toLowerCase();
  s = s.replace(/^https?:\/\//, "");
  s = s.split("/")[0] ?? "";
  s = s.split("?")[0] ?? "";
  s = s.split("#")[0] ?? "";
  s = s.replace(/:\d+$/, "");
  s = s.replace(/\.+$/, "");
  if (s.startsWith("www.") && s.split(".").length >= 3) {
    s = s.slice(4);
  }
  if (!DOMAIN_REGEX.test(s)) return null;
  // Reject raw IPv4-like patterns
  if (/^\d+\.\d+\.\d+\.\d+$/.test(s)) return null;
  return s;
}

/**
 * 4-Layer Crawl-Budget & Spam-Indexation Shield (SEO Spec 03 §1.2):
 * - Canonical 301 redirect for non-canonical domain forms
 * - HTTP 410 Gone + noindex, nofollow for opted-out domains
 * - X-Robots-Tag: index, follow ONLY on curated Tier-1 domains without filter query params
 * - X-Robots-Tag: noindex, follow on ALL arbitrary Tier-2 user scans
 */
const REDIRECT_HOSTS_TO_APEX = new Set([
  "www.checkoutlint.dev",
  "checkoutlint.com",
  "www.checkoutlint.com",
]);

const EDGE_CACHEABLE_PREFIXES = [
  "/leaderboard",
  "/reports/",
  "/compare",
  "/protocols",
  "/fixes",
  "/methodology",
  "/badges",
  "/api-docs",
  "/pricing",
  "/bot",
  "/privacy",
  "/terms",
  "/support",
];

function isEdgeCacheablePage(pathname: string, method: string): boolean {
  if (method !== "GET" && method !== "HEAD") return false;
  if (pathname === "/") return true;
  return EDGE_CACHEABLE_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`) || pathname.startsWith(prefix));
}

const PERMISSIONS_POLICY =
  'payment=(self "https://buy.paddle.com" "https://checkout.paddle.com" "https://pay.google.com"), camera=(), microphone=(), geolocation=()';

const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://*.paddle.com https://pay.google.com https://applepay.cdn-apple.com https://challenges.cloudflare.com https://static.cloudflareinsights.com",
  "style-src 'self' 'unsafe-inline' https://*.paddle.com",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data: https:",
  "connect-src 'self' https://api.checkoutlint.dev https://*.paddle.com https://pay.google.com https://challenges.cloudflare.com https://cloudflareinsights.com",
  "frame-src 'self' https://*.paddle.com https://pay.google.com https://challenges.cloudflare.com",
  "base-uri 'self'",
  "form-action 'self' https://*.paddle.com",
  "frame-ancestors 'none'",
].join("; ");

export function middleware(req: NextRequest) {
  const host = (req.headers.get("host") ?? req.nextUrl.hostname).toLowerCase().replace(/:\d+$/, "");
  const proto = req.headers.get("x-forwarded-proto") ?? req.nextUrl.protocol.replace(":", "");
  if (REDIRECT_HOSTS_TO_APEX.has(host) || (host === "checkoutlint.dev" && proto === "http")) {
    const apexUrl = new URL(req.url);
    apexUrl.protocol = "https:";
    apexUrl.hostname = "checkoutlint.dev";
    apexUrl.port = "";
    const redirectRes = NextResponse.redirect(apexUrl, 301);
    redirectRes.headers.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains; preload");
    return redirectRes;
  }

  const { pathname, searchParams } = req.nextUrl;

  if (pathname === "/contact" || pathname === "/contact/") {
    const target = new URL("/support", req.url);
    const redirectRes = NextResponse.redirect(target, 301);
    redirectRes.headers.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains; preload");
    return redirectRes;
  }

  if (pathname.startsWith("/report/")) {
    const rawSegment = decodeURIComponent(pathname.slice("/report/".length)).replace(/\/+$/, "");
    const canonical = normalizeRouteDomain(rawSegment);

    if (!canonical) {
      return new NextResponse("Invalid domain format.", {
        status: 400,
        headers: { "X-Robots-Tag": "noindex, nofollow" },
      });
    }

    // Layer 1: Permanent 301 redirect to canonical lowercase domain
    if (rawSegment !== canonical || pathname.endsWith("/")) {
      const target = new URL(`/report/${encodeURIComponent(canonical)}`, req.url);
      return NextResponse.redirect(target, 301);
    }

    // Layer 2: Instant Opt-Out Enforcement -> HTTP 410 Gone
    if (isOptedOutLocal(canonical)) {
      return new NextResponse(
        "This domain has opted out of CheckoutLint public reporting.",
        {
          status: 410,
          headers: { "X-Robots-Tag": "noindex, nofollow" },
        }
      );
    }

    // Layer 3: Strict Dual-Tier X-Robots-Tag Header + Edge CDN Cache Shield
    const res = NextResponse.next();
    const hasQueryParams = Array.from(searchParams.keys()).length > 0;
    const isTier1 = isCuratedTier1Domain(canonical) && !hasQueryParams;
    res.headers.set("X-Robots-Tag", isTier1 ? "index, follow" : "noindex, follow");
    if ((req.method === "GET" || req.method === "HEAD") && !hasQueryParams) {
      res.headers.set("Cache-Control", "public, max-age=60, s-maxage=600, stale-while-revalidate=1800");
      res.headers.set("CDN-Cache-Control", "public, max-age=600, stale-while-revalidate=1800");
    }
    res.headers.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains; preload");
    res.headers.set("Permissions-Policy", PERMISSIONS_POLICY);
    res.headers.set("Content-Security-Policy", CONTENT_SECURITY_POLICY);
    return res;
  }

  const res = NextResponse.next();
  if (
    pathname === "/login" ||
    pathname === "/app" ||
    pathname.startsWith("/app/") ||
    pathname.startsWith("/api/v1/auth") ||
    pathname.startsWith("/api/v1/app")
  ) {
    res.headers.set("Cache-Control", "no-store, private");
    res.headers.set("CDN-Cache-Control", "no-store");
  } else if (isEdgeCacheablePage(pathname, req.method) && Array.from(searchParams.keys()).length === 0) {
    res.headers.set("Cache-Control", "public, max-age=60, s-maxage=300, stale-while-revalidate=900");
    res.headers.set("CDN-Cache-Control", "public, max-age=300, stale-while-revalidate=900");
  }
  res.headers.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains; preload");
  res.headers.set("Permissions-Policy", PERMISSIONS_POLICY);
  res.headers.set("Content-Security-Policy", CONTENT_SECURITY_POLICY);
  return res;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
