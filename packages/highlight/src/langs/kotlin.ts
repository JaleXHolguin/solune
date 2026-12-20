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
      [/\/\*\*(?!\/)/, "plain-comment", "@doc"],
      ...slashComments,
      [/^#!.*/, "plain-comment"],
      [/(package|import)(\s+)([\w.`]+)(\.\*)?/, ["declaration", "", "package", "package"]],
      // Etiquetas: return@map   loop@ while (true)
      [/(?<=\w)@(?:(?!(?:while|for|do)\b)\w+)?/, ""],
      [/(@)(\w+)(:)([\w.]+)/, ["plain-type", "storage", "", "plain-type"]],
      [/@[\w.]+/, "plain-type"],
      // val Receptor.nombre
      [/(val|var)(\s+)([A-Z]\w*)(?=(?:<[^>]*>)?\??\.\w)/, ["storage", "", "plain-type"]],
      [/((?:class|interface|object)\s+)(\w+)/, ["storage", "plain-type"], "@classHead"],
      [/(typealias)(\s+)(\w+)/, ["declaration", "", "plain-type"]],
      // fun <T> Receptor.nombre(
      [/(fun)(\s*)(?=<)/, ["storage", ""], "@generics"],
      [/(?<=\bfun\s[^=({]{0,200})(\.)?([A-Z]\w*)(?=(?:<[^>]*>)?\??(?:\.\w+)+\s*\()/, ["", "plain-type"]],
      [/(?<=\bfun\s[^=({]{0,200})(\w+|`[^`]*`)(?=\s*\()/, "function-name"],
      { include: "@expression" },
    ],
    expression: [
      [/"""/, "string-punctuation", "@rawString"],
      [/"/, "string-punctuation", "@string"],
      [/'(?:[^'\\]|\\.[^']*)'/, "string"],
      [NUMBER, "number"],
      [/(::)(class)\b/, ["", "function-name"]],
      [/(::)(\w+)/, ["", "function-name"]],
      // Tras un punto, "get" o "value" son nombres, no palabras clave
      [/(\.)([a-zA-Z_]\w*)(?=<[\w\s,.?<>*]*>\s*[({])/, ["", "function-name"], "@generics"],
      [/(\.)([a-zA-Z_]\w*)(?=\s*\(|\s+\{)/, ["", "function-name"]],
      [/(\.)([a-zA-Z_]\w*)/, ["", ""]],
      [/(as\??|is)(\s+)(?=(?:[a-z]\w*\.)*[A-Z])/, ["storage", ""], "@type"],
      // : (A, B) -> C
      [/(->)(\s*)(?=[A-Z])(?<=(?:[:=.,(<]|\bsuspend)\s{0,9}\([^()]{0,200}\)\s{0,9}->\s{0,9})/, ["storage", ""], "@type"],
      // a: Tipo<X>   a: (A, B) -> C   a: ((A) -> B)?
      [/(:)(\s*)(?=\w|\((?:\(|[^()]*(?:\([^()]*\)[^()]*)?\)\s*->))/, ["", ""], "@type"],
      // "A : B<C> {" hereda; "lista<C> {" llama
      [/[A-Z]\w*(?=<[\w\s,.?<>*]*>\s*(?:\{|::))/, "plain-type", "@generics"],
      // class X : A, B {   class X : A by a, B by b
      [/[A-Z]\w*(?=\s+(?:by\s|\{))(?<=[:,]\s{1,40}\w+)/, "plain-type"],
      [/\w+(?=<[\w\s,.?<>*]*>\s*[({])/, "function-name", "@generics"],
      // Palabras que solo son clave en ciertos sitios: set(value)   data = 1
      [/(?:value(?!\s+class)|data(?!\s+(?:class|object)))\b(?!\s*[({])|(?:inner|open|expect|actual|get|set|init|annotation|operator|by|where|constructor|final|infix|override)(?=\s*[.),;:=+\-*/%<>\]?!&|}])/, ""],
      [/(?:get|set|value|open|constructor|annotation)(?=\s*\()(?<=[=(,{>]\s{0,9}\w+)|(?:get|annotation)(?=\(")/, "function-name"],
      [/<(?=(?:(?:out|in)\s+)?[A-Z][\w\s,.?<>*]*>)/, "", "@typeArgs"],
      // Con paréntesis o con lambda final: map { }
      [/\w+(?=\s*[({])/, { cases: { "@keywords": "keyword", "@storage": "storage", "@languageVars": "language-variable", "@constants": "constant", "@default": "function-name" } }],
      [/[a-zA-Z_\xC0-\u{10FFFF}][\w\xC0-\u{10FFFF}]*/u, { cases: { "@keywords": "keyword", "@storage": "modifier", "@languageVars": "language-variable", "@constants": "constant", "@default": "" } }],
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
      [/([\w.]*)(\()(?=\(|[^()]*(?:\([^()]*\)[^()]*)?\)\s*->)/, ["plain-type", ""], ["@pop", "@typeParens"]],
      [/(?:this|super)(?=\()/, "language-variable", "@pop"],
      [/[\w.]+(?=\s*[({])/, "plain-type", "@pop"],
      [/[\w.]+/, "plain-type", ["@pop", "@typeEnd"]],
      [/(?=.)|$/, "", "@pop"],
    ],
    typeEnd: [[/</, "", ["@pop", "@typeArgs"]], [/(?=.)|$/, "", "@pop"]],
    typeParens: [
      [/\)/, "", "@pop"],
      [/\(/, "", "@typeParens"],
      [/</, "", "@typeArgs"],
      [/->|(?:suspend|vararg)\b/, "storage"],
      [/\w+(?=\s*:)/, ""],
      [/\w+/, "plain-type"],
      [/[\s,.?*:&@]+/, ""],
      [/(?=.)|$/, "", "@pop"],
    ],
    typeArgs: [
      [/>/, "", "@pop"],
      [/</, "", "@typeArgs"],
      [/(?:out|in|reified)\b/, "storage"],
      [/->/, "storage"],
      [/\w+/, "plain-type"],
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
      [/\*\//, "plain-comment", "@pop"],
      [/(@(?:throws|exception|see|param|property|sample))(\s+)([\w.]+)/, ["doc-tag", "plain-comment", "doc-type"]],
      [/@\w+/, "doc-tag"],
      [/[^*@]+|[*@]/, "plain-comment"],
    ],
    string: quoted('"', { extra: interpolations }),
    rawString: [...interpolations, [/"""/, "string-punctuation", "@pop"], [/[^"$]+|["$]/, "string"]],
    // Los comentarios de bloque de Kotlin se anidan
    comment: [[/\*\//, "plain-comment", "@pop"], [/\/\*/, "plain-comment", "@comment"], [/[^*/]+|[*/]/, "plain-comment"]],
  },
});
