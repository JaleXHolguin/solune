import { defineLanguage, re } from "../define/index.ts";
import { NUMBER, quoted, comment, slashComments } from "./shared.ts";

const LITERAL_START = String.raw`(?<=(?:^|[(:,{\[]|:=|(?<![!=<>+\-*/%&|^])=|(?<!&)&|\b(?:return|case))[ \t]{0,30})`;

export default defineLanguage({
  name: "go",
  aliases: ["golang"],
  words: {
    keywords: ["if", "else", "for", "range", "switch", "case", "default", "return", "break", "continue", "goto",
      "fallthrough", "go", "defer", "select"],
    storage: ["var", "const", "type", "func", "struct", "interface", "map", "chan", "package"],
    primitives: ["string", "bool", "byte", "rune", "error", "uintptr", "int", "int8", "int16", "int32", "int64", "uint",
      "uint8", "uint16", "uint32", "uint64", "float32", "float64", "complex64", "complex128"],
    constants: ["true", "false", "iota"],
    languageVars: ["nil"],
  },
  states: {
    root: [
      { include: "@common" },
      [/(package)(\s+)(\w+)/, ["storage", "", "plain-type"]],
      [/(import)(\s*)(\()/, ["flow-keyword", "", "sign"], "@imports"],
      [/import\b/, "flow-keyword"],
      // func (f *Foo) Nombre[T any](a, b int) (string, error)
      [/(func)(\s*)(\()(?=[^()]*\)\s*\w+\s*[(\[])/, ["declaration", "", "sign"], ["@method", "@parameters"]],
      [/(func)(\s+)(\w+)(\[)/, ["declaration", "", "go-function", "sign"], ["@signature", "@parameters"]],
      [/(func)(\s+)(\w+)/, ["declaration", "", "go-function"], "@signature"],
      [/func(?=\s*\()/, "declaration", "@signature"],
      [/(type)(\s+)(\w+)(\[)(?=\w+(?:\s*,\s*\w+)*\s+[\w~*[])/, ["storage", "", "plain-type", "sign"], "@parameters"],
      [/(type)(\s+)(?=\w)/, ["declaration", ""], "@type"],
      [/(const)(\s+)(\w+)/, ["declaration", "", "constant-variable"]],
      [/(var)(\s+)(\w+)(\s+)(?=[\w*[])/, ["declaration", "", "plain-variable", ""], "@type"],
      // Dentro de const ( ... ) o var ( ... ): "nombre Tipo = valor" y "nombre Tipo"
      [/^([ \t]{1,20})(?!(?:var|const|type|if|else|for|switch|case|go|defer|return|goto|break|continue|import|package|func|range|select|default|chan|map)\b)(\w+)([ \t]{1,40})(?=[A-Za-z_*[][\w.*[\]]*(?:[ \t]{1,40}=(?!=)|[ \t]{0,40}(?:\/\/|$)))/, ["", "plain-variable", ""], "@type"],
      // var a, b Tipo
      [/(?=[A-Za-z_*[])(?<=\bvar[ \t]{1,20}(?:\w{1,60},[ \t]{0,20}){1,8}\w{1,60}[ \t]{1,20})/, "", "@type"],
      [/(struct)(\s*)(\{)/, ["declaration", "", "sign"], "@fields"],
      [/(interface)(\s*)(\{)/, ["declaration", "", "sign"], "@methods"],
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
      [/(\.)(\()(type)(\))/, ["sign", "sign", "storage", "sign"]],
      [/(\.)(\()(?=[\w*[])/, ["sign", "sign"], "@type"],
      // Conversión a puntero: (*Tipo)(valor)
      [/\((?=\*{1,4}[\w.]+\)\()/, "sign", "@type"],
      // case *Tipo:
      [/\*(?=[A-Za-z_][\w.]*[ \t]{0,20}[,:])(?<=^[ \t]{0,40}case[ \t]{1,20}(?:\*?[\w.]+,[ \t]{0,20}){0,8}\*)/, "operator", "@type"],
      [/(\.)(\w+)(?=\()/, ["sign", "go-function"]],
      [/(\.)(\w+)(?=\[[^\]]*\]\()/, ["sign", "go-function"]],
      // Los literales compuestos en posiciones de expresión admiten nombres minúsculos.
      [re`${LITERAL_START}(\w+)(\.)(\w+)(?=[ \t]{0,20}\{)`, ["plain-type", "sign", "plain-type"]],
      [re`${LITERAL_START}\w+(?=[ \t]{0,20}\{)`, { cases: {
        "@keywords": "flow-keyword", "@storage": "storage", "@constants": "constant", "@languageVars": "language-constant", "@default": "plain-type",
      } }],
      [/\[(?=[ \t]{0,20}(?:\d[\d_]*|\.{3})?[ \t]{0,20}\][ \t]{0,20}[\w*[])/, "sign", ["@type", "@arrayLength"]],
      [/(map)(\[)/, ["storage", "sign"], ["@type", "@mapKey"]],
      [/(chan)(\s+)/, ["storage", ""], "@type"],
      [/(\.)(\w+)/, ["sign", "plain-variable"]],
      [/(make|new)([ \t]{0,20})(\()/, ["go-function", "", "sign"], "@type"],
      [/\w+(?=\()/, { cases: { "@keywords": "flow-keyword", "@storage": "storage", "@primitives": "flow-keyword", "@default": "go-function" } }],
      [/\w+/, { cases: {
        "@keywords": "flow-keyword", "@storage": "storage", "@primitives": "flow-keyword", "@constants": "constant",
        "@languageVars": "language-constant", "@default": "plain-variable",
      } }],
      [/:=|[-+*/%=<>!&|^]+/, "operator"],
      [/[()[\]{},;:.]/, "sign"],
    ],

    imports: [
      { include: "@common" },
      [/\)/, "sign", "@pop"],
      [/[\w.]+/, "plain-variable"],
    ],

    // Un solo tipo
    type: [
      { include: "@common" },
      [/\*|<-/, "operator"],
      [/\[/, "sign", "@arrayLength"],
      [/(map)(\[)/, ["storage", "sign"], "@mapKey"],
      [/(chan)(\s+)/, ["storage", ""]],
      [/(struct)(\s*)(\{)/, ["declaration", "", "sign"], ["@pop", "@fields"]],
      [/(interface)(\s*)(\{)/, ["declaration", "", "sign"], ["@pop", "@methods"]],
      [/func(?=\s*\()/, "declaration", ["@pop", "@signature"]],
      [/(\w+)(\.)(\w+)/, ["plain-type", "sign", "plain-type"], ["@pop", "@typeArgs"]],
      [/(\w+)(\s+)(?=struct\b|interface\b|func\b|map\b|[\w*[]+)(?<=\btype\s{1,20}\w+\s{1,20})/, ["plain-type", ""]],
      [/(\w+)(\s*)(=)(\s*)(?<=\btype\s{1,20}\w+\s{0,20}=\s{0,20})/, ["plain-type", "", "operator", ""]],
      [/\w+/, { cases: { "@primitives": "storage", "@default": "plain-type" } }, ["@pop", "@typeArgs"]],
      [/(?=.)|$/, "", "@pop"],
    ],
    arrayLength: [
      [/\]/, "sign", "@pop"],
      [/\[/, "sign", "@arrayLength"],
      [/(?=[;{}])|$/, "", "@pop"],
      { include: "@common" },
      { include: "@expression" },
    ],
    typeArgs: [
      [/\[(?=[\w*[])/, "sign", "@typeList"],
      [/(?=.)|$/, "", "@pop"],
    ],
    typeList: [[/\]/, "sign", "@pop"], [/,/, "sign"], [/(?=[\w*[])/, "", "@type"], [/$/, "", "@pop"]],
    mapKey: [[/\]/, "sign", "@pop"], [/(?=[\w*[])/, "", "@type"], [/$/, "", "@pop"]],

    method: [
      [/(\w+)(\[)/, ["go-function", "sign"], ["@pop", "@signature", "@parameters"]],
      [/\w+/, "go-function", ["@pop", "@signature"]],
      [/(?=[^\s\w])/, "", "@pop"],
    ],
    // (parámetros) y luego resultados
    signature: [
      [/(\()/, "sign", ["@pop", "@results", "@parameters"]],
      [/(?=[^\s(])/, "", "@pop"],
    ],
    results: [
      [/\(/, "sign", ["@pop", "@parameters"]],
      [/(?=[\w*[<])/, "", ["@pop", "@type"]],
      [/(?=[^\s])|$/, "", "@pop"],
    ],
    parameters: [
      { include: "@common" },
      [/^(?=(?:func|type|var|const)\s)/, "", "@pop"],
      [/[)\]]/, "sign", "@pop"],
      [/(\w+)(\s+)(\.{3})/, ["parameter", "", "operator"], "@type"],
      [/(\w+)(\s+)(?=[\w*[<~])/, ["parameter", ""], "@type"],
      // "a, b int": a todavía no tiene tipo
      [/(\w+)(?=\s*,(?:\s*\w+\s*,)*\s*\w+\s+(?:\.{3})?[\w*[<])/, "parameter"],
      [/\.{3}|~|\|/, "operator"],
      [/,/, "sign"],
      [/(?=[\w*[<])/, "", "@type"],
    ],
    // struct { Nombre string `json:"x"` }
    fields: [
      { include: "@common" },
      [/\}/, "sign", "@pop"],
      [/(\w+)(?=\s*,)/, "plain-variable"],
      [/,/, "sign"],
      [/(\w+)(\s+)(?=[\w*[<(])/, ["plain-variable", ""], "@type"],
      [/(?=[\w*[])/, "", "@type"],
    ],
    methods: [
      { include: "@common" },
      [/\}/, "sign", "@pop"],
      [/\w+(?=\()/, "go-function", "@signature"],
      [/[|~]/, "operator"],
      [/(?=[\w*[])/, "", "@type"],
    ],

    string: quoted('"', { extra: [[new RegExp("%[-+# 0]*[\\d*]*(?:\\.[\\d*]+)?[a-zA-Z%]"), "number"]] }),
    raw: [[/`/, "string-punctuation", "@pop"], [/[^`]+/, "string"]],
    comment,
  },
});
