// pnpm build: deja en dist/ lo que se publica: JavaScript, tipos y CSS.
import { execFileSync } from "node:child_process";
import { cpSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = join(import.meta.dirname, "..");
const DIST = join(ROOT, "dist");

rmSync(DIST, { recursive: true, force: true });
execFileSync(process.execPath, [join(ROOT, "node_modules/typescript/bin/tsc"), "-p", join(ROOT, "tsconfig.build.json")], { stdio: "inherit" });

// tsc reescribe los import del JavaScript, pero no los de los tipos
for (const file of readdirSync(DIST, { recursive: true, encoding: "utf8" }).filter((f) => f.endsWith(".d.ts"))) {
  const path = join(DIST, file);
  writeFileSync(path, readFileSync(path, "utf8").replace(/((?:from |import\()["']\.[^"']+)\.ts(["'])/g, "$1.js$2"));
}
cpSync(join(ROOT, "css"), join(DIST, "css"), { recursive: true });
cpSync(join(ROOT, "NOTICE"), join(DIST, "css/NOTICE"));
console.log(`dist: ${readdirSync(DIST, { recursive: true }).length} archivos`);
