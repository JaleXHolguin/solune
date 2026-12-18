// Coincidencia real: cada carácter visible de Solune contra Shiki.
import { createHighlighter } from "../src/core/index.ts";
import type { Language } from "../src/define/types.ts";
import { MAIN_THEMES, sameStyle, type ThemeColors } from "../scripts/theme-colors.ts";
import { allowed } from "./ceiling.ts";
import { loadCorpus } from "./corpus.ts";
import { scopeTokens } from "./shiki.ts";

/** Categorías de la sección 2 del plan, según el scope más específico de Shiki. */
const CATEGORIES: [string, RegExp][] = [
  ["comentarios", /(^| )comment/],
  ["strings", /(^| )string(?!.*(meta\.template\.expression|other\.link))/],
  ["números", /constant\.numeric[^ ]*$/],
  ["puntuación", /(punctuation|meta\.brace|keyword\.operator\.(?!new|expression))[^ ]*$/],
  ["palabras clave", /(keyword|storage|constant\.language|variable\.language)[^ ]*$/],
  ["nombres", /(entity|support|variable|meta\.object-literal\.key|constant)[^ ]*$/],
];
export const CATEGORY_NAMES = [...CATEGORIES.map(([n]) => n), "texto"];
export const CATEGORY_GOALS: Record<string, number> = { comentarios: 98, strings: 98, números: 98, puntuación: 98, "palabras clave": 98, nombres: 90, texto: 90 };
const categoryOf = (scopes: string) => CATEGORIES.find(([, re]) => re.test(scopes))?.[0] ?? "texto";

export interface Segment { text: string; token: string; rule: string; scopes: string }
export interface FileResult { file: string; lines: Segment[][] }

/** Corta cada línea donde cambia el token de cualquiera de los dos. */
export function align(code: string, lang: string, hl: ReturnType<typeof createHighlighter>): Segment[][] {
  const ours = hl.tokens(code, { lang, debugRules: true });
  return scopeTokens(code, lang).map((theirs, i) => {
    const out: Segment[] = [];
    let a = 0, b = 0, ao = 0, bo = 0;
    const mine = ours[i];
    while (a < mine.length && b < theirs.length) {
      const n = Math.min(mine[a].text.length - ao, theirs[b].text.length - bo);
      if (n > 0) out.push({ text: mine[a].text.slice(ao, ao + n), token: mine[a].token, rule: mine[a].rule ?? "", scopes: theirs[b].scopes });
      ao += n;
      bo += n;
      if (ao >= mine[a].text.length) (a++, (ao = 0));
      if (bo >= theirs[b].text.length) (b++, (bo = 0));
    }
    return out;
  });
}

/** El token que más se parece a Shiki para esa pila de scopes: orienta al corregir reglas. */
function bestToken(scopes: string, themes: ThemeColors[]): string {
  const score = (token: string) =>
    themes.reduce((n, t) => n + (sameStyle(t.tokens[token], t.resolve(scopes)) ? (MAIN_THEMES.includes(t.name) ? 10 : 1) : 0), 0);
  return Object.keys(themes[0].tokens).filter((t) => allowed(t, scopes)).reduce((a, b) => (score(b) > score(a) ? b : a));
}

export interface Match {
  byTheme: Map<string, number>;
  /** tema → categoría → % */
  byCategory: Map<string, Map<string, number>>;
  /** Diferencias agrupadas, de mayor a menor. */
  misses: { share: number; themes: string[]; token: string; rule: string; scope: string; best: string; examples: string[] }[];
  files: FileResult[];
}

export function match(lang: string, langs: Language[], themes: ThemeColors[]): Match {
  const hl = createHighlighter({ langs });
  let chars = 0;
  const hits = themes.map(() => 0);
  const cat = new Map(CATEGORY_NAMES.map((n) => [n, { chars: 0, hits: themes.map(() => 0) }]));
  const misses = new Map<string, Match["misses"][0] & { chars: number }>();
  const files: FileResult[] = [];
  const memo = new Map<string, boolean[]>();

  for (const { file, code } of loadCorpus(lang)) {
    const lines = align(code, lang, hl);
    files.push({ file, lines });
    lines.forEach((line) => {
      for (const s of line) {
        const n = s.text.replace(/\s/g, "").length;
        if (!n) continue;
        const key = `${s.token}|${s.scopes}`;
        let same = memo.get(key);
        if (!same) memo.set(key, (same = themes.map((t) => sameStyle(t.tokens[s.token || "fg"], t.resolve(s.scopes)))));
        chars += n;
        const c = cat.get(categoryOf(s.scopes))!;
        c.chars += n;
        let failed = false;
        same.forEach((ok, i) => {
          if (ok) (hits[i] += n, (c.hits[i] += n));
          else failed = true;
        });
        if (!failed) continue;
        const scope = s.scopes.split(" ").slice(-2).join(" ");
        const id = `${s.token}|${scope}|${s.rule}`;
        let m = misses.get(id);
        if (!m) misses.set(id, (m = { share: 0, chars: 0, themes: [], token: s.token, rule: s.rule, scope, best: bestToken(s.scopes, themes), examples: [] }));
        m.chars += n;
        themes.forEach((t, i) => !same[i] && !m.themes.includes(t.name) && m.themes.push(t.name));
        if (m.examples.length < 3) m.examples.push(line.map((x) => (x === s ? `⟦${x.text}⟧` : x.text)).join("").trim().slice(0, 110));
      }
    });
  }
  const pct = (a: number, b: number) => (b ? (100 * a) / b : 100);
  for (const m of misses.values()) m.share = pct(m.chars, chars);
  return {
    byTheme: new Map(themes.map((t, i) => [t.name, pct(hits[i], chars)])),
    byCategory: new Map(themes.map((t, i) => [t.name, new Map([...cat].map(([n, c]) => [n, pct(c.hits[i], c.chars)]))])),
    misses: [...misses.values()].sort((a, b) => b.share * b.themes.length - a.share * a.themes.length),
    files,
  };
}
