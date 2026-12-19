import { runDomainScan } from "../packages/scanner-core/src/index.js";

const domain = process.argv[2] ?? "stripe.com";

async function main() {
  console.log(`\n[CheckoutLint] Live Smoke Scan: ${domain}`);
  const result = await runDomainScan(domain, {
    mode: "on_demand",
    onProgress: (ev) => {
      console.log(`  [${ev.timestampMs}ms] (${ev.completedProbes}/${ev.maxProbes}) ${ev.message}`);
    },
  });

  console.log("\n=== SUMMARY ===");
  console.log(`Canonical URL : ${result.canonicalUrl}`);
  console.log(`WAF Active    : ${result.wafActive}`);
  console.log(`Duration      : ${result.durationMs} ms | Wire: ${(result.totalBytesTransferred / 1024).toFixed(1)} KB | Probes: ${result.probes.length}`);
  console.log(`Combined      : ${result.scores.combined ?? "N/A"} (${result.scores.combinedGrade}) — ${result.scores.readinessLabel}`);
  console.log(`Track A (65%) : ${result.scores.trackA.score ?? "N/A"}/100 (${result.scores.trackA.grade}) — ${result.scores.trackA.label}`);
  console.log(`Track B (35%) : ${result.scores.trackB.score ?? "N/A"}/100 (${result.scores.trackB.grade}) — ${result.scores.trackB.label}`);
  console.log(`Platform/CDN  : ${result.signals.detectedPlatform} / ${result.signals.cdnOrWaf}`);
  console.log("\n=== CHECKS ===");
  for (const c of result.checks) {
    console.log(`  [${c.status.toUpperCase().padEnd(24)}] (${String(c.score).padStart(2)}/${String(c.maxScore).padStart(2)}) ${c.id}: ${c.summary}`);
  }
}

main().catch((err) => {
  console.error("Scan failed:", err);
  process.exit(1);
});
