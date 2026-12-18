// pnpm test:fuzz: textos aleatorios y repetitivos. El motor no lanza errores, no
// pierde texto y el tiempo no se dispara (regex con backtracking catastrófico).
import { describe, expect, test } from "vitest";
import { SOLUNE_LANGS } from "../../compare/langs.ts";
import { loadCorpus } from "../../compare/corpus.ts";
import { createHighlighter } from "../../src/core/index.ts";

const ROUNDS = Number(process.env.FUZZ_ROUNDS ?? 400);
const LINE = 20_000; // el límite por defecto de maxLineLength
const LIMIT_MS = 1500;

let seed = Number(process.env.FUZZ_SEED ?? 1);
const random = () => {
  seed = (seed * 1664525 + 1013904223) % 4294967296;
  return seed / 4294967296;
};
const choose = <T>(list: ArrayLike<T>) => list[Math.floor(random() * list.length)];

const PIECES = ["a", "Ab", "ABC", "é", "😀", " ", "  ", "\t", "\n", "1", "0x", ".", "..", "...", ",", ";", ":", "?", "?.", "!", "=", "=>", "==", "<", ">", "</", "/>", "<A", "<a ",
  "(", ")", "[", "]", "{", "}", "${", "`", "```", "'", '"', "\\", "/", "//", "/*", "*/", "/**", "*", "**", "_", "#", "-", "---", "|", "&", "&amp;", "@", "@param ", "const ", "let ",
  "function ", "class ", "import ", "type ", "interface ", "enum ", "return ", "async ", "as ", "extends ", "case ", "typeof ", "http://", "[a](b)", "- ", "> ", "```ts\n", "~~~"];

describe.each(SOLUNE_LANGS.map((l) => l.name))("%s", (lang) => {
  const hl = createHighlighter({ langs: SOLUNE_LANGS });
  const check = (code: string, label: string) => {
    const start = performance.now();
    const lines = hl.tokens(code, { lang });
    const ms = performance.now() - start;
    expect(lines.map((l) => l.map((t) => t.text).join("")).join("\n") === code, `texto alterado: ${label}`).toBe(true);
    expect(ms, `${label} tardó ${ms.toFixed(0)} ms`).toBeLessThan(LIMIT_MS);
  };

  test("mezclas aleatorias", () => {
    for (let i = 0; i < ROUNDS; i++) {
      const code = Array.from({ length: 1 + Math.floor(random() * 300) }, () => choose(PIECES)).join("");
      check(code, JSON.stringify(code.slice(0, 80)));
    }
  }, 120_000);

  test("repeticiones en una línea enorme", () => {
    for (const a of PIECES.filter((p) => !p.includes("\n"))) {
      check(a.repeat(Math.floor(LINE / a.length)), JSON.stringify(a));
      const b = choose(PIECES.filter((p) => !p.includes("\n")));
      const c = choose(PIECES.filter((p) => !p.includes("\n")));
      check((a + b + c).repeat(Math.floor(LINE / (a + b + c).length)), JSON.stringify(a + b + c));
      check(a + b.repeat(Math.floor((LINE - a.length) / b.length)), JSON.stringify(`${a} + ${b}…`));
    }
  }, 300_000);

  // Una regla exponencial puede quedar oculta si otra consume antes el texto
  test("cada regla por separado", () => {
    const { states, ignoreCase } = SOLUNE_LANGS.find((l) => l.name === lang)!;
    for (const [state, rules] of Object.entries(states)) {
      rules.forEach((rule, i) => {
        if (!Array.isArray(rule) || !(rule[0] instanceof RegExp)) return;
        const re = new RegExp(rule[0].source, ignoreCase ? "yui" : "yu");
        for (const piece of PIECES.filter((p) => !p.includes("\n"))) {
          for (const line of [piece.repeat(Math.ceil(3000 / piece.length)), `a${piece.repeat(60)}!`]) {
            const start = performance.now();
            for (let at = 0; at < line.length; at += Math.ceil(line.length / 5)) {
              re.lastIndex = at;
              re.test(line);
            }
            expect(performance.now() - start, `${state}[${i}] con ${JSON.stringify(piece)}`).toBeLessThan(150);
          }
        }
      });
    }
  }, 300_000);

  test("muchas líneas repetidas", () => {
    for (const a of PIECES) check(`${a}\n`.repeat(5000), JSON.stringify(`${a}\\n`));
  }, 300_000);

  test("corpus cortado en cualquier punto", () => {
    const corpus = loadCorpus(lang === "jsx" ? "javascript" : lang);
    for (let i = 0; i < Math.min(ROUNDS, 150); i++) {
      const { code, file } = choose(corpus);
      const from = Math.floor(random() * code.length);
      check(code.slice(from, from + 5000), file);
    }
  }, 120_000);
});
