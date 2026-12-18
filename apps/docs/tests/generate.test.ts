import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { contrast, essential, pairCss, readVars, source, tailwindCss } from "../app/generate.ts";

const read = (name: string) => readVars(readFileSync(new URL(`../../../packages/highlight/css/themes/${name}.css`, import.meta.url), "utf8"));
const light = read("github-light");
const dark = read("catppuccin-mocha");
const all = { main: "light", classes: true, attribute: true, system: false } as const;

test("el modo principal va primero, para que .dark gane en el mismo elemento", () => {
  const css = pairCss({ light, dark }, all);
  expect(css).toMatch(/^:root,\n\.light,\n\[data-theme="light"\] \{\n {2}color-scheme: light;\n {2}--sol-bg: #ffffff;/);
  expect(css.indexOf(".light")).toBeLessThan(css.indexOf('.dark,\n[data-theme="dark"] {'));
  expect(pairCss({ light, dark }, { ...all, main: "dark" })).toMatch(/^:root,\n\.dark,/);
});

test("los dos modos definen las mismas variables", () => {
  const [a, b] = pairCss({ light, dark }, all).split("\n}\n").map((block) => new Set(block.match(/--sol-[\w-]+(?=:)/g)));
  expect([...a].sort()).toEqual([...b].sort());
});

test("sin clases ni atributo, el sistema decide", () => {
  const css = pairCss({ light: essential(light), dark: essential(dark) }, { main: "light", classes: false, attribute: false, system: true });
  expect(css).toContain("@media (prefers-color-scheme: dark) {\n  :root {\n    color-scheme: dark;");
  expect(css).not.toContain(".dark");
  expect(pairCss({ light, dark }, { ...all, system: true })).toContain(':root:not(.light, [data-theme="light"]) {');
});

test("sigue la herencia y mide el contraste", () => {
  expect(source("builtin-function", new Map([["fg", "#000000"], ["function", "#111111"]]))).toBe("function");
  expect(contrast("#000000", "#ffffff")).toBeCloseTo(21);
});

test("Tailwind: utilidades que siguen al modo y variante dark con las mismas condiciones", () => {
  const css = tailwindCss({ light, dark }, all);
  expect(css).toContain('@custom-variant dark (&:where(.dark, .dark *, [data-theme="dark"], [data-theme="dark"] *));');
  expect(css).toContain("@theme inline {\n  --color-sol-bg: var(--sol-bg);");
  expect(css.endsWith(pairCss({ light, dark }, all))).toBe(true);
  expect(tailwindCss({ light, dark }, { ...all, main: "dark", attribute: false })).toContain("(&:where(:not(.light, .light *)));");
  expect(tailwindCss({ light, dark }, { ...all, classes: false, attribute: false, system: true })).not.toContain("@custom-variant");
});
