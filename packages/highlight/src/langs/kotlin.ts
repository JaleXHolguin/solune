import { defineLanguage, type Rule } from "../define/index.ts";
import { NUMBER, quoted, slashComments } from "./shared.ts";

const interpolations: Rule[] = [
  [/\$\{/, "interpolation", "@interpolated"],
  [/\$[a-zA-Z_]\w*/, "variable"],
];

export default defineLanguage({
  name: "kotlin",
  aliases: ["kt", "kts"],
  words: {
    keywords: ["if", "else", "when", "for", "while", "do", "return", "throw", "try", "catch", "finally", "break", "continue"],
    storage: ["val", "var", "fun", "class", "interface", "object", "typealias", "package", "import", "as", "is", "in", "by",
      "constructor", "init", "get", "set", "where", "companion", "data", "enum", "sealed", "annotation", "open", "abstract",
      "final", "override", "private", "protected", "public", "internal", "inline", "noinline", "crossinline", "suspend",
      "operator", "infix", "tailrec", "const", "lateinit", "vararg", "reified", "inner", "external", "value", "expect", "actual"],
    languageVars: ["this", "super", "null"],
    constants: ["true", "false"],
  },
  states: {
    root: [
      [/\/\*\*(?!\/)/, "comment", "@doc"],
      ...slashComments,
      [/^#!.*/, "comment"],
      [/(package|import)(\s+)([\w.`]+)(\.\*)?/, ["storage", "", "package", "package"]],
      // Etiquetas: return@map   loop@ while (true)
      [/(?<=\w)@(?:(?!(?:while|for|do)\b)\w+)?/, ""],
      [/(@)(\w+)(:)([\w.]+)/, ["type", "storage", "", "type"]],
      [/@[\w.]+/, "type"],
      // val Receptor.nombre
      [/(val|var)(\s+)([A-Z]\w*)(?=(?:<[^>]*>)?\??\.\w)/, ["storage", "", "type"]],
      [/((?:class|interface|object)\s+)(\w+)/, ["storage", "type"], "@classHead"],
      [/(typealias)(\s+)(\w+)/, ["storage", "", "type"]],
      // fun <T> Receptor.nombre(
      [/(fun)(\s*)(?=<)/, ["storage", ""], "@generics"],
      [/(?<=\bfun\s[^=({]{0,200})(\.)?([A-Z]\w*)(?=(?:<[^>]*>)?\??(?:\.\w+)+\s*\()/, ["", "type"]],
      [/(?<=\bfun\s[^=({]{0,200})(\w+|`[^`]*`)(?=\s*\()/, "function"],
      { include: "@expression" },
    ],
    expression: [
      [/"""/, "string-punctuation", "@rawString"],
      [/"/, "string-punctuation", "@string"],
      [/'(?:[^'\\]|\\.[^']*)'/, "string"],
      [NUMBER, "number"],
      [/(::)(class)\b/, ["", "storage"]],
      [/(::)(\w+)/, ["", "function"]],
      // Tras un punto, "get" o "value" son nombres, no palabras clave
      [/(\.)([a-zA-Z_]\w*)(?=<[\w\s,.?<>*]*>\s*[({])/, ["", "function"], "@generics"],
      [/(\.)([a-zA-Z_]\w*)(?=\s*\(|\s+\{)/, ["", "function"]],
      [/(\.)([a-zA-Z_]\w*)/, ["", ""]],
      [/(as\??|is)(\s+)(?=(?:[a-z]\w*\.)*[A-Z])/, ["storage", ""], "@type"],
      // : (A, B) -> C
      [/(->)(\s*)(?=[A-Z])(?<=(?:[:=.,(<]|\bsuspend)\s{0,9}\([^()]{0,200}\)\s{0,9}->\s{0,9})/, ["storage", ""], "@type"],
      // a: Tipo<X>   a: (A, B) -> C   a: ((A) -> B)?
      [/(:)(\s*)(?=\w|\((?:\(|[^()]*(?:\([^()]*\)[^()]*)?\)\s*->))/, ["", ""], "@type"],
      // "A : B<C> {" hereda; "lista<C> {" llama
      [/[A-Z]\w*(?=<[\w\s,.?<>*]*>\s*(?:\{|::))/, "type", "@generics"],
      // class X : A, B {   class X : A by a, B by b
      [/[A-Z]\w*(?=\s+(?:by\s|\{))(?<=[:,]\s{1,40}\w+)/, "type"],
      [/\w+(?=<[\w\s,.?<>*]*>\s*[({])/, "function", "@generics"],
      // Palabras que solo son clave en ciertos sitios: set(value)   data = 1
      [/(?:value(?!\s+class)|data(?!\s+(?:class|object)))\b(?!\s*[({])|(?:inner|open|expect|actual|get|set|init|annotation|operator|by|where|constructor|final|infix|override)(?=\s*[.),;:=+\-*/%<>\]?!&|}])/, ""],
      [/(?:get|set|value|open|constructor|annotation)(?=\s*\()(?<=[=(,{>]\s{0,9}\w+)|(?:get|annotation)(?=\(")/, "function"],
      [/<(?=(?:(?:out|in)\s+)?[A-Z][\w\s,.?<>*]*>)/, "", "@typeArgs"],
      // Con paréntesis o con lambda final: map { }
      [/\w+(?=\s*[({])/, { cases: { "@keywords": "keyword", "@storage": "storage", "@languageVars": "language-variable", "@constants": "constant", "@default": "function" } }],
      [/[a-zA-Z_\xC0-\u{10FFFF}][\w\xC0-\u{10FFFF}]*/u, { cases: { "@keywords": "keyword", "@storage": "storage", "@languageVars": "language-variable", "@constants": "constant", "@default": "" } }],
      [/->/, "storage"],
      [/\.\.<?|\+\+|--/, "type-operator"],
      [/\?:/, ""],
      [/[-+*/%=<>!&|]+/, "operator"],
      [/[{}()[\],;.:?]/, ""],
    ],
    classHead: [
      [/</, "", "@typeArgs"],
      [/:/, "", ["@pop", "@type"]],
      [/(?=\S)|$/, "", "@pop"],
    ],
    generics: [[/</, "", ["@pop", "@typeArgs"]], [/(?=\S)|$/, "", "@pop"]],
    type: [
      [/\s+/, ""],
      [/suspend\b/, "storage"],
      [/([\w.]*)(\()(?=\(|[^()]*(?:\([^()]*\)[^()]*)?\)\s*->)/, ["type", ""], ["@pop", "@typeParens"]],
      [/(?:this|super)(?=\()/, "language-variable", "@pop"],
      [/[\w.]+(?=\s*[({])/, "type", "@pop"],
      [/[\w.]+/, "type", ["@pop", "@typeEnd"]],
      [/(?=.)|$/, "", "@pop"],
    ],
    typeEnd: [[/</, "", ["@pop", "@typeArgs"]], [/(?=.)|$/, "", "@pop"]],
    typeParens: [
      [/\)/, "", "@pop"],
      [/\(/, "", "@typeParens"],
      [/</, "", "@typeArgs"],
      [/->|(?:suspend|vararg)\b/, "storage"],
      [/\w+(?=\s*:)/, ""],
      [/\w+/, "type"],
      [/[\s,.?*:&@]+/, ""],
      [/(?=.)|$/, "", "@pop"],
    ],
    typeArgs: [
      [/>/, "", "@pop"],
      [/</, "", "@typeArgs"],
      [/(?:out|in|reified)\b/, "storage"],
      [/->/, "storage"],
      [/\w+/, "type"],
      [/[\s,.?*:&()]+/, ""],
      [/(?=.)|$/, "", "@pop"],
    ],

    interpolated: [
      [/\}/, "interpolation", "@pop"],
      [/\{/, "", "@braces"],
      { include: "@expression" },
    ],
    braces: [[/\}/, "", "@pop"], [/\{/, "", "@braces"], { include: "@expression" }],
    doc: [
      [/\*\//, "comment", "@pop"],
      [/(@(?:throws|exception|see|param|property|sample))(\s+)([\w.]+)/, ["doc-tag", "comment", "doc-type"]],
      [/@\w+/, "doc-tag"],
      [/[^*@]+|[*@]/, "comment"],
    ],
    string: quoted('"', { extra: interpolations }),
    rawString: [...interpolations, [/"""/, "string-punctuation", "@pop"], [/[^"$]+|["$]/, "string"]],
    // Los comentarios de bloque de Kotlin se anidan
    comment: [[/\*\//, "comment", "@pop"], [/\/\*/, "comment", "@comment"], [/[^*/]+|[*/]/, "comment"]],
  },
});
