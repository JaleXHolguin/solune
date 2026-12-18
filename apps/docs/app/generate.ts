// CSS de una pareja de temas: de aquí sale lo que se copia en "Crea tu tema".
import { TOKENS } from "../../../packages/highlight/src/themes/tokens.ts";

export type Mode = "light" | "dark";
export type Vars = Map<string, string>;
export interface Options {
  /** El modo que se ve si nadie elige otro. */
  main: Mode;
  classes: boolean;
  attribute: boolean;
  /** Sigue la preferencia del sistema mientras no se fuerce un modo. */
  system: boolean;
}

/** Con estas ocho basta: las demás heredan de ellas. */
export const ESSENTIAL = ["bg", "fg", "comment", "keyword", "string", "number", "function", "type"];

const long = (value: string) => (/^#[\da-f]{3,4}$/i.test(value) ? `#${[...value.slice(1)].map((c) => c + c).join("")}` : value).toLowerCase();
export const readVars = (css: string): Vars => new Map([...css.matchAll(/--sol-([\w-]+):([^;}]+)/g)].map(([, name, value]) => [name, value[0] === "#" ? long(value) : value]));

/** El nombre de la variable que de verdad pinta un token, siguiendo la herencia. */
export function source(token: string, vars: Vars): string {
  let name = token;
  while (!vars.has(name)) name = TOKENS[name]?.inherits ?? "fg";
  return name;
}
export const resolve = (token: string, vars: Vars) => vars.get(source(token, vars)) ?? "#000000";
export const essential = (vars: Vars): Vars => new Map(ESSENTIAL.map((name) => [name, resolve(name, vars)]));

/** Lo que solo define uno de los dos se anula en el otro para que no se filtre. */
const fill = (vars: Vars, other: Vars): Vars => new Map([...vars, ...[...other.keys()].filter((name) => !vars.has(name)).map((name): [string, string] => [name, "initial"])]);

export function pairCss(themes: Record<Mode, Vars>, { main, classes, attribute, system }: Options): string {
  const other: Mode = main === "light" ? "dark" : "light";
  const picks = (mode: Mode) => [...(classes ? [`.${mode}`] : []), ...(attribute ? [`[data-theme="${mode}"]`] : [])];
  const body = (mode: Mode, pad: string) => [`color-scheme: ${mode};`, ...[...fill(themes[mode], themes[mode === "light" ? "dark" : "light"])].map(([name, value]) => `--sol-${name}: ${value};`)].map((line) => `${pad}${line}\n`).join("");
  const rule = (selectors: string[], mode: Mode) => `${selectors.join(",\n")} {\n${body(mode, "  ")}}\n`;
  // El modo principal va primero: los dos selectores pesan lo mismo y gana el último
  let css = rule([":root", ...picks(main)], main);
  if (picks(other).length) css += `\n${rule(picks(other), other)}`;
  if (system) {
    const free = picks(main).length ? `:root:not(${picks(main).join(", ")})` : ":root";
    css += `\n@media (prefers-color-scheme: ${other}) {\n  ${free} {\n${body(other, "    ")}  }\n}\n`;
  }
  return css;
}

/** La variante `dark:` de Tailwind, con las mismas condiciones que eligen el tema. */
function darkVariant({ main, classes, attribute, system }: Options): string {
  const inside = (mode: Mode) => [...(classes ? [`.${mode}`, `.${mode} *`] : []), ...(attribute ? [`[data-theme="${mode}"]`, `[data-theme="${mode}"] *`] : [])].join(", ");
  // Sin clases ni atributo, la variante de serie ya sigue al sistema
  if (!classes && !attribute) return "";
  if (system) {
    return `@custom-variant dark {
  &:where(${inside("dark")}) {
    @slot;
  }
  @media (prefers-color-scheme: dark) {
    &:where(:not(${inside("light")})) {
      @slot;
    }
  }
}\n\n`;
  }
  return `@custom-variant dark (&:where(${main === "light" ? inside("dark") : `:not(${inside("light")})`}));\n\n`;
}

/** Lo mismo para Tailwind v4: además crea utilidades como `bg-sol-bg` y `text-sol-keyword`. */
export function tailwindCss(themes: Record<Mode, Vars>, options: Options): string {
  // `inline` hace que cada utilidad lea la variable del modo activo
  const colors = ESSENTIAL.map((name) => `  --color-sol-${name}: var(--sol-${name});\n`).join("");
  return `${darkVariant(options)}@theme inline {\n${colors}}\n\n${pairCss(themes, options)}`;
}

const linear = (hex: string, at: number) => {
  const c = parseInt(hex.slice(at, at + 2), 16) / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};
const luminance = (hex: string) => 0.2126 * linear(hex, 1) + 0.7152 * linear(hex, 3) + 0.0722 * linear(hex, 5);
/** Contraste WCAG, de 1 a 21. */
export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}
