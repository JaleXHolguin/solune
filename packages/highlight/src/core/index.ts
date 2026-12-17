import type { Language } from "../define/types.ts";
import { type Frame, Grammar, Lexer, rootFrame, type Token } from "./engine.ts";
import { type HastRoot, renderHast, renderHtml } from "./render.ts";

export type { Language } from "../define/types.ts";
export type { Token } from "./engine.ts";
export type { HastElement, HastRoot, HastText } from "./render.ts";

export interface TokenOptions {
  lang: string;
  /** Guarda en cada token la regla que lo generó. */
  debugRules?: boolean;
  /** Las líneas más largas salen como texto normal. Por defecto, 20 000. */
  maxLineLength?: number;
}
export interface RenderOptions extends TokenOptions {
  lineNumbers?: boolean;
  /** Números de línea a destacar, desde 1. */
  highlightLines?: number[];
}

export interface Highlighter {
  html(code: string, options: RenderOptions): string;
  tokens(code: string, options: TokenOptions): Token[][];
  hast(code: string, options: RenderOptions): HastRoot;
  addLang(lang: Language): void;
}

declare const process: { env: Record<string, string | undefined> } | undefined;

export function createHighlighter(options: { langs: Language[] }): Highlighter {
  const grammars = new Map<string, Grammar>();
  const find = (name: string) => grammars.get(name.toLowerCase()) ?? null;

  const addLang = (lang: Language) => {
    if (grammars.get(lang.name)?.lang === lang) return;
    const grammar = new Grammar(lang);
    for (const name of [lang.name, ...lang.aliases]) grammars.set(name.toLowerCase(), grammar);
    lang.embeds.forEach(addLang);
  };
  options.langs.forEach(addLang);

  const tokens = (code: string, { lang, debugRules, maxLineLength = 20_000 }: TokenOptions): Token[][] => {
    const grammar = find(lang);
    if (!grammar && typeof process !== "undefined" && process.env.NODE_ENV !== "production") {
      console.warn(`[@solune/highlight] Lenguaje no registrado: ${lang}`);
    }
    const lexer = new Lexer(find, debugRules);
    let frame: Frame = rootFrame(grammar);
    return code.split(/\r\n?|\n/).map((line) => {
      if (line.length > maxLineLength) return [{ text: line, token: "" }];
      const out: Token[] = [];
      frame = lexer.line(line, frame, out);
      return out;
    });
  };

  return {
    tokens,
    addLang,
    html: (code, opts) => renderHtml(tokens(code, opts), opts),
    hast: (code, opts) => renderHast(tokens(code, opts), opts),
  };
}
