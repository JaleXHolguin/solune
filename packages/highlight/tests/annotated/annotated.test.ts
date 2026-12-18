// Cada archivo es código con anotaciones: "//   ^^^ token" apunta a la línea
// anterior y "// <- token" a su primera columna. "texto" es texto normal.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { SOLUNE_LANGS } from "../../compare/langs.ts";
import { createHighlighter } from "../../src/core/index.ts";

const hl = createHighlighter({ langs: SOLUNE_LANGS });
const ANNOTATION = /^\/\/(?: <-|( *)(\^+)) ([\w-]+)$/;

for (const lang of SOLUNE_LANGS.map((l) => l.name)) {
  let files: string[] = [];
  try {
    files = readdirSync(join(import.meta.dirname, lang));
  } catch {
    continue;
  }
  describe(lang, () => {
    for (const file of files) {
      test(file, () => {
        const code: string[] = [];
        const checks: { line: number; from: number; to: number; token: string; at: number }[] = [];
        readFileSync(join(import.meta.dirname, lang, file), "utf8").split(/\r?\n/).forEach((text, i) => {
          const m = ANNOTATION.exec(text);
          if (!m) return code.push(text);
          const from = m[2] ? 2 + m[1].length : 0;
          checks.push({ line: code.length - 1, from, to: from + (m[2]?.length ?? 1), token: m[3], at: i + 1 });
        });
        expect(checks.length).toBeGreaterThan(0);
        const lines = hl.tokens(code.join("\n"), { lang });
        const actual = checks.map(({ line, from, to, at }) => {
          const names = lines[line].flatMap((t) => [...t.text].fill(t.token || "texto")).slice(from, to);
          return `${at}: ${JSON.stringify(code[line].slice(from, to))} ${[...new Set(names)].join("+")}`;
        });
        expect(actual).toEqual(checks.map(({ line, from, to, at, token }) => `${at}: ${JSON.stringify(code[line].slice(from, to))} ${token}`));
      });
    }
  });
}
