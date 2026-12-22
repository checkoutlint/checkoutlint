import fs from "node:fs";
import path from "node:path";

/**
 * CI Legal Copy Guardrail (Legal Spec 01 §2.2):
 * Fails immediately if ANY banned subjective/defamatory term appears inside UI or scanner report copy.
 */
const BANNED_WORDS = [
  "scam",
  "scammer",
  "fraud",
  "broken",
  "unsafe",
  "insecure",
  "vulnerable",
  "negligent",
  "illegal",
  "non-compliant",
  "wall of shame",
  "terrible",
  "awful",
  "trash",
];

const ROOTS = [
  path.resolve("packages/scanner-core/src/checks"),
  path.resolve("packages/scanner-core/src/scoring"),
  path.resolve("packages/cli/src"),
  path.resolve("apps/scanner-worker/src/handlers"),
  path.resolve("apps/web/src"),
];

const violations = [];

function walk(dir) {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "__tests__" || entry.name === "node_modules") continue;
      walk(full);
    } else if (/\.(ts|tsx|js|jsx)$/.test(entry.name)) {
      const content = fs.readFileSync(full, "utf8");
      // Strip single-line & block comments so engineering notes don't false-trigger; check string literals
      const stringMatches = content.match(/(["'`])(?:\\.|(?!\1)[^\\])*\1/g) ?? [];
      for (const literal of stringMatches) {
        // Ignore literal W3C Content-Security-Policy directive keywords ('unsafe-inline', 'unsafe-eval')
        const lower = literal
          .toLowerCase()
          .replace(/'unsafe-(inline|eval|hashes)'/g, "");
        for (const banned of BANNED_WORDS) {
          const re = new RegExp(`\\b${banned.replace(/\s+/g, "\\s+")}\\b`, "i");
          if (re.test(lower)) {
            violations.push({ file: path.relative(process.cwd(), full), banned, snippet: literal.slice(0, 120) });
          }
        }
      }
    }
  }
}

for (const root of ROOTS) walk(root);

if (violations.length > 0) {
  console.error("LEGAL COPY LINT FAILED — Banned subjective words found in output strings:");
  for (const v of violations) {
    console.error(`  - [${v.banned}] in ${v.file}: ${v.snippet}`);
  }
  process.exit(1);
}

console.log("LEGAL COPY LINT PASSED — Zero banned subjective/defamatory words in UI/scanner strings.");
