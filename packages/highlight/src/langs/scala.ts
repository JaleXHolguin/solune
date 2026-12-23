import { defineLanguage } from "../define/index.ts";

// Identificadores de Scala: letras, dígitos, _ y $; tras un _ pueden seguir operadores (unary_!)
const ID = "[a-zA-Z_$][\\w$]*(?:(?<=_)[-!#%&*+/:<=>?@\\\\^|~]+)?";
const NAME = `(?:${ID}|[-!#%&*+/:<=>?@\\\\^|~]+|\`[^\`\\n]+\`)`;

export default defineLanguage({
  name: "scala",
  aliases: ["sc"],
  words: {
    keywords: ["return", "throw", "else", "if", "then", "do", "while", "for", "yield", "match", "case", "catch",
      "finally", "try"],
    modifiers: ["synchronized", "abstract", "final", "lazy", "sealed", "implicit", "override", "private",
      "protected"],
    constants: ["true", "false", "null"],
  },
  states: {
    root: [
      // Scaladoc: solo cuando /** abre la línea, como en la gramática de Shiki
      [/^(\s*)(\/\*\*)(?!\/)/, ["", "plain-comment"], "@doc"],
      [/\/\*\*\//, "plain-comment"],
      [/\/\*/, "plain-comment", "@block"],
      [/\/\/.*/, "plain-comment"],
      [/"""/, "string", "@tripleString"],
      [new RegExp(`(${ID})(""")`), ["storage", "string"], "@tripleInterpolated"],
      [new RegExp(`(${ID})(")`), ["storage", "string-punctuation"], "@interpolated"],
      [/"/, "string-punctuation", "@dstring"],
      [/'(?:[^'\\\n]|\\(?:u[\da-fA-F]{4}|[0-7]{1,3}|.))'/, "constant"],
      // Declaraciones
      [new RegExp(`\\b(def)\\b(\\s*)(${NAME})?`), ["declaration", "", "function"]],
      [new RegExp(`\\b(?:(case)(\\s+))?(class|object|enum|trait)\\b(\\s*)(${NAME})?`),
        ["declaration", "", "declaration", "", "scala-class"]],
      [new RegExp(`(?<!\\.)\\b(type)\\b(\\s*)(${NAME})?`), ["declaration", "", "type"]],
      [new RegExp(`\\b(val|var)\\b(?=\\s*(?:${NAME})?\\()`), "declaration"],
      [new RegExp(`\\b(val|var)\\b(\\s*)(${NAME}(?:\\s*,\\s*${NAME})*)?(?!")`), ["declaration", "", "base-variable"]],
      [/\b(package)(\s+)(object)\b(\s*)([\w$]*)/, ["declaration", "", "declaration", "", "type"]],
      [/\b(package|import|export)(\s+)/, ["declaration", ""], "@imports"],
      [/\b(given)\b/, "declaration"],
      [/\b(extends|with|derives|new)\b/, "declaration"],
      [/^(\s*)(extension)(?=\s+[([])/, ["", "declaration"]],
      [/(?<=\(\s{0,20})using(?=\s)/, "declaration"],
      [/(?<![^\s])(?:transparent|opaque|infix|open|inline|into)\b(?=[a-z\s]{0,40}\b(?:def|val|var|given|type|class|trait|object|enum)\b)/, "storage"],
      [/@(?:volatile|transient|native)\b/, "storage"],
      [/\b(?:class|isInstance|asInstance)Of\b/, "builtin-function"],
      [/(\.)(type)(?![\w$])/, ["", "storage"]],
      [/\b(?:this|super)\b/, "language-variable"],
      [/\b(?:0[xX][\da-fA-F_]+|\d[\d_]*(?:\.\d[\d_]*)?(?:[eE][+-]?\d+)?|\.\d[\d_]*(?:[eE][+-]?\d+)?)[lLfFdD]?\b/, "number"],
      // Parámetro: nombre en minúscula seguido de ": "
      [new RegExp(`(?<![\\w$.])([a-z_$][\\w$]*|\`[^\`\\n]+\`)(\\s*)(:)(?=\\s)`), ["parameter", "", ""]],
      [/[A-Z][\w$]*/, "scala-class"],
      [/[a-z_$][\w$]*/, { cases: { "@keywords": "keyword", "@modifiers": "modifier", "@constants": "language-constant", "@default": "" } }],
      [/`[^`\n]+`/, ""],
      [/[{}]/, "punctuation"],
      [/[()[\],;.]/, ""],
      // Operadores: los de comparación y aritmética son keyword.operator.comparison y .arithmetic
      [/[-!#%&*+/:<=>?@\\^|~]{3,}/, "type-operator"],
      [/&&|\|\||[!<=>]=/, "operator"],
      [/[-!#%&*+/:<=>?@\\^|~]{2}/, "type-operator"],
      [/[-!%*+/~<=>]/, "operator"],
      [/[:#?@\\^|&]/, "type-operator"],
    ],
    // package a.b.c e import a.b.{C, d => e}: hasta el fin de línea o ;
    imports: [
      [/$|;/, "", "@pop"],
      [/\/\/.*/, "plain-comment"],
      [/\b(?:given)\b/, "storage"],
      [/(\s)(as)(\s)/, ["", "storage", ""]],
      [/[A-Z][\w$]*/, "scala-class"],
      [/[a-z_$][\w$]*|`[^`\n]+`/, "package"],
      [/\./, "punctuation"],
      [/=>/, "storage"],
      [/[^\s;]/, ""],
    ],
    doc: [
      [/\*\//, "plain-comment", "@pop"],
      [/(@param)(\s+)(\S+)/, ["doc-tag", "", "parameter"]],
      [/(@t(?:param|hrows))(\s+)(\S+)/, ["doc-tag", "", "doc-type"]],
      [/@(?:return|see|note|example|constructor|usecase|author|version|since|todo|deprecated|migration|define|inheritdoc|groupname|groupprio|groupdesc|group|contentDiagram|documentable|syntax)\b/, "doc-tag"],
      [/(\[\[)([^\]\n]+)(\]\])/, ["comment", "doc-string", "comment"]],
      [/[^@*[\n]+|[@*[]/, "plain-comment"],
    ],
    block: [
      [/\*\//, "plain-comment", "@pop"],
      [/\/\*/, "plain-comment", "@block"],
      [/[^*/\n]+|[*/]/, "plain-comment"],
    ],
    dstring: [
      [/"/, "string-punctuation", "@pop"],
      [/\\(?:[btnfr"'\\]|[0-7]{1,3}|u[\da-fA-F]{4})/, "escape"],
      [/$/, "", "@pop"],
      [/[^"\\\n]+|\\/, "quoted-string"],
    ],
    interpolated: [
      [/"/, "string-punctuation", "@pop"],
      [/\$\$|\\(?:[btnfr"'\\]|[0-7]{1,3}|u[\da-fA-F]{4})/, "escape"],
      [/(\$)([a-zA-Z_][\w]*)/, ["punctuation", ""]],
      [/\$\{/, "punctuation", "@interpolation"],
      [/$/, "", "@pop"],
      [/[^"\\$\n]+|[\\$]/, "string"],
    ],
    tripleString: [
      [/"""(?!")/, "string", "@pop"],
      [/\\(?:\\|u[\da-fA-F]{4})/, "escape"],
      [/[^"\\]+|["\\]/, "quoted-string"],
    ],
    tripleInterpolated: [
      [/"""(?!")/, "string", "@pop"],
      [/\$\$|\$"/, "escape"],
      [/(\$)([a-zA-Z_][\w]*)/, ["punctuation", ""]],
      [/\$\{/, "punctuation", "@interpolation"],
      [/[^"$]+|["$]/, "string"],
    ],
    interpolation: [
      [/\}/, "punctuation", "@pop"],
      [/\{/, "punctuation", "@braces"],
      { include: "@root" },
    ],
    braces: [
      [/\}/, "punctuation", "@pop"],
      [/\{/, "punctuation", "@braces"],
      { include: "@root" },
    ],
  },
});
