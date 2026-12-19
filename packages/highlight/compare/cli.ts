// pnpm compare [lenguaje...] [--all-themes] [--losses=N] [--theme=NOMBRE]   coincidencia con Shiki
// pnpm compare [lenguaje...] --ceiling [--all-themes] [--losses=N] [--suggest=N]   techo de los tokens
import { loadThemes, MAIN_THEMES, THEME_NAMES } from "../scripts/theme-colors.ts";
import { ceiling } from "./ceiling.ts";
import { SOLUNE_LANGS } from "./langs.ts";
import { CATEGORY_GOALS, CATEGORY_NAMES, match } from "./match.ts";
import { writeReport } from "./report.ts";
import { LANGS, loadCorpus } from "./corpus.ts";
import { suggest } from "./suggest.ts";

const args = process.argv.slice(2);
const flags = args.filter((a) => a.startsWith("--"));
let langs = args.filter((a) => !a.startsWith("--"));
const unknown = langs.filter((l) => !LANGS.includes(l));
if (unknown.length) {
  console.error(`Lenguaje sin corpus: ${unknown.join(", ")}. Disponibles: ${LANGS.join(", ")}`);
  process.exit(1);
}
/** Excepciones aceptadas en las fases 0 y 3: su techo no permite llegar a 95 %. */
const MATCH_EXCEPTIONS: Record<string, Record<string, number>> = {
  "catppuccin-mocha": { javascript: 90, typescript: 90, jsx: 90, tsx: 90, bash: 90, graphql: 90, scss: 90 },
  // one-dark-pro pone en cursiva los parámetros de Swift, con el color de función: ningún token tiene esa combinación
  "one-dark-pro": { swift: 93 },
};
/**
 * Diferencias a propósito; estos mínimos solo detectan regresiones.
 * mdx: Shiki no distingue negrita, cursiva ni títulos, y Solune los pinta como en .md.
 * sql: Shiki deja sin color true, false y lo que va dentro de ARRAY[...].
 */
const MATCH_FLOOR: Record<string, number> = { mdx: 74, sql: 92 };
const MAIN_GOAL = 98;
const OTHER_GOAL = 93;
const themes = await loadThemes(flags.includes("--all-themes") ? THEME_NAMES : MAIN_THEMES);
const showLosses = Number(flags.find((f) => f.startsWith("--losses="))?.split("=")[1] ?? 0);
const suggestions = Number(flags.find((f) => f.startsWith("--suggest="))?.split("=")[1] ?? 0);
const pct = (n: number) => n.toFixed(1).padStart(5);
let ok = true;

if (flags.includes("--ceiling")) runCeiling();
else runMatch();
process.exitCode = ok ? 0 : 1;

function runMatch() {
  const available = SOLUNE_LANGS.map((l) => l.name);
  if (!langs.length) langs = LANGS.filter((l) => available.includes(l));
  const reportTheme = flags.find((f) => f.startsWith("--theme="))?.split("=")[1] ?? "one-dark-pro";
  for (const lang of langs) {
    if (!available.includes(lang)) throw new Error(`Solune aún no tiene ${lang}`);
    if (!loadCorpus(lang).length) {
      console.log(`\n– ${lang}: sin archivos que medir`);
      continue;
    }
    const { byTheme, byCategory, misses, files } = match(lang, SOLUNE_LANGS, themes);
    const goal = (theme: string) => MATCH_FLOOR[lang] ?? MATCH_EXCEPTIONS[theme]?.[lang] ?? 95;
    const failing = MAIN_THEMES.filter((t) => byTheme.get(t)! < goal(t));
    ok &&= failing.length === 0;
    console.log(`\n${failing.length ? "✗" : "✓"} ${lang}`);
    console.log(`  ${"".padEnd(18)}total  ${CATEGORY_NAMES.join("  ")}`);
    for (const t of MAIN_THEMES) {
      const cells = CATEGORY_NAMES.map((c) => {
        const v = byCategory.get(t)!.get(c)!;
        return (pct(v) + (v < CATEGORY_GOALS[c] ? "*" : " ")).padStart(c.length);
      });
      console.log(`  ${t.padEnd(18)}${pct(byTheme.get(t)!)}  ${cells.join("  ")}`);
    }
    const others = [...byTheme].filter(([t]) => !MAIN_THEMES.includes(t)).sort((a, b) => a[1] - b[1]);
    if (others.length) console.log(`  resto: ${others.filter(([, v]) => v < 90).length} de ${others.length} bajo 90 %; peores: ${others.slice(0, 6).map(([t, v]) => `${t} ${pct(v)}`).join("  ")}`);
    for (const m of misses.slice(0, showLosses)) {
      console.log(`  ${m.share.toFixed(2)} % ${m.themes.length > 2 ? `${m.themes.length} temas` : m.themes.join(", ")}  ${m.token || "texto"} (${m.rule})  ←  ${m.scope}  [mejor: ${m.best}]\n      ${m.examples.join("\n      ")}`);
    }
    const theme = themes.find((t) => t.name === reportTheme);
    if (theme) console.log(`  reporte: ${writeReport(lang, theme, files)}`);
  }
  console.log("\n* categoría bajo su meta (98 % o 90 %)");
}

function runCeiling() {
for (const lang of langs.length ? langs : LANGS) {
  const { byTheme, losses, chars } = ceiling(lang, themes);
  const others = [...byTheme].filter(([t]) => !MAIN_THEMES.includes(t)).sort((a, b) => a[1] - b[1]);
  const failing = [...byTheme].filter(([t, v]) => v < (MAIN_THEMES.includes(t) ? MAIN_GOAL : OTHER_GOAL));
  ok &&= failing.length === 0;
  console.log(`\n${failing.length ? "✗" : "✓"} ${lang} (${chars} caracteres)`);
  console.log("  " + MAIN_THEMES.map((t) => `${t} ${pct(byTheme.get(t)!)}`).join("  "));
  if (others.length) {
    const below = others.filter(([, v]) => v < OTHER_GOAL).length;
    console.log(`  resto: ${below} de ${others.length} bajo ${OTHER_GOAL} %; peores: ${others.slice(0, 5).map(([t, v]) => `${t} ${pct(v)}`).join("  ")}`);
  }
  for (const l of losses.slice(0, showLosses)) {
    console.log(`  ${pct((100 * l.chars) / chars)} %  ${String(l.themes.length).padStart(2)} temas  ${l.token}  ${JSON.stringify(l.example)}\n            ${l.scopes}`);
  }
}
console.log(ok ? "\nMetas del techo cumplidas" : `\nMetas del techo sin cumplir (${MAIN_GOAL} % principales, ${OTHER_GOAL} % resto)`);
if (suggestions) suggest(langs.length ? langs : LANGS, themes, suggestions);
}
