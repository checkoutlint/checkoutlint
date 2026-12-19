import type { Metadata } from "next";
import { BRAND } from "@checkoutlint/shared";
import { BadgeBuilder } from "@/components/BadgeBuilder";

export const metadata: Metadata = {
  title: "Embeddable SVG Readiness Badges",
  description: `Generate live SVG checkout and agentic protocol readiness badges for README files, developer portals, and engineering status pages with Google-compliant rel="noopener nofollow" embed snippets.`,
};

export default function BadgesPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
      <div className="border-b border-slate-800 pb-6">
        <span className="font-mono text-xs uppercase tracking-wider text-cyan-400">
          Dynamic Vector Badges · Zero Third-Party Logos
        </span>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-50">
          Live {BRAND.name} SVG Readiness Badges
        </h1>
        <p className="mt-2 text-sm text-slate-400">
          Display your live Rubric v{BRAND.rubricVersion} Combined, Track A (Checkout), or Track B
          (Agentic) score cleanly in GitHub READMEs or status pages. Default HTML snippets include{" "}
          <code className="font-mono text-slate-200">rel=&quot;noopener nofollow&quot;</code>.
        </p>
      </div>

      <div className="mt-8">
        <BadgeBuilder />
      </div>
    </div>
  );
}
