// Genera el CSS de los temas. Funciones puras: no leen ni escriben archivos.
import type { Style, ThemeColors } from "../../scripts/theme-colors.ts";
import { TOKENS } from "./tokens.ts";

/** Estilo de fuente que tiene un token si el tema no dice nada. */
const defaultItalic = (token: string) => token === "italic";
const defaultBold = (token: string) => token === "bold";

/** `var()` anidados desde el token hasta `--sol-fg`. */
export function colorChain(token: string): string {
  const chain: string[] = [];
  let t: string | null = token;
  while (t && t !== "fg") {
    chain.push(t);
    t = TOKENS[t].inherits;
  }
  chain.push("fg");
  return chain.reduceRight((inner, name) => `var(--sol-${name}${inner && `, ${inner}`})`, "");
}

export function baseCss(): string {
  const rules = Object.keys(TOKENS).map(
    (t) =>
      `.sol-${t} { color: ${colorChain(t)}; ` +
      `font-style: var(--sol-${t}-style, ${defaultItalic(t) ? "italic" : "normal"}); ` +
      `font-weight: var(--sol-${t}-weight, ${defaultBold(t) ? "bold" : "normal"}); }`,
  );
  return `/* Generado por scripts/build-themes.ts. No editar a mano. */
.sol {
  margin: 0;
  overflow-x: auto;
  padding: var(--sol-padding, 1rem);
  border-radius: var(--sol-radius, 0.5rem);
  background: var(--sol-bg);
  color: var(--sol-fg);
  font-family: var(--sol-font, ui-monospace, SFMono-Regular, Menlo, Consolas, monospace);
  font-size: var(--sol-font-size, 0.875rem);
  line-height: var(--sol-line-height, 1.6);
  tab-size: 2;
}
.sol code { font: inherit; }
.sol-line { display: inline-block; min-width: 100%; }
.sol-line-on { background: var(--sol-line-highlight, color-mix(in srgb, var(--sol-fg) 10%, transparent)); }
.sol-line[data-line]::before {
  content: attr(data-line);
  display: inline-block;
  width: 3ch;
  margin-right: 2ch;
  text-align: right;
  color: var(--sol-line-number, var(--sol-comment));
}
.sol ::selection { background: var(--sol-selection, Highlight); }
${rules.join("\n")}
`;
}

const isColor = (v: string | undefined): v is string => /^#([\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/i.test(v ?? "");

/** Variables de un tema, sin las que ya valdrían lo mismo por herencia. */
export function themeVars(theme: ThemeColors): Map<string, string> {
  const vars = new Map([["--sol-bg", theme.bg], ["--sol-fg", theme.fg]]);
  for (const [token, def] of Object.entries(TOKENS)) {
    const style: Style = theme.tokens[token];
    if (def.inherits === null || style.color !== theme.tokens[def.inherits].color) vars.set(`--sol-${token}`, style.color);
    if (style.italic !== defaultItalic(token)) vars.set(`--sol-${token}-style`, style.italic ? "italic" : "normal");
    if (style.bold !== defaultBold(token)) vars.set(`--sol-${token}-weight`, style.bold ? "bold" : "normal");
  }
  const ui = {
    "--sol-line-number": theme.ui["editorLineNumber.foreground"],
    "--sol-line-highlight": theme.ui["editor.lineHighlightBackground"],
    "--sol-selection": theme.ui["editor.selectionBackground"],
  };
  for (const [name, value] of Object.entries(ui)) if (isColor(value)) vars.set(name, value.toLowerCase());
  for (const [name, value] of vars) {
    if (!isColor(value) && !/-(style|weight)$/.test(name)) throw new Error(`${theme.name}: ${name} no es un color: ${value}`);
  }
  return vars;
}

/** Junta las variables que valen lo mismo: el orden no cambia nada y el CSS se comprime mejor. */
function grouped(vars: Map<string, string>): [string, string][] {
  const order = [...new Set(vars.values())];
  return [...vars].sort(([a, x], [b, y]) => order.indexOf(x) - order.indexOf(y) || (a < b ? -1 : 1));
}

const block = (selector: string, vars: Map<string, string>, scheme: string) =>
  `${selector}{color-scheme:${scheme};${grouped(vars).map(([k, v]) => `${k}:${v}`).join(";")}}`;

export const themeCss = (theme: ThemeColors) => block(".sol", themeVars(theme), theme.type) + "\n";

export function pairCss(light: ThemeColors, dark: ThemeColors): string {
  const l = themeVars(light);
  const d = themeVars(dark);
  // Lo que solo define uno de los dos se anula en el otro para que no se filtre.
  for (const name of d.keys()) if (!l.has(name)) l.set(name, "initial");
  for (const name of l.keys()) if (!d.has(name)) d.set(name, "initial");
  return [
    block(".sol", l, "light"),
    `@media (prefers-color-scheme:dark){${block(".sol", d, "dark")}}`,
    block(".light .sol", l, "light"),
    block(".dark .sol", d, "dark"),
  ].join("\n") + "\n";
}
