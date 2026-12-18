import { defineLanguage, re } from "../define/index.ts";
import { comment, NUMBER, quoted } from "./shared.ts";

const PRIMITIVE = /(?:bool|byte|char|decimal|double|dynamic|float|int|long|nint|nuint|object|sbyte|short|string|uint|ulong|ushort|void|var)\b/;
const ID = String.raw`@?[a-zA-Z_\xC0-\u{10FFFF}][\w\xC0-\u{10FFFF}]*`;
/** "Tipo nombre": antes hay un tipo, no una palabra como return. */
const TYPED = String.raw`(?<=(?:[\w>\]]|(?<=[\w>\]])\?)\s{1,20})(?<!=>\s{1,20})(?<!\b(?:return|throw|new|else|case|is|as|await|yield|in|not|and|or|using|namespace|goto|select|where|when|static|public|private|protected|internal|readonly|partial|class|struct|record|ref|out|params|this|async|abstract|sealed|virtual|override|extern|unsafe|volatile|required|const)\s{1,20})`;
const NOT_OPERATOR = String.raw`(?!(?:is|as|in|and|or|when|where|select|equals|on|into|by|join|from|orderby|group|switch|with|new|default|typeof|nameof|sizeof|checked|unchecked|stackalloc|await|this|base|true|false|null)\b)`;
const GENERIC_CONTENT = String.raw`[\w \t,.?<>()[\]*:]{1,250}`;
const GENERICS = `<${GENERIC_CONTENT}>`;
const QUALIFIER = String.raw`(?:${ID}(?:${GENERICS})?\.)`;
const MEMBER_END = String.raw`[ \t]{0,20}(?:[(\[{]|=>)`;

export default defineLanguage({
  name: "csharp",
  aliases: ["cs", "c#"],
  words: {
    keywords: ["if", "else", "for", "foreach", "while", "do", "switch", "case", "return", "break", "continue", "try",
      "catch", "finally", "throw", "goto", "using", "yield", "lock", "in"],
    storage: ["public", "private", "protected", "internal", "static", "readonly", "const", "abstract", "sealed", "virtual",
      "override", "async", "partial", "extern", "unsafe", "volatile", "event", "delegate", "class", "struct", "interface", "enum", "record",
      "namespace", "where", "params", "ref", "out", "operator", "implicit", "explicit", "required", "fixed",
      "bool", "byte", "char", "decimal", "double", "dynamic", "float", "int", "long", "nint", "nuint", "object", "sbyte", "short",
      "string", "uint", "ulong", "ushort", "void", "var"],
    operators: ["new", "default", "is", "as", "await", "typeof", "nameof", "sizeof", "stackalloc", "checked", "unchecked", "when", "with", "and", "or", "not",
      "from", "select", "orderby", "into", "join", "equals", "ascending", "descending"],
    languageVars: ["this", "base"],
    constants: ["true", "false"],
  },
  states: {
    root: [
      { include: "@comments" },
      [/^(\s*#)(\s*)(pragma\s+warning\s+\w+|pragma)\b/, ["punctuation", "", "storage"], "@pragma"],
      [/^(\s*#)(\s*)(region|endregion|error|warning)\b(.*)/, ["punctuation", "", "storage", "string"]],
      [/^(\s*#)(\s*)(if|elif)\b/, ["punctuation", "", "storage"], "@condition"],
      [/^(\s*#)(\s*)(\w+)((?:(?!\/\/).)*)/, ["punctuation", "", "storage", "package"]],
      [/(using)(\s+)(static\s+)?(?=[A-Z][\w.]*\s*[;=])/, ["keyword", "", "storage"], "@path"],
      [/(namespace)(\s+)/, ["storage", ""], "@path"],
      [/(class|struct|interface|enum|record(?:\s+(?:class|struct))?)(\s+)(\w+)/, ["storage", "", "type"], "@typeHead"],
      // [Atributo(...)]
      [re`(\[)(?<=^[ \t]{0,20}\[)(?=[ \t]{0,20}${ID})(?:(assembly|return|module|field)(:))?`, ["punctuation", "storage", "punctuation"], "@attribute"],
      // Métodos y constructores
      [re`${TYPED}${NOT_OPERATOR}${ID}(?=(?:${GENERICS})?\.${QUALIFIER}{0,7}${ID}(?:${GENERICS})?${MEMBER_END})`, "type", "@interfacePath"],
      [re`${TYPED}${NOT_OPERATOR}${ID}(?=[ \t]{0,20}(?:${GENERICS}[ \t]{0,20})?\((?![ \t]{0,20}[\d"]))`, "function", "@methodHead"],
      [/(?<=\b(?:public|private|protected|internal|static)\s{1,20})(\w+)(?=\s*\()/, "function", "@methodHead"],
      // Propiedades
      [new RegExp(String.raw`${TYPED}${NOT_OPERATOR}(\w+)(?=\s*(?:\{|=>|$))`), "package"],
      { include: "@expression" },
    ],
    condition: [
      [/$/, "", "@pop"],
      { include: "@comments" },
      [/\w+/, "package"],
      [/[!=&|]+/, "operator"],
      [/[()]/, "punctuation"],
    ],
    pragma: [
      [/$/, "", "@pop"],
      { include: "@comments" },
      [NUMBER, "number"],
      [/[^\s/][^\s/]*|[ \t]+|\//, ""],
    ],
    comments: [
      [/\/\/\/(?!\/)/, "comment", "@doc"],
      [/\/\/.*/, "comment"],
      [/\/\*/, "comment", "@comment"],
    ],
    doc: [
      [/(<\/?)([\w.]+)/, ["doc-punctuation", "doc-name"], "@docTag"],
      [/[^<]+|</, "doc-comment"],
      [/$/, "", "@pop"],
    ],
    docTag: [
      [/\/?>/, "doc-punctuation", "@pop"],
      [/\w+(?==)/, "doc-attribute"],
      [/=/, "doc-punctuation"],
      [/"[^"]*"?/, "doc-string"],
      [/$/, "", "@pop"],
    ],

    expression: [
      { include: "@strings" },
      [NUMBER, "number"],
      [/null\b/, "csharp-null"],
      // Palabras de LINQ y de patrones usadas como nombre: where.Trim()   f(from, select)
      [/(?:where|when|from|select|into|join|equals|with)\b(?=[ \t]{0,20}(?:[.,;)?]|[+!=]=?[ \t]))/, "variable"],
      [/(?:get|set|init|add|remove)(?=\s*(?:;|=>|\{|$))/, "storage"],
      { include: "@types" },
      [re`(?<=[(,][ \t]{0,20})(${ID})([ \t]{0,20})(:)(?!:)`, ["csharp-parameter", "", "punctuation"]],
      // Nombre declarado: "Tipo nombre ="
      [new RegExp(String.raw`${TYPED}${NOT_OPERATOR}([a-zA-Z_@]\w*)(?=\s*(?:=(?![=>])|[;,)]|in\b))`), "declared-variable"],
      [re`${ID}(?=[ \t]{0,20}=>)`, { cases: { "@constants": "constant", "@languageVars": "language-variable", "@default": "csharp-parameter" } }],
      [new RegExp(String.raw`(\??\.)(\w+)(?=\s*(?:${GENERICS}\s*)?\()`), ["accessor", "function"]],
      [/(\??\.)(\w+)/, ["accessor", "object"]],
      [new RegExp(String.raw`\w+(?=\s*(?:${GENERICS}\s*)?\()`), { cases: {
        "@keywords": "keyword", "@storage": "storage", "@operators": "type-operator", "@languageVars": "language-variable", "@default": "function",
      } }],
      [/\w+(?=\s*\??\.(?!\.))/, { cases: { "@languageVars": "language-variable", "@storage": "storage", "@default": "object" } }],
      [/@?[a-zA-Z_\xC0-\u{10FFFF}][\w\xC0-\u{10FFFF}]*/u, { cases: {
        "@keywords": "keyword", "@storage": "storage", "@operators": "type-operator", "@languageVars": "language-variable", "@constants": "constant", "@default": "variable",
      } }],
      [/=>|\+\+|--/, "type-operator"],
      [/[=<>!&|+\-*/%^~?:]+/, "operator"],
      [/[()[\]{},;.]/, "punctuation"],
    ],
    types: [
      [/(new)(\s+)([\w.]+)(?=\s*[({<[]|\s*$)/, ["type-operator", "", "type"], "@typeArgs"],
      [re`(?<=\b(?:is|as|not)[ \t]{1,20}|\b(?:typeof|default)[ \t]{0,3}\([ \t]{0,20})[A-Z]\w*(?![\w(])`, "type", "@typeArgs"],
      [/(?<=\bcatch[ \t]{0,20}\([ \t]{0,20})[A-Z]\w*/, "type", "@typeArgs"],
      [re`(?<=\([ \t]{0,20})[A-Z]\w*(?=(?:\.\w+){0,8}(?:${GENERICS})?\??(?:\[[,]*\])?[ \t]{0,20}\)[ \t]{0,20}(?:${ID}|[\d("'!~]))`, "type", "@typeArgs"],
      // Tipo<...> nombre   Tipo? nombre   Tipo[] nombre
      [re`[A-Z]\w*(?=(?:\.\w+){0,8}${GENERICS}\??(?:\[\])?(?:[ \t]+\w|[ \t]*[),;{}[=]))`, "type", "@typeArgs"],
      [re`[A-Z]\w*(?=(?:\.\w+){0,8}\??(?:\[,*\])*\??[ \t]+(?:this[ \t]{0,20}\[|${NOT_OPERATOR}${ID}[ \t]*(?:${GENERICS}[ \t]*)?(?:[=;,)({]|in\b|$)|${QUALIFIER}{1,8}${ID}(?:${GENERICS})?${MEMBER_END}))`, "type", "@typeArgs"],
      [re`<(?=${GENERIC_CONTENT}>)(?<=\w<)`, "", "@generic"],
    ],
    typeArgs: [
      [re`(\.)(${ID})`, ["accessor", "type"]],
      [/</, "", ["@pop", "@generic"]],
      [/(?=.)|$/, "", "@pop"],
    ],
    interfacePath: [
      [/</, "", "@generic"],
      [re`(\.)(${ID})(?=(?:${GENERICS})?\.)`, ["accessor", "type"]],
      [/(\.)(this)(?=[ \t]{0,20}\[)/, ["accessor", "language-variable"], "@pop"],
      [re`(\.)(${ID})(?=[ \t]{0,20}(?:${GENERICS}[ \t]{0,20})?\()`, ["accessor", "function"], ["@pop", "@methodHead"]],
      [/(?=.)|$/, "", "@pop"],
    ],
    generic: [
      [/>/, "", "@pop"],
      [/</, "", "@generic"],
      [/\(/, "punctuation", "@tupleType"],
      [PRIMITIVE, "storage"],
      [/(?:in|out)\b/, "storage"],
      [/\w+/, "type"],
      [/[,[\]?]/, "punctuation"],
      [/\./, "accessor"],
      [/(?=[;){}])|$/, "", "@pop"],
    ],
    tupleType: [
      [/\)/, "punctuation", "@pop"],
      [/\(/, "punctuation", "@tupleType"],
      [/</, "", "@generic"],
      [re`${TYPED}${ID}(?=[ \t]{0,20}[,)])`, "declared-variable"],
      [PRIMITIVE, "storage"],
      [re`${ID}`, "type"],
      [/[,[\]?]/, "punctuation"],
      [/\./, "accessor"],
      [/(?=[;{}>])|$/, "", "@pop"],
    ],

    path: [
      [/(?=[;{])|$/, "", "@pop"],
      [/=/, "operator"],
      [/\w+/, "type"],
      [/\./, "accessor"],
    ],
    typeHead: [
      { include: "@comments" },
      [/(?=[{;])/, "", "@pop"],
      [/\(/, "punctuation", "@parameters"],
      [/</, "", "@generic"],
      [/(?:where|class|struct|new|notnull|unmanaged)\b/, "storage"],
      [PRIMITIVE, "storage"],
      [/^(?=\s*(?:public|private|internal|protected)\b)/, "", "@pop"],
      [/\w+/, "type"],
      [/[:,.()]/, "punctuation"],
    ],
    attribute: [
      { include: "@comments" },
      { include: "@strings" },
      [/\]/, "punctuation", "@pop"],
      [/\(/, "punctuation", "@arguments"],
      [/\w+/, "type"],
      [/\./, "accessor"],
      [/,/, "punctuation"],
      [/</, "", "@generic"],
    ],
    arguments: [
      { include: "@comments" },
      [/\)/, "punctuation", "@pop"],
      [/(?=[;{}])/, "", "@pop"],
      [/\(/, "punctuation", "@arguments"],
      { include: "@expression" },
    ],
    methodHead: [
      [/</, "", "@generic"],
      [/\(/, "punctuation", ["@pop", "@parameters"]],
      [/(?=\S)/, "", "@pop"],
    ],
    parameters: [
      { include: "@comments" },
      [/\)/, "punctuation", "@pop"],
      [/(?=[;{}])/, "", "@pop"],
      [/\[(?=\w)/, "punctuation", "@attribute"],
      [re`${ID}(?=[ \t]{0,20}(?:[,)]|=|$))(?<=[\w>\]?][ \t]{1,20}${ID})`, "csharp-parameter"],
      [/=/, "operator", "@defaultValue"],
      [new RegExp(String.raw`[A-Z]\w*(?=<)`), "type", "@typeArgs"],
      [re`[A-Z]\w*(?=(?:\.\w+){0,8}\??(?:\[,*\])*\??[ \t]{1,20}${ID})`, "type", "@typeArgs"],
      { include: "@expression" },
    ],
    defaultValue: [[/(?=[,)])/, "", "@pop"], [/\(/, "punctuation", "@arguments"], { include: "@expression" }],

    strings: [
      [/\$*"""/, "string-punctuation", "@raw"],
      [/(?:\$@|@\$)"/, "string-punctuation", "@interpolatedVerbatim"],
      [/@"/, "string-punctuation", "@verbatim"],
      [/\$"/, "string-punctuation", "@interpolated"],
      [/"/, "string-punctuation", "@string"],
      [/'(?:[^'\\]|\\.[^']*)'/, "string"],
    ],
    string: quoted('"'),
    verbatim: [[/""/, "escape"], [/"/, "string-punctuation", "@pop"], [/[^"]+/, "string"]],
    raw: [[/"""/, "string-punctuation", "@pop"], [/[^"]+|"/, "string"]],
    interpolated: [
      [/\\./, "escape"],
      { include: "@interpolatedVerbatim" },
      [/$/, "", "@pop"],
    ],
    interpolatedVerbatim: [
      [/\{\{|\}\}|""/, "string"],
      [/\{/, "punctuation", "@interpolation"],
      [/"/, "string-punctuation", "@pop"],
      [/[^"\\{}]+|[}\\]/, "string"],
    ],
    interpolation: [
      [/(:[^"}]*)?(\})/, ["string", "punctuation"], "@pop"],
      [/[({[]/, "punctuation", "@group"],
      { include: "@expression" },
    ],
    group: [[/[)}\]]/, "punctuation", "@pop"], [/[({[]/, "punctuation", "@group"], { include: "@expression" }],
    comment,
  },
});
