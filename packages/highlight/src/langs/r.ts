import { defineLanguage } from "../define/index.ts";

const NAME = /(?:[a-zA-Z]|\.(?!\d))[\w.]*/;

export default defineLanguage({
  name: "r",
  words: {
    keywords: ["function", "if", "else", "for", "while", "repeat", "in", "next", "break"],
    // Shiki solo los marca así cuando van seguidos de (
    builtins: ["setGroupGeneric", "setRefClass", "setGeneric", "NextMethod", "setMethod", "UseMethod", "tryCatch",
      "setClass", "warning", "require", "library", "R6Class", "return", "switch", "attach", "detach", "source", "stop", "try"],
    constants: ["TRUE", "FALSE", "NULL", "NA", "Inf", "NaN", "NA_integer_", "NA_real_", "NA_character_",
      "NA_complex_", "T", "F"],
  },
  states: {
    root: [
      // Tras @examples, las líneas #' son código R hasta la siguiente etiqueta
      [/^(\s*#+')(\s*)(@examples(?:If)?)/, ["plain-comment", "", "r-keyword"], "@example"],
      [/#'/, "plain-comment", "@roxygen"],
      { include: "@code" },
    ],
    code: [
      [/(function)(\s*)(\()/, ["r-keyword", "", ""], "@params"],
      [/(\\)(\()/, ["r-keyword", ""], "@params"],
      { include: "@expression" },
    ],
    expression: [
      [/#'/, "plain-comment", "@roxygen"],
      [/#.*/, "plain-comment"],
      [new RegExp(`(${NAME.source})(\\s*)(\\()`), [{ cases: { "@keywords": "declaration", "@builtins": "r-keyword", "@default": "function" } }, "", ""], "@call"],
      [/\(/, "", "@parens"],
      { include: "@atoms" },
    ],
    // Sin estados anidados: en los ejemplos de roxygen, Shiki no agrupa los paréntesis
    atoms: [
      [/[rR]"\(/, "string", "@rawString"],
      [/"/, "string", "@dstring"],
      [/'/, "string", "@sstring"],
      [/`[^`\n]*`/, "base-variable"],
      [new RegExp(`(${NAME.source})(:::?)`), ["type", "type-operator"]],
      [/(?:0[xX][\da-fA-F]+|(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)[iL]?/, "number"],
      [new RegExp(`${NAME.source}(?=\\s*\\()`), { cases: { "@keywords": "declaration", "@builtins": "r-keyword", "@default": "function" } }],
      [NAME, { cases: { "@keywords": "declaration", "@constants": "language-constant", "@default": "base-variable" } }],
      [/[{}[\]()]/, ""],
      [/%[^%\n]*%|<<-|->>|<-|->|\|>|::?:?|[-+*/^<>=!&|~?:$@,;]+/, "type-operator"],
    ],
    // Argumentos de una llamada: nombre = valor
    call: [
      [/\)/, "", "@pop"],
      [new RegExp(`(${NAME.source}|\`[^\`\\n]*\`)(\\s*)(=)(?!=)`), ["parameter", "", "type-operator"]],
      { include: "@code" },
    ],
    parens: [[/\)/, "", "@pop"], { include: "@code" }],
    params: [
      [/\)/, "", "@pop"],
      [new RegExp(`${NAME.source}|\\.\\.\\.`), "parameter"],
      [/=/, "type-operator", "@default"],
      [/,/, "type-operator"],
      [/#.*/, "plain-comment"],
    ],
    // Valor por omisión de un parámetro, hasta la coma o el paréntesis
    default: [
      [/(?=[,)])/, "", "@pop"],
      [/\(/, "", "@parens"],
      { include: "@expression" },
    ],

    example: [
      [/^(?=\s*#+'\s*@)|^(?!\s*#+')/, "", "@pop"],
      [/^\s*#+'/, "plain-comment"],
      [/\\\w+/, "r-keyword"],
      [/@\w+/, "r-keyword"],
      [/#.*/, "plain-comment"],
      { include: "@atoms" },
    ],
    // #' @param x Descripción con `código` y [enlaces::funcion()]
    roxygen: [
      [/$/, "", "@pop"],
      [/(@(?:param|field|slot))(\s+)([\w.,]+)/, ["r-keyword", "", "parameter"]],
      [/@\w+|\\\w+/, "r-keyword"],
      // ```{r} ... ```: Shiki deja el bloque sin color
      [/(`{3,})(\s*)(.*)/, ["plain-comment", "", "comment"], ["@pop", "@fence"]],
      [/`(?:[^\\`\n]|\\.)*`/, "r-roxygen-code"],
      [/<[^>\n]*>/, ""],
      // Negrita y cursiva de Markdown: sin color en Shiki
      [/\*\*.+?\*\*|(?<![^\s])__.+?__\b|\*(?=[^*\s])(?:\\.|[^*\\\n])*?\*/, ""],
      // [paquete::funcion()] y [funcion()]
      [/(\[)(\w+)(:{2,3})(\w+)(\(\))?(\])/, ["", "base-variable", "type-operator", "function", "", ""]],
      [/(\[)(\w+)(\(\))?(\])/, ["", "function", "", ""]],
      [/[^@`[<\\*_\n]+|[@`[<\\*_]/, "plain-comment"],
    ],
    fence: [
      [/`{3,}/, "plain-comment", "@pop"],
      [/^\s*#+'/, "plain-comment"],
      [/[^`\n]+|`/, ""],
    ],
    dstring: [[/\\./, "escape"], [/"/, "string", "@pop"], [/[^"\\]+/, "string"]],
    sstring: [[/\\./, "escape"], [/'/, "string", "@pop"], [/[^'\\]+/, "string"]],
    rawString: [[/\)"/, "string", "@pop"], [/[^)]+|\)/, "string"]],
  },
});
