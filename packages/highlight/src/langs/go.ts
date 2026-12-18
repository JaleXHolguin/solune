import { defineLanguage, re } from "../define/index.ts";
import { comment, NUMBER, quoted, slashComments } from "./shared.ts";

const LITERAL_START = String.raw`(?<=(?:^|[(:,{\[]|:=|(?<![!=<>+\-*/%&|^])=|(?<!&)&|\b(?:return|case))[ \t]{0,30})`;

export default defineLanguage({
  name: "go",
  aliases: ["golang"],
  words: {
    keywords: ["if", "else", "for", "range", "switch", "case", "default", "return", "break", "continue", "goto",
      "fallthrough", "go", "defer", "select"],
    storage: ["var", "const", "type", "func", "struct", "interface", "map", "chan", "package"],
    primitives: ["string", "bool", "byte", "rune", "error", "any", "comparable", "uintptr", "int", "int8", "int16", "int32", "int64", "uint",
      "uint8", "uint16", "uint32", "uint64", "float32", "float64", "complex64", "complex128"],
    constants: ["true", "false", "iota"],
    languageVars: ["nil"],
  },
  states: {
    root: [
      { include: "@common" },
      [/(package)(\s+)(\w+)/, ["storage", "", "type"]],
      [/(import)(\s*)(\()/, ["keyword", "", "punctuation"], "@imports"],
      [/import\b/, "keyword"],
      // func (f *Foo) Nombre[T any](a, b int) (string, error)
      [/(func)(\s*)(\()(?=[^()]*\)\s*\w+\s*[(\[])/, ["storage", "", "punctuation"], ["@method", "@parameters"]],
      [/(func)(\s+)(\w+)(\[)/, ["storage", "", "function", "punctuation"], ["@signature", "@parameters"]],
      [/(func)(\s+)(\w+)/, ["storage", "", "function"], "@signature"],
      [/func(?=\s*\()/, "storage", "@signature"],
      [/(type)(\s+)(\w+)(\[)(?=\w+(?:\s*,\s*\w+)*\s+[\w~*[])/, ["storage", "", "type", "punctuation"], "@parameters"],
      [/(type)(\s+)(?=\w)/, ["storage", ""], "@type"],
      [/(const)(\s+)(\w+)/, ["storage", "", "constant-variable"]],
      [/(var)(\s+)(\w+)(\s+)(?=[\w*[])/, ["storage", "", "variable", ""], "@type"],
      // Dentro de const ( ... ) o var ( ... ): "nombre Tipo = valor" y "nombre Tipo"
      [/^([ \t]{1,20})(?!(?:var|const|type|if|else|for|switch|case|go|defer|return|goto|break|continue|import|package|func|range|select|default|chan|map)\b)(\w+)([ \t]{1,40})(?=[A-Za-z_*[][\w.*[\]]*(?:[ \t]{1,40}=(?!=)|[ \t]{0,40}(?:\/\/|$)))/, ["", "variable", ""], "@type"],
      // var a, b Tipo
      [/(?=[A-Za-z_*[])(?<=\bvar[ \t]{1,20}(?:\w{1,60},[ \t]{0,20}){1,8}\w{1,60}[ \t]{1,20})/, "", "@type"],
      [/(struct)(\s*)(\{)/, ["storage", "", "punctuation"], "@fields"],
      [/(interface)(\s*)(\{)/, ["storage", "", "punctuation"], "@methods"],
      { include: "@expression" },
    ],
    common: [
      ...slashComments,
      [/"/, "string-punctuation", "@string"],
      [/`/, "string-punctuation", "@raw"],
      [/'(?:[^'\\]|\\.[^']*)'/, "string"],
    ],
    expression: [
      [NUMBER, "number"],
      [/\.{3}/, "operator"],
      [/(\.)(\()(type)(\))/, ["punctuation", "punctuation", "storage", "punctuation"]],
      [/(\.)(\()(?=[\w*[])/, ["punctuation", "punctuation"], "@type"],
      // Conversión a puntero: (*Tipo)(valor)
      [/\((?=\*{1,4}[\w.]+\)\()/, "punctuation", "@type"],
      // case *Tipo:
      [/\*(?=[A-Za-z_][\w.]*[ \t]{0,20}[,:])(?<=^[ \t]{0,40}case[ \t]{1,20}(?:\*?[\w.]+,[ \t]{0,20}){0,8}\*)/, "operator", "@type"],
      [/(\.)(\w+)(?=\()/, ["punctuation", "function"]],
      [/(\.)(\w+)(?=\[[^\]]*\]\()/, ["punctuation", "function"]],
      // Los literales compuestos en posiciones de expresión admiten nombres minúsculos.
      [re`${LITERAL_START}(\w+)(\.)(\w+)(?=[ \t]{0,20}\{)`, ["type", "punctuation", "type"]],
      [re`${LITERAL_START}\w+(?=[ \t]{0,20}\{)`, { cases: {
        "@keywords": "keyword", "@storage": "storage", "@constants": "constant", "@languageVars": "language-variable", "@default": "type",
      } }],
      [/\[(?=[ \t]{0,20}(?:\d[\d_]*|\.{3})?[ \t]{0,20}\][ \t]{0,20}[\w*[])/, "punctuation", ["@type", "@arrayLength"]],
      [/(map)(\[)/, ["storage", "punctuation"], ["@type", "@mapKey"]],
      [/(chan)(\s+)/, ["storage", ""], "@type"],
      [/(\.)(\w+)/, ["punctuation", "variable"]],
      [/(make|new)([ \t]{0,20})(\()/, ["function", "", "punctuation"], "@type"],
      [/\w+(?=\()/, { cases: { "@keywords": "keyword", "@storage": "storage", "@primitives": "keyword", "@default": "function" } }],
      [/\w+/, { cases: {
        "@keywords": "keyword", "@storage": "storage", "@primitives": "keyword", "@constants": "constant",
        "@languageVars": "language-variable", "@default": "variable",
      } }],
      [/:=|[-+*/%=<>!&|^]+/, "operator"],
      [/[()[\]{},;:.]/, "punctuation"],
    ],

    imports: [
      { include: "@common" },
      [/\)/, "punctuation", "@pop"],
      [/[\w.]+/, "variable"],
    ],

    // Un solo tipo
    type: [
      { include: "@common" },
      [/\*|<-/, "operator"],
      [/\[/, "punctuation", "@arrayLength"],
      [/(map)(\[)/, ["storage", "punctuation"], "@mapKey"],
      [/(chan)(\s+)/, ["storage", ""]],
      [/(struct)(\s*)(\{)/, ["storage", "", "punctuation"], ["@pop", "@fields"]],
      [/(interface)(\s*)(\{)/, ["storage", "", "punctuation"], ["@pop", "@methods"]],
      [/func(?=\s*\()/, "storage", ["@pop", "@signature"]],
      [/(\w+)(\.)(\w+)/, ["type", "punctuation", "type"], ["@pop", "@typeArgs"]],
      [/(\w+)(\s+)(?=struct\b|interface\b|func\b|map\b|[\w*[]+)(?<=\btype\s{1,20}\w+\s{1,20})/, ["type", ""]],
      [/(\w+)(\s*)(=)(\s*)(?<=\btype\s{1,20}\w+\s{0,20}=\s{0,20})/, ["type", "", "operator", ""]],
      [/\w+/, { cases: { "@primitives": "keyword", "@default": "type" } }, ["@pop", "@typeArgs"]],
      [/(?=.)|$/, "", "@pop"],
    ],
    arrayLength: [
      [/\]/, "punctuation", "@pop"],
      [/\[/, "punctuation", "@arrayLength"],
      [/(?=[;{}])|$/, "", "@pop"],
      { include: "@common" },
      { include: "@expression" },
    ],
    typeArgs: [
      [/\[(?=[\w*[])/, "punctuation", "@typeList"],
      [/(?=.)|$/, "", "@pop"],
    ],
    typeList: [[/\]/, "punctuation", "@pop"], [/,/, "punctuation"], [/(?=[\w*[])/, "", "@type"], [/$/, "", "@pop"]],
    mapKey: [[/\]/, "punctuation", "@pop"], [/(?=[\w*[])/, "", "@type"], [/$/, "", "@pop"]],

    method: [
      [/(\w+)(\[)/, ["function", "punctuation"], ["@pop", "@signature", "@parameters"]],
      [/\w+/, "function", ["@pop", "@signature"]],
      [/(?=[^\s\w])/, "", "@pop"],
    ],
    // (parámetros) y luego resultados
    signature: [
      [/(\()/, "punctuation", ["@pop", "@results", "@parameters"]],
      [/(?=[^\s(])/, "", "@pop"],
    ],
    results: [
      [/\(/, "punctuation", ["@pop", "@parameters"]],
      [/(?=[\w*[<])/, "", ["@pop", "@type"]],
      [/(?=[^\s])|$/, "", "@pop"],
    ],
    parameters: [
      { include: "@common" },
      [/^(?=(?:func|type|var|const)\s)/, "", "@pop"],
      [/[)\]]/, "punctuation", "@pop"],
      [/(\w+)(\s+)(\.{3})/, ["parameter", "", "operator"], "@type"],
      [/(\w+)(\s+)(?=[\w*[<~])/, ["parameter", ""], "@type"],
      // "a, b int": a todavía no tiene tipo
      [/(\w+)(?=\s*,(?:\s*\w+\s*,)*\s*\w+\s+(?:\.{3})?[\w*[<])/, "parameter"],
      [/\.{3}|~|\|/, "operator"],
      [/,/, "punctuation"],
      [/(?=[\w*[<])/, "", "@type"],
    ],
    // struct { Nombre string `json:"x"` }
    fields: [
      { include: "@common" },
      [/\}/, "punctuation", "@pop"],
      [/(\w+)(?=\s*,)/, "variable"],
      [/,/, "punctuation"],
      [/(\w+)(\s+)(?=[\w*[<(])/, ["variable", ""], "@type"],
      [/(?=[\w*[])/, "", "@type"],
    ],
    methods: [
      { include: "@common" },
      [/\}/, "punctuation", "@pop"],
      [/\w+(?=\()/, "function", "@signature"],
      [/[|~]/, "operator"],
      [/(?=[\w*[])/, "", "@type"],
    ],

    string: quoted('"', { extra: [[new RegExp("%[-+# 0]*[\\d*]*(?:\\.[\\d*]+)?[a-zA-Z%]"), "number"]] }),
    raw: [[/`/, "string-punctuation", "@pop"], [/[^`]+/, "string"]],
    comment,
  },
});
