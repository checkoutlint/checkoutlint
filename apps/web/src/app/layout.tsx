import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import { BRAND } from "@checkoutlint/shared";
import { Footer } from "@/components/Footer";
import { Navbar } from "@/components/Navbar";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(BRAND.origin),
  title: {
    default: `${BRAND.name} — Web Checkout, Digital Wallets & Agentic Commerce Readiness Linter`,
    template: `%s | ${BRAND.name}`,
  },
  description:
    "Neutral 1-click passive protocol linter grading storefront readiness across Apple Pay .well-known, Checkout CSP, Schema.org, Google UCP/AP2, Stripe ACP, A2A v1.0, RSL 1.0, and AI shopping crawlers.",
  keywords: [
    "web checkout readiness linter",
    "Apple Pay domain verification checker",
    "Google UCP validator",
    "Stripe ACP validator",
    "agentic commerce readiness",
    "A2A agent card checker",
    "AI shopping bots robots.txt",
    "llms.txt validator",
    "checkout CSP checker",
    "RSL 1.0 TDMRep checker",
  ],
  manifest: "/site.webmanifest",
  icons: {
    icon: [
      { url: "/icon.svg", type: "image/svg+xml" },
      { url: "/favicon-32x32.png", sizes: "32x32", type: "image/png" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
    shortcut: ["/icon.svg"],
  },
  openGraph: {
    type: "website",
    siteName: BRAND.name,
    url: BRAND.origin,
    title: `${BRAND.name} — Public Checkout & Agentic Commerce Protocol Linter`,
    description:
      "Test Apple Pay .well-known, Checkout CSP, Schema.org, Google UCP, Stripe ACP, A2A v1.0, and AI shopping bots in one passive 6-second scan.",
    images: [
      {
        url: `${BRAND.origin}/og-default.png`,
        width: 1200,
        height: 630,
        alt: "CheckoutLint — Web Checkout, Apple Pay, Google UCP, Stripe ACP and Agentic Commerce Readiness Linter",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: `${BRAND.name} — Public Checkout & Agentic Commerce Readiness`,
    description:
      "Neutral 1-click public protocol readiness utility for web checkouts, digital wallets, and agentic commerce.",
    images: [
      {
        url: `${BRAND.origin}/og-default.png`,
        alt: "CheckoutLint — Web Checkout, Apple Pay, Google UCP and Stripe ACP Protocol Readiness Scorecard",
      },
    ],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} ${jetbrainsMono.variable} dark`}>
      <body className="flex min-h-screen flex-col bg-[#090D16] font-sans text-slate-50 antialiased">
        <Navbar />
        <main className="flex-1">{children}</main>
        <Footer />
      </body>
    </html>
  );
}
