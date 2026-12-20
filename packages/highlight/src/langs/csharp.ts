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
      "var"],
    primitives: ["bool", "byte", "char", "decimal", "double", "dynamic", "float", "int", "long", "nint", "nuint", "object", "sbyte", "short",
      "string", "uint", "ulong", "ushort", "void"],
    operators: ["new", "default", "is", "as", "await", "typeof", "nameof", "sizeof", "stackalloc", "checked", "unchecked", "when", "with", "and", "or", "not",
      "from", "select", "orderby", "into", "join", "equals", "ascending", "descending"],
    languageVars: ["this", "base"],
    constants: ["true", "false"],
  },
  states: {
    root: [
      { include: "@comments" },
      [/^(\s*#)(\s*)(pragma\s+warning\s+\w+|pragma)\b/, ["sign", "", "declaration"], "@pragma"],
      [/^(\s*#)(\s*)(region|endregion|error|warning)\b(.*)/, ["sign", "", "storage", "string"]],
      [/^(\s*#)(\s*)(if|elif)\b/, ["sign", "", "storage"], "@condition"],
      [/^(\s*#)(\s*)(\w+)((?:(?!\/\/).)*)/, ["sign", "", "storage", "package"]],
      [/(using)(\s+)(static\s+)?(?=[A-Z][\w.]*\s*[;=])/, ["keyword", "", "storage"], "@path"],
      [/(namespace)(\s+)/, ["storage", ""], "@path"],
      [/(class|struct|interface|enum|record(?:\s+(?:class|struct))?)(\s+)(\w+)/, ["storage-type", "", "plain-type"], "@typeHead"],
      // [Atributo(...)]
      [re`(\[)(?<=^[ \t]{0,20}\[)(?=[ \t]{0,20}${ID})(?:(assembly|return|module|field)(:))?`, ["sign", "storage", "sign"], "@attribute"],
      // Métodos y constructores
      [re`${TYPED}${NOT_OPERATOR}${ID}(?=(?:${GENERICS})?\.${QUALIFIER}{0,7}${ID}(?:${GENERICS})?${MEMBER_END})`, "plain-type", "@interfacePath"],
      [re`${TYPED}${NOT_OPERATOR}${ID}(?=[ \t]{0,20}(?:${GENERICS}[ \t]{0,20})?\((?![ \t]{0,20}[\d"]))`, "csharp-function", "@methodHead"],
      [/(?<=\b(?:public|private|protected|internal|static)\s{1,20})(\w+)(?=\s*\()/, "csharp-function", "@methodHead"],
      // Propiedades
      [new RegExp(String.raw`${TYPED}${NOT_OPERATOR}(\w+)(?=\s*(?:\{|=>|$))`), "package"],
      { include: "@expression" },
    ],
    condition: [
      [/$/, "", "@pop"],
      { include: "@comments" },
      [/\w+/, "package"],
      [/[!=&|]+/, "operator"],
      [/[()]/, "sign"],
    ],
    pragma: [
      [/$/, "", "@pop"],
      { include: "@comments" },
      [NUMBER, "number"],
      [/[^\s/][^\s/]*|[ \t]+|\//, ""],
    ],
    comments: [
      [/\/\/\/(?!\/)/, "plain-comment", "@doc"],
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
      [re`(?<=[(,][ \t]{0,20})(${ID})([ \t]{0,20})(:)(?!:)`, ["csharp-parameter", "", "sign"]],
      // Nombre declarado: "Tipo nombre ="
      [new RegExp(String.raw`${TYPED}${NOT_OPERATOR}([a-zA-Z_@]\w*)(?=\s*(?:=(?![=>])|[;,)]|in\b))`), "declared-variable"],
      [re`${ID}(?=[ \t]{0,20}=>)`, { cases: { "@constants": "constant", "@languageVars": "language-variable", "@default": "csharp-parameter" } }],
      [new RegExp(String.raw`(\??\.)(\w+)(?=\s*(?:${GENERICS}\s*)?\()`), ["accessor", "csharp-function"]],
      [/(\??\.)(\w+)/, ["accessor", "object"]],
      [new RegExp(String.raw`\w+(?=\s*(?:${GENERICS}\s*)?\()`), { cases: {
        "@keywords": "flow-keyword", "@storage": "storage", "@primitives": "declaration", "@operators": "type-operator", "@languageVars": "language-variable", "@default": "csharp-function",
      } }],
      [/\w+(?=\s*\??\.(?!\.))/, { cases: { "@languageVars": "language-variable", "@storage": "storage", "@primitives": "declaration", "@default": "object" } }],
      [/@?[a-zA-Z_\xC0-\u{10FFFF}][\w\xC0-\u{10FFFF}]*/u, { cases: {
        "@keywords": "flow-keyword", "@storage": "modifier", "@primitives": "declaration", "@operators": "type-operator", "@languageVars": "language-variable", "@constants": "constant", "@default": "variable",
      } }],
      [/=>|\+\+|--/, "type-operator"],
      // Tipo que admite null: string? nombre
      [/\?(?<=[\w\])>]\?)(?=[\s,)>])/, "sign"],
      [/[=<>!&|+\-*/%^~?:]+/, "operator"],
      [/[()[\]{},;.]/, "sign"],
    ],
    types: [
      [/(new)(\s+)([\w.]+)(?=\s*[({<[]|\s*$)/, ["type-operator", "", "plain-type"], "@typeArgs"],
      [re`(?<=\b(?:is|as|not)[ \t]{1,20}|\b(?:typeof|default)[ \t]{0,3}\([ \t]{0,20})[A-Z]\w*(?![\w(])`, "plain-type", "@typeArgs"],
      [/(?<=\bcatch[ \t]{0,20}\([ \t]{0,20})[A-Z]\w*/, "plain-type", "@typeArgs"],
      [re`(?<=\([ \t]{0,20})[A-Z]\w*(?=(?:\.\w+){0,8}(?:${GENERICS})?\??(?:\[[,]*\])?[ \t]{0,20}\)[ \t]{0,20}(?:${ID}|[\d("'!~]))`, "plain-type", "@typeArgs"],
      // Tipo<...> nombre   Tipo? nombre   Tipo[] nombre
      [re`[A-Z]\w*(?=(?:\.\w+){0,8}${GENERICS}\??(?:\[\])?(?:[ \t]+\w|[ \t]*[),;{}[=]))`, "plain-type", "@typeArgs"],
      [re`[A-Z]\w*(?=(?:\.\w+){0,8}\??(?:\[,*\])*\??[ \t]+(?:this[ \t]{0,20}\[|${NOT_OPERATOR}${ID}[ \t]*(?:${GENERICS}[ \t]*)?(?:[=;,)({]|in\b|$)|${QUALIFIER}{1,8}${ID}(?:${GENERICS})?${MEMBER_END}))`, "plain-type", "@typeArgs"],
      [re`<(?=${GENERIC_CONTENT}>)(?<=\w<)`, "", "@generic"],
    ],
    typeArgs: [
      [re`(\.)(${ID})`, ["accessor", "plain-type"]],
      [/</, "", ["@pop", "@generic"]],
      [/(?=.)|$/, "", "@pop"],
    ],
    interfacePath: [
      [/</, "", "@generic"],
      [re`(\.)(${ID})(?=(?:${GENERICS})?\.)`, ["accessor", "plain-type"]],
      [/(\.)(this)(?=[ \t]{0,20}\[)/, ["accessor", "language-variable"], "@pop"],
      [re`(\.)(${ID})(?=[ \t]{0,20}(?:${GENERICS}[ \t]{0,20})?\()`, ["accessor", "csharp-function"], ["@pop", "@methodHead"]],
      [/(?=.)|$/, "", "@pop"],
    ],
    generic: [
      [/>/, "", "@pop"],
      [/</, "", "@generic"],
      [/\(/, "sign", "@tupleType"],
      [PRIMITIVE, "declaration"],
      [/(?:in|out)\b/, "storage"],
      [/\w+/, "plain-type"],
      [/[,[\]?]/, "sign"],
      [/\./, "accessor"],
      [/(?=[;){}])|$/, "", "@pop"],
    ],
    tupleType: [
      [/\)/, "sign", "@pop"],
      [/\(/, "sign", "@tupleType"],
      [/</, "", "@generic"],
      [re`${TYPED}${ID}(?=[ \t]{0,20}[,)])`, "declared-variable"],
      [PRIMITIVE, "declaration"],
      [re`${ID}`, "plain-type"],
      [/[,[\]?]/, "sign"],
      [/\./, "accessor"],
      [/(?=[;{}>])|$/, "", "@pop"],
    ],

    path: [
      [/(?=[;{])|$/, "", "@pop"],
      [/=/, "operator"],
      [/\w+/, "plain-type"],
      [/\./, "accessor"],
    ],
    typeHead: [
      { include: "@comments" },
      [/(?=[{;])/, "", "@pop"],
      [/\(/, "sign", "@parameters"],
      [/</, "", "@generic"],
      [/(?:where|class|struct|new|notnull|unmanaged)\b/, "storage"],
      [PRIMITIVE, "declaration"],
      [/^(?=\s*(?:public|private|internal|protected)\b)/, "", "@pop"],
      [/\w+/, "plain-type"],
      [/[:,.()]/, "sign"],
    ],
    attribute: [
      { include: "@comments" },
      { include: "@strings" },
      [/\]/, "sign", "@pop"],
      [/\(/, "sign", "@arguments"],
      [/\w+/, "plain-type"],
      [/\./, "accessor"],
      [/,/, "sign"],
      [/</, "", "@generic"],
    ],
    arguments: [
      { include: "@comments" },
      [/\)/, "sign", "@pop"],
      [/(?=[;{}])/, "", "@pop"],
      [/\(/, "sign", "@arguments"],
      { include: "@expression" },
    ],
    methodHead: [
      [/</, "", "@generic"],
      [/\(/, "sign", ["@pop", "@parameters"]],
      [/(?=\S)/, "", "@pop"],
    ],
    parameters: [
      { include: "@comments" },
      [/\)/, "sign", "@pop"],
      [/(?=[;{}])/, "", "@pop"],
      [/\[(?=\w)/, "sign", "@attribute"],
      [re`${ID}(?=[ \t]{0,20}(?:[,)]|=|$))(?<=[\w>\]?][ \t]{1,20}${ID})`, "csharp-parameter"],
      [/=/, "operator", "@defaultValue"],
      [new RegExp(String.raw`[A-Z]\w*(?=<)`), "plain-type", "@typeArgs"],
      [re`[A-Z]\w*(?=(?:\.\w+){0,8}\??(?:\[,*\])*\??[ \t]{1,20}${ID})`, "plain-type", "@typeArgs"],
      { include: "@expression" },
    ],
    defaultValue: [[/(?=[,)])/, "", "@pop"], [/\(/, "sign", "@arguments"], { include: "@expression" }],

    strings: [
      [/\$*"""/, "string-punctuation", "@raw"],
      [/(?:\$@|@\$)"/, "string-punctuation", "@interpolatedVerbatim"],
      [/@"/, "string-punctuation", "@verbatim"],
      [/\$"/, "string-punctuation", "@interpolated"],
      [/"/, "string-punctuation", "@string"],
      [/'(?:[^'\\]|\\.[^']*)'/, "string"],
    ],
    string: quoted('"', { token: "quoted-string" }),
    verbatim: [[/""/, "escape"], [/"/, "string-punctuation", "@pop"], [/[^"]+/, "string"]],
    raw: [[/"""/, "string-punctuation", "@pop"], [/[^"]+|"/, "string"]],
    interpolated: [
      [/\\./, "escape"],
      { include: "@interpolatedVerbatim" },
      [/$/, "", "@pop"],
    ],
    interpolatedVerbatim: [
      [/\{\{|\}\}|""/, "string"],
      [/\{/, "sign", "@interpolation"],
      [/"/, "string-punctuation", "@pop"],
      [/[^"\\{}]+|[}\\]/, "string"],
    ],
    interpolation: [
      [/(:[^"}]*)?(\})/, ["string", "sign"], "@pop"],
      [/[({[]/, "sign", "@group"],
      { include: "@expression" },
    ],
    group: [[/[)}\]]/, "sign", "@pop"], [/[({[]/, "sign", "@group"], { include: "@expression" }],
    comment,
  },
});
