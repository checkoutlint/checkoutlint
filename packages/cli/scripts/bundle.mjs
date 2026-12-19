import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const pkgRoot = path.resolve(__dirname, "..");
const distDir = path.join(pkgRoot, "dist");

fs.rmSync(distDir, { recursive: true, force: true });
fs.mkdirSync(distDir, { recursive: true });

await build({
  entryPoints: [path.join(pkgRoot, "src/bin.ts")],
  outfile: path.join(distDir, "bin.js"),
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node18",
  sourcemap: false,
  minify: false,
  legalComments: "inline",
});

await build({
  entryPoints: [path.join(pkgRoot, "src/index.ts")],
  outfile: path.join(distDir, "index.js"),
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node18",
  sourcemap: false,
  minify: false,
  legalComments: "inline",
});

// Ensure executable bit on POSIX systems
const binFile = path.join(distDir, "bin.js");
try {
  fs.chmodSync(binFile, 0o755);
} catch {
  // Windows ignores POSIX chmod bits; npm pack normalizes bin permissions automatically
}

const binSizeKb = (fs.statSync(binFile).size / 1024).toFixed(1);
console.log(`Bundled zero-dependency CLI -> dist/bin.js (${binSizeKb} KB) & dist/index.js`);
