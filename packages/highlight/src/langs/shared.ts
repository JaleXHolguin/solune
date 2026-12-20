// Estados que repiten muchos lenguajes.
import type { Rule, TokenName } from "../define/index.ts";

/** Contenido de un string con su cierre. `extra` va antes (interpolaciones, formatos). */
export const quoted = (quote: string, { token = "string" as TokenName, multiline = false, escapes = /\\./, extra = [] as Rule[] } = {}): Rule[] => [
  ...extra,
  [escapes, "escape"],
  [new RegExp(quote), "string-punctuation", "@pop"],
  [new RegExp(`[^${quote[0]}\\\\$#%{\`]+|[^]`), token],
  ...(multiline ? [] : [[/$/, "", "@pop"] as Rule]),
];

/** // y /* ... *\/ ; el estado se llama `comment`. Algunos temas distinguen los de línea de los de bloque. */
export const slashComments: Rule[] = [[/\/\/.*/, "comment"], [/\/\*/, "plain-comment", "@comment"]];
export const comment: Rule[] = [[/\*\//, "plain-comment", "@pop"], [/[^*]+|\*/, "plain-comment"]];

/** Enteros, hexadecimales, binarios y decimales con separadores y sufijo de tipo. */
export const NUMBER = /0[xX][\da-fA-F_]+[uUlL]*|0[bBoO][\d_]+[uUlL]*|(?:\d[\d_']*(?:\.\d[\d_]*)?|\.\d[\d_]*)(?:[eE][+-]?\d+)?[a-zA-Z]{0,2}\b/;

// Los escapes hexadecimales de CSS pueden consumir un espacio tras los dígitos.
const CSS_ESCAPE = String.raw`\\(?:[\da-fA-F]{1,6}[ \t\f]?|[^\da-fA-F\r\n\f])`;
const CSS_NAME_START = String.raw`(?:[a-zA-Z_\x80-\u{10FFFF}]|${CSS_ESCAPE})`;
const CSS_NAME_CHAR = String.raw`(?:[\w\x80-\u{10FFFF}-]|${CSS_ESCAPE})`;
export const CSS_IDENTIFIER = `(?:--|-?${CSS_NAME_START})${CSS_NAME_CHAR}*`;

/** Etiqueta cuyo contenido es otro lenguaje; necesita un estado `attributes`. El script siempre se lee como TypeScript, que incluye a JavaScript. */
export const embeddedTag = (tag: string, lang: string, token: TokenName = "tag"): Rule[] => [
  [new RegExp(`(?<=<\\/${tag}\\s*>)`), "", "@pop"],
  [/\/>/, "tag-punctuation", "@pop"],
  [/>/, "tag-punctuation", {
    embed: lang,
    until: new RegExp(`(<\\/)(${tag})(\\s*)(>)`),
    untilToken: ["tag-punctuation", token, "", "tag-punctuation"],
  }],
  { include: "@attributes" },
];
