// Reporte visual lado a lado: Solune a la izquierda, Shiki a la derecha.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { sameStyle, type Style, type ThemeColors } from "../scripts/theme-colors.ts";
import { ROOT } from "./corpus.ts";
import type { FileResult, Segment } from "./match.ts";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
const css = (s: Style) => `color:${s.color}${s.italic ? ";font-style:italic" : ""}${s.bold ? ";font-weight:bold" : ""}`;

export function writeReport(lang: string, theme: ThemeColors, files: FileResult[]): string {
  const missed = (s: Segment) => s.text.trim() !== "" && !sameStyle(theme.tokens[s.token || "fg"], theme.resolve(s.scopes));
  const count = (f: FileResult) => f.lines.flat().reduce((n, s) => (missed(s) ? n + s.text.trim().length : n), 0);
  const side = (f: FileResult, style: (s: Segment) => Style) =>
    f.lines.map((l) => l.map((s) =>
      `<span style="${css(style(s))}"${missed(s) ? ` class="x" title="${esc(`${s.token || "texto"} (${s.rule})\n${s.scopes.replaceAll(" ", "\n")}`)}"` : ""}>${esc(s.text)}</span>`).join("")).join("\n");
  const body = files.map((f) => ({ f, n: count(f) })).sort((a, b) => b.n - a.n).slice(0, 25).map(({ f, n }) =>
    `<h2>${esc(f.file)} <small>${n} caracteres distintos</small></h2><div class="row"><pre>${side(f, (s) => theme.tokens[s.token || "fg"])}</pre><pre>${side(f, (s) => theme.resolve(s.scopes))}</pre></div>`);
  const html = `<!doctype html><meta charset="utf-8"><title>${lang} · ${theme.name}</title>
<style>body{background:${theme.bg};color:${theme.fg};font-family:system-ui;margin:1rem}small{opacity:.6;font-weight:normal}
h2{font-size:1rem}.row{display:grid;grid-template-columns:1fr 1fr;gap:1rem}pre{overflow:auto;font-size:12px;line-height:1.5;margin:0}.x{outline:1px solid #f0f}</style>
<h1>${lang} · ${theme.name}</h1><p>Izquierda: Solune. Derecha: Shiki. Los recuadros marcan diferencias; el título emergente muestra la regla y los scopes.</p>${body.join("\n")}`;
  const dir = join(ROOT, "compare/report");
  mkdirSync(dir, { recursive: true });
  const path = join(dir, `${lang}-${theme.name}.html`);
  writeFileSync(path, html);
  return path;
}
