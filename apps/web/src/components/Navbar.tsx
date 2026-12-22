"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BRAND } from "@checkoutlint/shared";
import { Menu, Terminal, User, X } from "lucide-react";

const DESKTOP_NAV_LINKS = [
  { href: "/leaderboard", label: "Leaderboard" },
  { href: "/compare", label: "Compare" },
  { href: "/protocols", label: "Protocols" },
  { href: "/fixes", label: "Fixes" },
  { href: "/methodology", label: "Methodology" },
  { href: "/api-docs", label: "API / CLI" },
];

const MOBILE_DRAWER_LINKS = [
  ...DESKTOP_NAV_LINKS,
  { href: "/pricing", label: "Pricing" },
];

export function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileOpen]);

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
          {DESKTOP_NAV_LINKS.map((item) => (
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
          {/* Single always-visible Pricing link across desktop & mobile (0 hidden desktop anchors) */}
          <Link
            href="/pricing"
            className="inline-flex shrink-0 whitespace-nowrap rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-2.5 py-1.5 text-xs font-semibold text-cyan-300 transition hover:bg-cyan-500/20 lg:border-transparent lg:bg-transparent lg:px-2.5 lg:text-sm lg:font-medium lg:text-slate-300 lg:hover:bg-slate-800/70 lg:hover:text-slate-50"
          >
            Pricing
          </Link>

          <a
            href={BRAND.githubUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="CheckoutLint MIT Open-Source Repository on GitHub"
            className="hidden items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-300 transition hover:border-slate-700 hover:text-white lg:inline-flex"
          >
            <svg viewBox="0 0 16 16" aria-hidden="true" className="h-3.5 w-3.5 fill-current">
              <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" />
            </svg>
            <span className="hidden xl:inline">GitHub</span>
          </a>

          <Link
            href="/api-docs"
            className="hidden items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-800 bg-slate-900 px-3 py-1.5 font-mono text-xs text-slate-300 transition hover:border-slate-700 hover:text-white xl:inline-flex"
          >
            <Terminal className="h-3.5 w-3.5 text-cyan-400" />
            <span>npx {BRAND.cliPackage}</span>
          </Link>

          {/* Desktop Sign In / Monitor CTA */}
          <Link
            href="/login"
            className="hidden shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-cyan-500 px-3 py-1.5 text-xs font-semibold text-slate-950 transition hover:bg-cyan-400 lg:inline-flex"
          >
            <User className="h-3.5 w-3.5" />
            <span>Monitor App</span>
          </Link>

          {/* Mobile Hamburger Drawer Button */}
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label="Toggle navigation menu"
            aria-expanded={mobileOpen}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-800 bg-slate-900 text-slate-300 transition hover:border-slate-700 hover:text-white lg:hidden"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Responsive Mobile Menu Drawer (only mounts links in DOM when open — zero hidden desktop links!) */}
      {mobileOpen && (
        <nav
          className="border-t border-slate-800 bg-[#0B1120] px-4 py-4 lg:hidden"
          aria-label="Mobile navigation drawer"
        >
          <div className="flex flex-col gap-1">
            {MOBILE_DRAWER_LINKS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="rounded-lg px-3 py-2 text-sm font-medium text-slate-200 transition hover:bg-slate-800/80 hover:text-cyan-300"
              >
                {item.label}
              </Link>
            ))}
            <div className="my-2 border-t border-slate-800" />
            <Link
              href="/login"
              onClick={() => setMobileOpen(false)}
              className="rounded-lg bg-cyan-500 px-3 py-2 text-center text-sm font-semibold text-slate-950 transition hover:bg-cyan-400"
            >
              Sign In / Pro Monitor App
            </Link>
            <div className="mt-1 flex items-center justify-between px-1 pt-1 text-xs text-slate-400">
              <a
                href={BRAND.githubUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setMobileOpen(false)}
                className="hover:text-cyan-300"
              >
                GitHub (MIT)
              </a>
              <Link
                href="/support"
                onClick={() => setMobileOpen(false)}
                className="hover:text-cyan-300"
              >
                Support
              </Link>
              <Link
                href="/opt-out"
                onClick={() => setMobileOpen(false)}
                className="hover:text-cyan-300"
              >
                Domain Opt-Out
              </Link>
            </div>
          </div>
        </nav>
      )}
    </header>
  );
}
