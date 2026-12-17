// pnpm size: tamaño gzip del motor y de cada lenguaje, como llegan al navegador.
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import { rolldown } from "rolldown";

const ROOT = join(import.meta.dirname, "..");
const LANGS = join(ROOT, "src/langs");
const KB = 1024;

async function size(input: string, external: string[] = []): Promise<number> {
  const bundle = await rolldown({
    input,
    external: (id) => external.some((e) => id.endsWith(e)),
    transform: { define: { "process.env.NODE_ENV": '"production"' } },
    logLevel: "silent",
  });
  const { output } = await bundle.generate({ format: "esm", minify: true });
  return gzipSync(output[0].code, { level: 9 }).length;
}

let ok = true;
const report = (name: string, bytes: number, limit: number, note = "") => {
  ok &&= bytes <= limit;
  console.log(`${bytes <= limit ? "✓" : "✗"} ${name.padEnd(12)} ${(bytes / KB).toFixed(2).padStart(5)} KB  (límite ${limit / KB} KB)${note}`);
};

report("motor", await size(join(ROOT, "src/core/index.ts")), 5 * KB);
const files = readdirSync(LANGS).filter((f) => f !== "jsx-states.ts" && f !== "shared.ts");
let sum = 0;
for (const f of files) {
  // Lo que suma cada lenguaje, sin repetir aquel que extiende
  const own = await size(join(LANGS, f), files.filter((o) => o !== f).map((o) => `/${o}`));
  sum += own;
  const total = await size(join(LANGS, f));
  report(f.replace(".ts", ""), own, 6 * KB, total > own + 100 ? `  con los que extiende: ${(total / KB).toFixed(2)} KB` : "");
}
console.log(`  promedio     ${(sum / files.length / KB).toFixed(2)} KB  (meta 2 KB)`);
process.exitCode = ok ? 0 : 1;
