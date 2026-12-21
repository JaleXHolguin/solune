import { defineLanguage, re, type Rule } from "../define/index.ts";
import { BEFORE_VALUE, jsxStates } from "./jsx-states.ts";

export const ID = String.raw`[a-zA-Z_\xC0-\u{10FFFF}$][\w\xC0-\u{10FFFF}$]*`;
const string = (quote: string): Rule[] => [
  [/\\.?/, "escape"],
  [new RegExp(quote), "string-punctuation", "@pop"],
  [new RegExp(`[^${quote}\\\\]+`), "string"],
  // Con "\\" al final, el string sigue en la otra línea
  [/$(?<!\\)/, "string", "@pop"],
];

/** Contenido de unos paréntesis, con un nivel anidado. Acotado para no recorrer líneas enormes. */
const INSIDE = String.raw`(?:[^()]|\([^()]*\)){0,400}`;
/** Después de "(": sus paréntesis son los parámetros de una función flecha. */
const ARROW_PARAMS = String.raw`(?=${INSIDE}\)\s*(?::[^=;]{1,200})?=>)`;
/** Valor que convierte a una variable o propiedad en función. */
export const FUNCTION = String.raw`(?:async\b\s*)?(?:function\b|(?:<[^=]{1,200}>\s*)?\(${ARROW_PARAMS}|${ID}\s*=>|\(\s*$|\(\{[^}]*$|\(\s*(?:\.{3})?${ID}\??:\s)`;
const CALL = String.raw`(?=\s*(?:<(?:[^()]|\((?:[^()]|\([^()]*\)){0,200}\)){1,200}>|\?\.)?\(|<(?:[^()]{0,200}[{[<])?$|\x60)`;

export default defineLanguage({
  name: "javascript",
  aliases: ["js", "mjs", "cjs"],
  words: {
    storage: ["const", "let", "var", "function", "class", "extends", "async", "static",
      "typeof", "instanceof", "in", "of", "new", "delete", "void"],
    keywords: ["if", "else", "return", "for", "while", "do", "break", "continue", "switch", "case", "default",
      "throw", "try", "catch", "finally", "await", "yield", "with", "debugger"],
    imports: ["import", "export", "from", "as"],
    languageVars: ["this", "super", "arguments"],
    constants: ["true", "false", "null", "undefined", "NaN", "Infinity"],
    builtins: ["module", "exports", "Promise"],
    namespaces: ["JSON", "URL"],
  },

  states: {
    ...jsxStates, // muchos proyectos escriben JSX en archivos .js
    root: [
      [/^#!.*/, "comment"],
      { include: "@comments" },
      { include: "@declarations" },
      { include: "@expression" },
    ],

    declarations: [
      { include: "@typeDeclarations" },
      // const nombre = () => ...   /   const nombre = ...
      [re`(const|let|var)(\s+)(${ID})(?=\s*(?::[^=]{1,200})?=\s*${FUNCTION})`, ["storage", "", "function"]],
      [re`(const)(\s+)(${ID})`, ["storage", "", "constant-variable"]],
      [re`(using)(\s+)(${ID})(?=\s*=)`, ["storage", "", "constant-variable"]],
      [/(const)(\s+)([{[])/, ["storage", "", "punctuation"], "@pattern"],
      [/import(?=\s*[(.])/, "import"],
      [/(?:import|export)(?=\s*[{*]|\s+type\s*[{*])/, "import", "@importClause"],
      [/import\b/, "import", "@importClause"],
    ],
    typeDeclarations: [],
    // También dentro de un valor: { a: function (b) {} }
    definitions: [
      [re`(function)(?![\w\xC0-\u{10FFFF}$])(\s*)(\*?)(\s*)(${ID})?`, ["storage", "", "storage", "", "function-name"], "@signature"],
      [re`(class)(?:(\s+)(?!extends\b)(${ID})|(?=\s*(?:extends\b|\{)))`, ["storage", "", "type"], "@classHead"],
    ],

    // Una línea que empieza con una declaración cierra lo que quedó abierto antes
    recover: [
      [/^(?=\s*(?:export|const|let|var|function|class|interface|enum|import)\s+[a-zA-Z_\xC0-\u{10FFFF}${*]|\s*type\s+[\w\xC0-\u{10FFFF}$]+\s*[=<])/u, "", "@pop"],
    ],

    // import a, { b as c } from "d"
    importClause: [
      { include: "@recover" },
      { include: "@comments" },
      [/from\b/, "import", "@pop"],
      [/\{/, "punctuation", "@importNames"],
      [/type\b(?=\s+[\w{*])/, "import"],
      [/as\b/, "import"],
      [/\*/, "constant"],
      [/,/, "punctuation"],
      [re`${ID}`, "import-alias"],
      [/(?=["';=(])|$/, "", "@pop"],
    ],
    importNames: [
      { include: "@recover" },
      { include: "@comments" },
      [/\}/, "punctuation", "@pop"],
      [/(?:as|default|type)\b(?!\s*[,}])/, "import"],
      [re`${ID}`, "import-alias"],
      [/,/, "punctuation"],
      // Un import sin cerrar no pasa de la siguiente declaración
      [/(?=[=;(])/, "", "@pop"],
    ],

    // Entre el nombre de una función y sus parámetros
    signature: [
      { include: "@typeParams" },
      [/\(/, "punctuation", ["@pop", "@paramList"]],
      [/(?=\S)/, "", "@pop"],
    ],
    typeParams: [],
    paramList: [
      { include: "@recover" },
      // "x = (" al final de una línea puede abrir unos parámetros o un valor: lo dice la línea siguiente
      [re`^(?=\s*(?:[<"'\x60!\d(]|(?:await|typeof|new|function|async)\b|${ID}\s*(?:[.([+*<>&|-]|\/(?![/*])|!?==|=>|\?[.?]|(?:as|instanceof|in)\b)))`, "", ["@pop", "@parens"]],
      { include: "@comments" },
      [/\)/, "punctuation", "@pop"],
      { include: "@paramHooks" },
      [/[{[]/, "punctuation", "@paramPattern"],
      [/=/, "operator", "@patternDefault"],
      [/\.{3}/, "operator"],
      [/,/, "punctuation"],
      [re`@${ID}`, "decorator"],
      [re`${ID}`, { cases: { "@languageVars": "language-variable", "@default": "parameter" } }],
    ],
    paramHooks: [],
    paramPattern: [
      { include: "@recover" },
      { include: "@comments" },
      [/[}\]]/, "punctuation", "@pop"],
      { include: "@strings" },
      [/[{[]/, "punctuation", "@paramPattern"],
      [re`(${ID})(\s*)(:)`, ["property", "", "punctuation"]],
      [/\d+(?=\s*:)/, "number"],
      [/:/, "punctuation"],
      [/=/, "operator", "@patternDefault"],
      [/\.{3}/, "operator"],
      [/,/, "punctuation"],
      [re`${ID}`, "parameter"],
    ],

    // { a, b: c, ...d } en una declaración const
    pattern: [
      { include: "@recover" },
      { include: "@comments" },
      [/[}\]]/, "punctuation", "@pop"],
      { include: "@strings" },
      [/[{[]/, "punctuation", "@pattern"],
      [re`(${ID})(\s*)(:)`, ["field", "", "punctuation"]],
      [/\d+(?=\s*:)/, "number"],
      [/:/, "punctuation"],
      [/=/, "operator", "@patternDefault"],
      [re`${ID}`, "constant-variable"],
      [/\.{3}/, "operator"],
      [/,/, "punctuation"],
    ],
    patternDefault: [
      [/(?=[,}\])])/, "", "@pop"],
      { include: "@expression" },
    ],

    classHead: [
      { include: "@comments" },
      [/\{/, "punctuation", ["@pop", "@classBody"]],
      [/extends\b/, "storage"],
      { include: "@typeHooks" },
      [re`${ID}`, "type"],
      { include: "@expression" },
    ],
    classBody: [
      { include: "@comments" },
      [/\}/, "punctuation", "@pop"],
      { include: "@members" },
      [re`(?:static|async|get|set)\b(?=\s+[a-zA-Z_\xC0-\u{10FFFF}$#[*{])`, "storage"],
      [/constructor(?=\s*\()/, "storage", "@signature"],
      [re`#?${ID}${CALL}`, "function", "@signature"],
      [re`#?${ID}(?=\s*(?::[^=]{1,200})?=\s*${FUNCTION})`, "function"],
      [re`(#?${ID})(\s*)(?=[=;:?!]|$)`, ["field", ""]],
      [/=(?![=>])/, "operator", "@fieldValue"],
      { include: "@expression" },
    ],
    fieldValue: [
      [/(?=[;}])/, "", "@pop"],
      [/$(?<!(?:[=,&|?:+]|=>)\s*)/, "", "@pop"],
      { include: "@expression" },
    ],
    members: [],
    typeHooks: [],

    expression: [
      { include: "@comments" },
      { include: "@strings" },
      { include: "@typeHooks" },
      { include: "@jsxStart" },
      // Solo se entra si la regex se cierra en la misma línea
      [re`\/(?<=${BEFORE_VALUE}\/)(?=(?:\\.|\[(?:\\.|[^\]\\])*\]|[^\\/[])+\/)`, "regex", "@regex"],
      [re`@${ID}`, "decorator"],
      [/0[xX][\da-fA-F_]+n?|0[bB][01_]+n?|0[oO][0-7_]+n?/, "number"],
      [/(?:\d[\d_]*(?:\.[\d_]*)?|\.\d[\d_]*)(?:[eE][+-]?\d+)?n?/, "number"],
      { include: "@definitions" },
      { include: "@properties" },
      { include: "@words" },
      [/=>/, "storage"],
      [re`\{(?<=(?:[=(,:[?&|]|\b(?:return|default|throw|yield))\s*\{)(?<!\b(?:case\b[^{]{1,200}|default\s*):\s*\{)`, "punctuation", "@object"],
      [/\{/, "punctuation", "@block"],
      [re`\(${ARROW_PARAMS}`, "punctuation", "@paramList"],
      [/\((?<=(?:=|\basync|=\s*<[^=]{1,200}>)\s*\()(?=\s*$|\{[^}]*$)/, "punctuation", "@paramList"],
      [/\(/, "bracket", "@parens"],
      [/\[/, "bracket", "@brackets"],
      [/[)\]]/, "bracket"],
      [/[};,]/, "punctuation"],
      [/:/, "operator"],
      [/[=+\-*%<>!&|^~?]+|\//, "operator"],
    ],

    // ".nombre(", ".nombre." y ".nombre"
    properties: [
      [/(module)(\.)(exports|parent|id|filename)\b/, ["builtin", "accessor", "builtin"]],
      [/\.{3}/, "operator"],
      [/\?\.(?=\s*[[(])/, "accessor"],
      [re`(\??\.)(#?${ID})${CALL}`, ["accessor", "function"]],
      [re`(\??\.)(${ID})(?=\s*=\s*${FUNCTION})`, ["accessor", "function"]],
      [re`(\??\.)([A-Z\xC0-\xDE][A-Z\xC0-\xDE\d_$]+)(?![\w\xC0-\u{10FFFF}$])`, ["accessor", "constant-variable"]],
      // a.b.c: "b" también es un objeto
      [re`(\??\.)(#?${ID})(?![\w\xC0-\u{10FFFF}$])(?=\??\.(?!\.))`, ["accessor", "object"]],
      [re`(\??\.)(#?${ID})`, ["accessor", "property"]],
    ],

    // Las listas siempre se consultan antes del valor por defecto
    words: [
      // Palabras que solo son especiales en algunos sitios: aquí son el nombre de una variable
      [/(?:async|from|as|of|static|readonly|abstract|declare|namespace|public|private|protected|override|accessor)(?=\s*(?:[,;)\]}.?]|&&|\|\||=(?!>)))/, "variable"],
      [re`(instanceof)(\s+)(${ID})(?!\s*[.([]|[\w\xC0-\u{10FFFF}$])`, ["storage", "", "type"]],
      [re`${ID}(?=\s*=>)`, "parameter"],
      [re`${ID}${CALL}`, { cases: {
        "@storage": "storage", "@keywords": "flow-keyword", "@imports": "import",
        "@languageVars": "language-variable", "@builtins": "builtin", "@default": "function",
      } }],
      [re`${ID}(?=\s*\??\.(?!\.))`, { cases: {
        "@languageVars": "language-variable", "@builtins": "builtin", "@imports": "import",
        "@namespaces": "constant-variable", "@default": "object",
      } }],
      [re`[A-Z\xC0-\xDE][A-Z\xC0-\xDE\d_$]+(?![\w\xC0-\u{10FFFF}$])`, { cases: { "@builtins": "builtin", "@default": "constant-variable" } }],
      [re`${ID}`, { cases: {
        "@storage": "storage", "@keywords": "flow-keyword", "@imports": "import",
        "@languageVars": "language-variable", "@constants": "constant", "@default": "variable",
      } }],
    ],

    object: [
      { include: "@comments" },
      [/\}/, "punctuation", "@pop"],
      [re`(?:async|get|set)\b(?=\s+[a-zA-Z_\xC0-\u{10FFFF}$#[*])`, "storage"],
      [re`(${ID})(\s*)(:)(?=\s*${FUNCTION})`, ["function-name", "", "accessor"], "@objectValue"],
      [re`(${ID})(\s*)(:)`, ["object-key", "", "accessor"], "@objectValue"],
      [/(?=["'`\d[])/, "", "@objectValue"],
      [re`(?!(?:if|for|while|switch|catch)\b)${ID}(?=\s*\(${INSIDE}\)\s*(?::[^{]{1,200})?\{)`, "function", ["@objectValue", "@signature"]],
      { include: "@expression" },
    ],
    // Hasta la coma: así "b" en "a ? b : c" no parece una clave
    objectValue: [
      [/(?=\})/, "", "@pop"],
      [/,/, "punctuation", "@pop"],
      [/(?<=[\]"'`\d]):/, "accessor"],
      [/\{(?<=:\s*\{)/, "punctuation", "@object"],
      { include: "@expression" },
    ],

    block: [[/\}/, "punctuation", "@pop"], { include: "@root" }],
    parens: [[/\)/, "bracket", "@pop"], { include: "@lineObject" }, { include: "@declarations" }, { include: "@expression" }],
    brackets: [[/\]/, "bracket", "@pop"], { include: "@lineObject" }, { include: "@expression" }],
    // Dentro de (...) o [...], una "{" al empezar la línea es un objeto
    lineObject: [[/\{(?<=^\s*\{)/, "punctuation", "@object"]],

    comments: [
      [/\/\/.*/, "comment"],
      [/\/\*\*(?!\/)/, "plain-comment", "@docComment"],
      [/\/\*/, "plain-comment", "@blockComment"],
    ],
    blockComment: [[/\*\//, "plain-comment", "@pop"], [/[^*]+|\*/, "plain-comment"]],
    docComment: [
      [/\*\//, "comment", "@pop"],
      [/(@(?:param|arg|argument|property|prop|template|typedef)\b)(\s+)(?=\{)/, ["doc-tag", "comment"], "@docType"],
      [/(@[a-zA-Z]+)(\s+)(\{(?:[^{}]|\{[^{}]*\})*\})/, ["doc-tag", "comment", "doc-type"]],
      [/(@(?:param|arg|argument|property|prop)\b)(\s+)([\w$.]+)/, ["doc-tag", "comment", "variable"]],
      [/(@see)(\s+)(https?:\S+)/, ["doc-tag", "comment", "variable"]],
      [/@[a-zA-Z]+\b/, "doc-tag"],
      [/[^*@]+|[*@]/, "plain-comment"],
    ],
    // {tipo} nombre
    docType: [
      [/\{(?:[^{}]|\{[^{}]*\})*\}/, "doc-type"],
      [/(\s*)(\[?[\w$.]+(?:=[^\]]*)?\]?)/, ["comment", "variable"], "@pop"],
      [/(?=.)|$/, "", "@pop"],
    ],

    // /^(?<año>\d{4})$/gu: Shiki separa los nombres de grupo, las anclas y las banderas
    regex: [
      [/(\/)([a-z]*)/, ["regex", "storage"], "@pop"],
      [/\[(?:\\.|[^\]\\])*\]/, "regex"],
      [/\\[.*+?^$|()[\]{}/\\-]/, "escape"],
      [/\\./, "regex"],
      [/(\(\?<)([\w$]+)(>)/, ["regex", "variable", "regex"]],
      [/[\^$]/, "keyword"],
      [/[^\\/[(^$]+|\(/, "regex"],
    ],
    strings: [
      [/"/, "string-punctuation", "@dstring"],
      [/'/, "string-punctuation", "@sstring"],
      [/`/, "string-punctuation", "@template"],
    ],
    dstring: string('"'),
    sstring: string("'"),
    template: [
      [/\\.?/, "escape"],
      [/\$\{/, "interpolation", "@interpolated"],
      [/`/, "string-punctuation", "@pop"],
      [/[^`$\\]+|\$/, "string"],
    ],
    interpolated: [
      [/\}/, "interpolation", "@pop"],
      [/\{(?<=\{\s*\{)/, "punctuation", "@object"],
      { include: "@expression" },
    ],
  },
});
