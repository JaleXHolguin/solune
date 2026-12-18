// pnpm bench [--runs=N] [--env=node,chrome,firefox,webkit]
// pnpm bench --size   solo actualiza el peso de cada paquete en results.json
// Solune contra Shiki, highlight.js y Prism. Cada medida usa un proceso o una página nuevos.
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import { type Browser, chromium, firefox, webkit } from "playwright-core";
import { rolldown } from "rolldown";
import { loadCorpus, ROOT } from "../compare/corpus.ts";
import type { BenchLang, Block, Run, Task } from "./shared.ts";

const option = (name: string) => process.argv.find((a) => a.startsWith(`--${name}=`))?.split("=")[1];
const RUNS = Number(option("runs") ?? 9);
const LIBS = ["solune", "shiki", "highlightjs", "prism"] as const;
const BROWSERS = {
  chrome: () => chromium.launch({ channel: "chrome" }),
  // Sin esto, Firefox redondea el reloj a 1 ms
  firefox: () => firefox.launch({ firefoxUserPrefs: { "privacy.reduceTimerPrecision": false } }),
  // El motor de Safari; el Safari real solo existe en macOS
  webkit: () => webkit.launch(),
};
const ENVS = (option("env") ?? "node,chrome,firefox,webkit").split(",");
/** Cuántas veces más rápido que Shiki tiene que ser. */
const GOALS: Record<string, number> = { first: 10, hot: 2, docs: 5 };

// ---- Código real del corpus, siempre el mismo ----
function block(lang: BenchLang, lines: number, skip: number): Block {
  const files = loadCorpus(lang).filter((f) => f.code.split("\n").length >= lines);
  const { code } = files[skip % files.length];
  return { lang, code: code.split("\n").slice(0, lines).join("\n") };
}
const tsx = [block("tsx", 200, 0)];
const DOCS: [BenchLang, number, number][] = [["tsx", 7, 90], ["typescript", 4, 60], ["bash", 4, 20], ["css", 2, 50], ["json", 2, 30], ["html", 1, 60]];
const docs = DOCS.flatMap(([lang, count, lines]) => Array.from({ length: count }, (_, i) => block(lang, lines, i)));
const TASKS: Record<string, Task> = {
  first: { kind: "cold", blocks: tsx },
  hot: { kind: "hot", blocks: tsx },
  docs: { kind: "cold", blocks: docs },
};
const NAMES: Record<string, string> = { first: "Primera llamada, tsx", hot: "Caliente, tsx", docs: `Página de docs, ${docs.length} bloques` };

// ---- Un paquete por librería, como llegaría a producción ----
const dir = mkdtempSync(join(tmpdir(), "solune-bench-"));
const bundles = new Map<string, string>();
for (const lib of LIBS) {
  const bundle = await rolldown({
    input: join(ROOT, `bench/libs/${lib}.ts`),
    transform: { define: { "process.env.NODE_ENV": '"production"' } },
    logLevel: "silent",
  });
  const { output } = await bundle.generate({ format: "iife", minify: true });
  bundles.set(lib, output[0].code);
  writeFileSync(join(dir, `${lib}.js`), output[0].code);
}
/** Peso en KB (gzip) de cada librería con los mismos seis lenguajes. */
const size = Object.fromEntries(LIBS.map((l) => [l, gzipSync(bundles.get(l)!).length / 1024]));
const RESULTS = join(ROOT, "bench/results.json");
if (process.argv.includes("--size")) {
  writeFileSync(RESULTS, `${JSON.stringify({ ...JSON.parse(readFileSync(RESULTS, "utf8")), size }, null, 2)}\n`);
  rmSync(dir, { recursive: true });
  console.log(size);
  process.exit(0);
}
for (const [name, task] of Object.entries(TASKS)) writeFileSync(join(dir, `${name}.json`), JSON.stringify(task));

const inNode = (lib: string, task: string) =>
  JSON.parse(execFileSync(process.execPath, [join(ROOT, "bench/node.ts"), join(dir, `${lib}.js`), join(dir, `${task}.json`)], { encoding: "utf8" })) as ReturnType<Run>;

async function inBrowser(browser: Browser, lib: string, task: string): Promise<ReturnType<Run>> {
  const context = await browser.newContext();
  try {
    const page = await context.newPage();
    await page.addScriptTag({ content: bundles.get(lib)! });
    return await page.evaluate((t) => (globalThis as unknown as { benchRun: Run }).benchRun(t), TASKS[task]);
  } finally {
    await context.close();
  }
}

const median = (list: number[]) => list.sort((a, b) => a - b)[Math.floor(list.length / 2)];
const results: Record<string, Record<string, Record<string, number>>> = {};
const versions: Record<string, string> = {};
for (const env of ENVS) {
  const browser = env === "node" ? null : await BROWSERS[env as keyof typeof BROWSERS]();
  versions[env] = browser ? browser.version() : process.version;
  results[env] = {};
  for (const task of Object.keys(TASKS)) {
    const times = Object.fromEntries(LIBS.map((l) => [l, [] as number[]]));
    // Se alternan las librerías, para que un bajón del equipo no perjudique a una sola
    for (let i = 0; i < RUNS; i++) {
      for (const lib of LIBS) {
        const { ms, chars } = browser ? await inBrowser(browser, lib, task) : inNode(lib, task);
        if (!chars) throw new Error(`${lib} no resaltó nada en ${env}`);
        times[lib].push(ms);
      }
    }
    results[env][task] = Object.fromEntries(LIBS.map((l) => [l, median(times[l])]));
    console.error(`${env} ${task} listo`);
  }
  await browser?.close();
}
rmSync(dir, { recursive: true });

// ---- Tabla ----
const num = (n: number) => n.toFixed(n < 10 ? 1 : 0).replace(".", ",");
let ok = true;
const lines: string[] = [];
for (const task of Object.keys(TASKS)) {
  lines.push(`**${NAMES[task]}** (${TASKS[task].blocks.reduce((n, b) => n + b.code.split("\n").length, 0)} líneas, en ms)`, "", "| Entorno | Solune | Shiki | highlight.js | Prism | Frente a Shiki |", "|---|---|---|---|---|---|");
  for (const env of ENVS) {
    const r = results[env][task];
    const ratio = r.shiki / r.solune;
    const pass = ratio >= GOALS[task];
    ok &&= pass;
    lines.push(`| ${env} ${versions[env].replace(/^v/, "")} | ${LIBS.map((l) => num(r[l])).join(" | ")} | ${num(ratio)}×${pass ? "" : ` ✗ (meta ${GOALS[task]}×)`} |`);
  }
  lines.push("");
}
lines.push(`Mediana de ${RUNS} corridas.`);
const report = lines.join("\n");
console.log(report);
writeFileSync(RESULTS, `${JSON.stringify({ runs: RUNS, versions, results, size }, null, 2)}\n`);
process.exitCode = ok ? 0 : 1;
