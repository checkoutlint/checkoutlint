import Link from "next/link";
import { BRAND } from "@checkoutlint/shared";
import { Terminal } from "lucide-react";

const NAV_LINKS = [
  { href: "/leaderboard", label: "Leaderboard" },
  { href: "/compare", label: "Compare" },
  { href: "/protocols", label: "Protocols" },
  { href: "/fixes", label: "Fixes" },
  { href: "/methodology", label: "Methodology" },
  { href: "/api-docs", label: "API / CLI" },
  { href: "/pricing", label: "Pricing" },
];

export function Navbar() {
  return (
    <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-[#090D16]/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <div className="flex shrink-0 items-center gap-2.5">
          <Link
            href="/"
            title="CheckoutLint — Web Checkout, Digital Wallets & Agentic Commerce Readiness Linter"
            className="group flex shrink-0 items-center gap-2.5 focus:outline-none"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/icon.svg"
              alt="CheckoutLint — Web Checkout, Apple Pay, Google UCP and Stripe ACP Readiness Linter logo"
              title="CheckoutLint Protocol Readiness Linter"
              width={32}
              height={32}
              className="h-8 w-8 shrink-0 rounded-lg transition group-hover:scale-105"
            />
            <span className="whitespace-nowrap text-base font-semibold tracking-tight text-slate-50">
              {BRAND.name}
            </span>
          </Link>
          <span className="hidden shrink-0 rounded-full border border-slate-800 bg-slate-900/90 px-2 py-0.5 font-mono text-[11px] text-slate-400 xl:inline-block">
            v{BRAND.rubricVersion}
          </span>
        </div>

        <nav className="hidden items-center gap-0.5 lg:flex" aria-label="Primary navigation">
          {NAV_LINKS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="whitespace-nowrap rounded-md px-2.5 py-1.5 text-sm font-medium text-slate-300 transition hover:bg-slate-800/70 hover:text-slate-50"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="flex shrink-0 items-center gap-2">
          <Link
            href="/api-docs"
            className="hidden items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-800 bg-slate-900 px-3 py-1.5 font-mono text-xs text-slate-300 transition hover:border-slate-700 hover:text-white xl:inline-flex"
          >
            <Terminal className="h-3.5 w-3.5 text-cyan-400" />
            <span>npx {BRAND.cliPackage}</span>
          </Link>
          <Link
            href="/opt-out"
            className="shrink-0 whitespace-nowrap rounded-lg border border-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-400 transition hover:border-slate-700 hover:text-slate-200"
          >
            Opt-Out
          </Link>
        </div>
      </div>

      {/* Mobile & tablet compact nav */}
      <nav
        className="flex items-center gap-1 overflow-x-auto border-t border-slate-800/60 px-4 py-2 lg:hidden"
        aria-label="Mobile navigation"
      >
        {NAV_LINKS.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="shrink-0 rounded-md px-2.5 py-1 text-xs font-medium text-slate-300 hover:bg-slate-800/70 hover:text-white"
          >
            {item.label}
          </Link>
        ))}
      </nav>
    </header>
  );
}
