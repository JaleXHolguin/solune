import { createHighlighter } from "shiki";
import { LANGS } from "./corpus.ts";
import { SOLUNE_LANGS } from "./langs.ts";

// En --ceiling, además de los medidos, los que aparecen en bloques de código de Markdown.
const ceiling = process.argv.includes("--ceiling");
export const highlighter = await createHighlighter({ themes: [], langs: ceiling ? LANGS : SOLUNE_LANGS.map((l) => l.name) });

export interface ScopedToken { text: string; scopes: string }

/** Tokens de Shiki con su pila de scopes, línea por línea y sin depender de ningún tema. */
export function scopeTokens(code: string, lang: string): ScopedToken[][] {
  const grammar = highlighter.getLanguage(lang);
  let state: Parameters<typeof grammar.tokenizeLine>[1] = null;
  return code.split("\n").map((line) => {
    const res = grammar.tokenizeLine(line, state, 0);
    state = res.ruleStack;
    return res.tokens.map((t) => ({
      text: line.slice(t.startIndex, t.endIndex),
      scopes: t.scopes.join(" "),
    }));
  });
}
