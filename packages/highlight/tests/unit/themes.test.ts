import { bundledThemes, createHighlighter } from "shiki";
import { beforeAll, describe, expect, test } from "vitest";
import { scopeTokens } from "../../compare/shiki.ts";
import { baseCss, pairCss, themeCss, themeVars } from "../../src/themes/css.ts";
import { TOKENS } from "../../src/themes/tokens.ts";
import { loadThemes, THEME_NAMES, type ThemeColors } from "../../scripts/theme-colors.ts";

let themes: ThemeColors[];
beforeAll(async () => {
  themes = await loadThemes(THEME_NAMES);
});

/** Resuelve `var(--a, var(--b, x))` como lo hace el navegador. */
function evaluate(value: string, vars: Map<string, string>): string {
  const m = /^var\((--[\w-]+)(?:, (.*))?\)$/.exec(value);
  if (!m) return value;
  const own = vars.get(m[1]);
  return own !== undefined && own !== "initial" ? own : evaluate(m[2], vars);
}
function declared(token: string) {
  const rule = baseCss().split("\n").find((l) => l.startsWith(`.sol-${token} {`))!;
  return Object.fromEntries([...rule.matchAll(/([\w-]+): (.+?);/g)].map((m) => [m[1], m[2]]));
}
const blockVars = (css: string) =>
  new Map([...css.matchAll(/(--sol-[\w-]+):([^;}]+)/g)].map((m) => [m[1], m[2]] as [string, string]));

describe("tokens", () => {
  test("cada cadena de herencia termina en un token base", () => {
    for (const token of Object.keys(TOKENS)) {
      const seen = new Set<string>();
      let t: string | null = token;
      while (t && t !== "fg") {
        expect(seen.has(t), `ciclo en ${token}`).toBe(false);
        seen.add(t);
        expect(TOKENS[t], `${t} no existe`).toBeDefined();
        t = TOKENS[t].inherits;
      }
    }
  });
});

describe("colores de los temas", () => {
  test("resolve() da el mismo estilo que Shiki en todos los temas", async () => {
    const shiki = await createHighlighter({ themes: Object.keys(bundledThemes), langs: ["tsx", "css", "markdown"] });
    const samples: [string, string][] = [
      ["tsx", "import a from 'b';\nconst x: Foo = { k: this.y, s: `a${1}` };\n// c\nexport const C = () => <A b=\"c\">{x}</A>;"],
      ["css", ".a:hover, #b { --c: #fff; margin: 1px var(--c); }"],
      ["markdown", "# T\n\na **b** *i* `c` [l](u)\n\n- x\n\n> q"],
    ];
    const visible = (chars: string[]) => chars.filter((c) => !/^\s/.test(c));
    for (const [lang, code] of samples) {
      const scoped = scopeTokens(code, lang);
      for (const theme of themes) {
        const ours = scoped.flatMap((l) => l.flatMap((t) => {
          const s = theme.resolve(t.scopes);
          return [...t.text].map((c) => `${c} ${s.color} ${s.italic} ${s.bold}`);
        }));
        const theirs = shiki.codeToTokensBase(code, { lang: lang as "tsx", theme: theme.name as "nord" }).flatMap((l) => l.flatMap((t) =>
          [...t.content].map((c) => `${c} ${t.color!.toLowerCase()} ${((t.fontStyle ?? 0) & 1) > 0} ${((t.fontStyle ?? 0) & 2) > 0}`)));
        expect(visible(ours), `${theme.name} ${lang}`).toEqual(visible(theirs));
      }
    }
  });

  test("el CSS generado reproduce cada token en cada tema", () => {
    const rules = Object.fromEntries(Object.keys(TOKENS).map((t) => [t, declared(t)]));
    for (const theme of themes) {
      const vars = blockVars(themeCss(theme));
      for (const token of Object.keys(TOKENS)) {
        const s = theme.tokens[token];
        expect(
          [rules[token].color, rules[token]["font-style"], rules[token]["font-weight"]].map((v) => evaluate(v, vars)),
          `${theme.name} ${token}`,
        ).toEqual([s.color, s.italic ? "italic" : "normal", s.bold ? "bold" : "normal"]);
      }
    }
  });

  test("un tema propio funciona solo con los 8 tokens base", () => {
    const base = ["comment", "keyword", "string", "number", "function", "type"];
    expect(Object.keys(TOKENS).filter((t) => TOKENS[t].inherits === null)).toEqual(base);
    const vars = new Map(["fg", ...base].map((t) => [`--sol-${t}`, t]));
    for (const token of Object.keys(TOKENS)) expect(vars.values().toArray()).toContain(evaluate(declared(token).color, vars));
  });
});

test("en una pareja, ningún valor de un tema se filtra al otro", () => {
  const light = themes.find((t) => t.name === "github-light")!;
  const dark = themes.find((t) => t.name === "dracula")!;
  const [l, media, forcedLight, forcedDark] = pairCss(light, dark).trim().split("\n").map(blockVars);
  expect([...l.keys()].sort()).toEqual([...media.keys()].sort());
  expect(forcedLight).toEqual(l);
  expect(forcedDark).toEqual(media);
  for (const [vars, theme] of [[l, light], [media, dark]] as const) {
    const own = themeVars(theme);
    for (const [k, v] of vars) expect(v).toBe(own.get(k) ?? "initial");
  }
});
