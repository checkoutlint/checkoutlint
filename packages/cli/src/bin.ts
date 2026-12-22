#!/usr/bin/env node
import { runDomainScan } from "@checkoutlint/scanner-core";
import { BRAND } from "@checkoutlint/shared";
import {
  evaluateCiGates,
  formatAgentPrompt,
  formatMarkdownReport,
  formatTerminalReport,
  getHelpText,
  parseCliArgs,
} from "./index.js";

async function main(): Promise<void> {
  const parsed = parseCliArgs(process.argv.slice(2));

  if (parsed.command === "help") {
    console.log(getHelpText());
    process.exit(0);
  }

  if (parsed.command === "version") {
    console.log(`${BRAND.cliPackage} 0.2.0 (Rubric v${BRAND.rubricVersion})`);
    process.exit(0);
  }

  if (!parsed.target) {
    console.error("Error: Provide a storefront domain or HTTPS URL.");
    process.exit(2);
  }

  try {
    const result = await runDomainScan(parsed.target, { mode: "on_demand" });

    if (parsed.command === "prompt") {
      console.log(formatAgentPrompt(result));
      process.exit(0);
    }

    const gate = evaluateCiGates(result, parsed);

    if (parsed.json) {
      console.log(JSON.stringify(result, null, 2));
    } else if (parsed.markdown) {
      console.log(formatMarkdownReport(result, gate));
    } else {
      const useColor = !parsed.noColor && Boolean(process.stdout.isTTY);
      console.log(formatTerminalReport(result, gate, useColor));
    }

    process.exit(gate.exitCode);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`[${BRAND.name}] Scan halted: ${message}`);
    process.exit(2);
  }
}

void main();
