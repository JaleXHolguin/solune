import { defineLanguage, type Rule } from "../define/index.ts";
import { NUMBER } from "./shared.ts";

const IDENT = "[a-zA-Z_$][\\w$]*";

// 'Hola $nombre, tienes ${n + 1}'
const interpolations: Rule[] = [
  [/\$\{/, "interpolation", "@interpolated"],
  [/(\$)([a-zA-Z_]\w*)/, ["interpolation", "parameter"]],
];
const escapes: Rule[] = [[/\\(?:u\{[\da-fA-F]+\}|u[\da-fA-F]{4}|x[\da-fA-F]{2}|.)/, "escape"]];

/** String de una línea: se cierra con su comilla o al final de la línea. */
const line = (q: string): Rule[] => [
  ...escapes,
  ...interpolations,
  [new RegExp(q), "interpolated-string", "@pop"],
  [/$/, "", "@pop"],
  [new RegExp(`[^${q}\\\\$]+|\\$`), "interpolated-string"],
];
const block = (q: string): Rule[] => [
  ...escapes,
  ...interpolations,
  [new RegExp(q), "string", "@pop"],
  [/[^'"\\$]+|['"$]/, "string"],
];
const raw = (q: string, multi: boolean): Rule[] => [
  [new RegExp(q), "interpolated-string", "@pop"],
  ...(multi ? [] : [[/$/, "", "@pop"] as Rule]),
  [/[^'"]+|['"]/, "interpolated-string"],
];

// Referencias de la documentación: [Clase.metodo]   `codigo`
const docRefs: Rule[] = [[/\[[^\]\n]{0,200}\]/, "dart-doc-reference"], [/`[^`\n]{0,200}`/, "dart-doc-code"]];

const pick = (fallback: "" | "function-name" | "parameter") => ({
  cases: {
    "@keywords": "flow-keyword", "@storage": "declaration", "@modifiers": "modifier", "@languageVars": "language-variable",
    "@constants": "language-constant", "@classes": "dart-class", "@default": fallback,
  },
}) as const;

export default defineLanguage({
  name: "dart",
  words: {
    keywords: ["if", "else", "for", "while", "do", "switch", "case", "default", "break", "continue", "return", "throw",
      "rethrow", "try", "catch", "finally", "on", "async", "await", "yield", "sync", "assert", "in", "is", "as", "new",
      "when"],
    // Declaraciones e imports: Shiki los separa de las palabras de control
    storage: ["var", "void", "dynamic", "get", "set", "import", "export", "library", "part", "of", "show", "hide",
      "deferred", "class", "enum", "extends", "with", "implements", "mixin", "extension", "typedef", "abstract", "sealed",
      "base", "interface", "operator"],
    classes: ["int", "double", "num", "bool"],
    modifiers: ["final", "const", "static", "late", "required", "external", "factory", "covariant"],
    languageVars: ["this", "super"],
    constants: ["true", "false", "null"],
  },
  states: {
    root: [
      // Código dentro de la documentación: bloque ``` o línea con sangría de cuatro espacios
      [/\/\/\/ ?```.*/, "plain-comment", "@docFence"],
      [/(\/\/\/)( {4,}\S.*)/, ["plain-comment", "dart-doc-code"]],
      [/\/\/\//, "plain-comment", "@docLine"],
      [/\/\/.*/, "comment"],
      [/\/\*\*(?!\/)/, "plain-comment", "@docBlock"],
      [/\/\*/, "plain-comment", "@comment"],
      [/^#!.*/, "plain-comment"],
      { include: "@expression" },
    ],
    // Las referencias [Clase] de un comentario de documentación
    docLine: [[/$/, "", "@pop"], ...docRefs, [/[^[`]+|[[`]/, "plain-comment"]],
    docFence: [
      [/^\s*\/\/\/ ?```.*/, "plain-comment", "@pop"],
      [/^\s*\/\/\/ ?/, "plain-comment"],
      [/^(?!\s*\/\/\/)/, "", "@pop"],
      [/.+/, "dart-doc-code"],
    ],
    docBlock: [[/\*\//, "plain-comment", "@pop"], ...docRefs, [/[^[`*]+|[[`*]/, "plain-comment"]],
    expression: [
      [/r'''/, "interpolated-string", "@rawSingleBlock"],
      [/r"""/, "interpolated-string", "@rawDoubleBlock"],
      [/r'/, "interpolated-string", "@rawSingle"],
      [/r"/, "interpolated-string", "@rawDouble"],
      [/'''/, "string", "@singleBlock"],
      [/"""/, "string", "@doubleBlock"],
      [/'/, "interpolated-string", "@single"],
      [/"/, "interpolated-string", "@double"],
      [NUMBER, "number"],
      [/@[a-zA-Z]\w*/, "dart-annotation"],
      // Tipos: en Dart todo nombre con mayúscula inicial es una clase (también _$Generada)
      [/_?\$?[A-Z][\w$]*/, "dart-class"],
      // Tras un punto, get o set son nombres: http.get(url)
      [new RegExp(`(?<=\\.)${IDENT}(?=\\s{0,20}\\()`, "u"), "function-name"],
      [new RegExp(`(?<=\\.)${IDENT}`, "u"), ""],
      // extension type Id(int id)
      [/(?<=\bextension\s{1,20})type\b/, "storage"],
      // map<T>(   nombre(
      [new RegExp(`${IDENT}(?=\\s{0,20}(?:<[\\w\\s,.?<>]{0,200}>\\s{0,20})?\\()`, "u"), pick("function-name")],
      [new RegExp(IDENT, "u"), pick("")],
      [/=>/, "type-operator"],
      // Argumentos de tipo: Map<String, int>
      [/<(?=[\w\s,.?<>]{0,200}>)/, "", "@typeArgs"],
      [/[;,.]/, "punctuation"],
      [/[{}()[\]]/, ""],
      [/\+\+|--/, "type-operator"],
      [/\?\?=?|\?\.|[-+*/%~]=?|[=!]=?|&&|\|\||[<>]=?|[&|^]=?|!/, "operator"],
      [/[?:]/, "system-operator"],
    ],
    typeArgs: [
      [/>/, "", "@pop"],
      [/</, "", "@typeArgs"],
      [/[\s,.?]+/, ""],
      // Se abre solo si el ">" está en la misma línea; por si acaso, se cierra al final de ella
      [/$/, "", "@pop"],
      { include: "@expression" },
    ],
    interpolated: [
      [/\}/, "interpolation", "@pop"],
      [/\{/, "", "@braces"],
      // Dentro de ${...}, Shiki marca los nombres como parámetros
      [new RegExp(`${IDENT}(?![\\w$]|\\s{0,20}\\()`, "u"), pick("parameter")],
      { include: "@expression" },
    ],
    braces: [[/\}/, "", "@pop"], [/\{/, "", "@braces"], { include: "@expression" }],
    single: line("'"),
    double: line('"'),
    singleBlock: block("'''"),
    doubleBlock: block('"""'),
    rawSingle: raw("'", false),
    rawDouble: raw('"', false),
    rawSingleBlock: raw("'''", true),
    rawDoubleBlock: raw('"""', true),
    comment: [[/\*\//, "plain-comment", "@pop"], [/\/\*/, "plain-comment", "@comment"], [/[^*/]+|[*/]/, "plain-comment"]],
  },
});
