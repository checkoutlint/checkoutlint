import { execSync } from "node:child_process";
import path from "node:path";

/**
 * Inspect Pro / Agency / Enterprise early-access leads captured via `checkoutlint.dev/pricing`
 * in remote Cloudflare D1 (`interest_leads`).
 */
interface LeadRow {
  created_at: string;
  plan_tier: string;
  work_email: string;
  primary_domain: string | null;
  notes: string | null;
}

const workerDir = path.resolve("apps/scanner-worker");
const sql =
  "SELECT created_at, plan_tier, work_email, primary_domain, notes FROM interest_leads ORDER BY created_at DESC LIMIT 100;";

const raw = execSync(
  `npx wrangler d1 execute checkoutlint-db --remote --json --command "${sql}"`,
  { cwd: workerDir, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }
);

const parsed = JSON.parse(raw) as Array<{ results?: LeadRow[] }>;
const rows = parsed[0]?.results ?? [];

if (rows.length === 0) {
  console.log("No interest leads recorded yet in remote D1 (interest_leads).");
  process.exit(0);
}

console.log(`\nCheckoutLint Pricing Leads (${rows.length} total):\n`);
for (const row of rows) {
  const domain = row.primary_domain ? ` · ${row.primary_domain}` : "";
  const note = row.notes ? ` | ${row.notes.slice(0, 80)}` : "";
  console.log(`- [${row.created_at}] (${row.plan_tier.padEnd(11)}) ${row.work_email}${domain}${note}`);
}
console.log("");
