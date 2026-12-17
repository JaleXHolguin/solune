// pnpm themes:build: base.css, un CSS por tema de Shiki y las parejas claro/oscuro.
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import { themes as metadata } from "tm-themes";
import { baseCss, pairCss, themeCss } from "../src/themes/css.ts";
import { loadThemes, THEME_NAMES } from "./theme-colors.ts";

export const PAIRS: Record<string, [light: string, dark: string]> = {
  ayu: ["ayu-light", "ayu-dark"],
  catppuccin: ["catppuccin-latte", "catppuccin-mocha"],
  everforest: ["everforest-light", "everforest-dark"],
  github: ["github-light", "github-dark"],
  "github-default": ["github-light-default", "github-dark-default"],
  "github-high-contrast": ["github-light-high-contrast", "github-dark-high-contrast"],
  gruvbox: ["gruvbox-light-medium", "gruvbox-dark-medium"],
  kanagawa: ["kanagawa-lotus", "kanagawa-wave"],
  "material-theme": ["material-theme-lighter", "material-theme"],
  min: ["min-light", "min-dark"],
  "night-owl": ["night-owl-light", "night-owl"],
  one: ["one-light", "one-dark-pro"],
  plus: ["light-plus", "dark-plus"],
  "rose-pine": ["rose-pine-dawn", "rose-pine"],
  slack: ["slack-ochin", "slack-dark"],
  solarized: ["solarized-light", "solarized-dark"],
  vitesse: ["vitesse-light", "vitesse-dark"],
};

const ROOT = join(import.meta.dirname, "..");
const OUT = join(ROOT, "css");
const LIMIT = { theme: 1024, pair: 2048 };

const themes = new Map((await loadThemes(THEME_NAMES)).map((t) => [t.name, t]));
rmSync(OUT, { recursive: true, force: true });
mkdirSync(join(OUT, "themes/pairs"), { recursive: true });

const worst = { theme: 0, pair: 0 };
const errors: string[] = [];
function emit(kind: "theme" | "pair", path: string, css: string) {
  const size = gzipSync(css).length;
  worst[kind] = Math.max(worst[kind], size);
  if (size >= LIMIT[kind]) errors.push(`${path}: ${size} B gzip (límite ${LIMIT[kind]})`);
  writeFileSync(join(OUT, path), css);
}

writeFileSync(join(OUT, "base.css"), baseCss());
for (const theme of themes.values()) emit("theme", `themes/${theme.name}.css`, themeCss(theme));
for (const [name, [light, dark]] of Object.entries(PAIRS)) {
  emit("pair", `themes/pairs/${name}.css`, pairCss(themes.get(light)!, themes.get(dark)!));
}

// Avisos de licencia de los temas incluidos, tal como los publica tm-themes.
const notice = readFileSync(new URL("NOTICE", import.meta.resolve("tm-themes")), "utf8").split(/^={20,}$/m);
const kept = notice.filter((section) => {
  const files = /^Files:\s+(.+)$/m.exec(section)?.[1].split(/,\s*/) ?? [];
  return !files.length || files.some((f) => themes.has(f.replace(".json", "")));
});
writeFileSync(join(ROOT, "NOTICE"), kept.join("=".repeat(105)));

console.log(`${themes.size} temas (máx. ${worst.theme} B gzip), ${Object.keys(PAIRS).length} parejas (máx. ${worst.pair} B), base.css ${gzipSync(baseCss()).length} B`);
const copyleft = metadata.filter((t) => themes.has(t.name) && !/^(MIT|Apache-2\.0|BSD|ISC)/.test(t.license ?? ""));
for (const t of copyleft) errors.push(`${t.name}: licencia no permisiva (${t.license})`);
if (errors.length) {
  console.error(errors.join("\n"));
  process.exitCode = 1;
}
