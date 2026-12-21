import { defineLanguage, re, type Rule } from "../define/index.ts";

const ID = String.raw`[a-zA-Z_\xC0-\u{10FFFF}][\w\xC0-\u{10FFFF}]*`;
// Si la comilla no abre una cadena completa, deja que la f-string exterior la cierre.
const UNCLOSED_QUOTE = /(?=["'])(?!(?:"(?:[^"\\\r\n]|\\.){0,400}"|'(?:[^'\\\r\n]|\\.){0,400}'))/;

/** `cuerpo` de un string: con prefijo f lleva { }, con r las \ son literales. */
const body = (quote: string, format: boolean): Rule[] => [
  [new RegExp(quote), "string-punctuation", "@pop"],
  [/\\(?:x[\da-f]{2}|u[\da-f]{4}|N\{[^}]*\}|[0-7]{1,3}|.)|\\$/, "escape"],
  ...(format ? [[/\{\{|\}\}/, "constant"], [/\{/, "constant", "@format"]] as Rule[]
    : [[/%[-#0 +]*\d*(?:\.\d+)?[a-zA-Z%]|\{[\w.[\]]*(?:![rsa])?(?::[^{}"']*)?\}/, "constant"]] as Rule[]),
  [new RegExp(`[^\\\\${quote[0]}${format ? "{}" : "%{"}]+|[^]`), quote.length === 3 ? "docstring" : "string"],
  ...(quote.length === 1 ? [[/$/, "", "@pop"] as Rule] : []),
];

/** Una palabra suelta. Los temas pintan distinto las que van en tipos de parámetros y entre corchetes. */
const words = (other: "" | "indexed-name" | "call" | "call-argument", after = ""): Rule => [new RegExp(ID + after, "u"), { cases: {
  "@keywords": "keyword", "@operators": "storage", "@languageVars": "language-variable", "@types": "builtin-type",
  "@functions": "native-function", "@constants": "constant", "@default": other,
} }];

export default defineLanguage({
  name: "python",
  aliases: ["py", "python3"],
  words: {
    keywords: ["if", "elif", "else", "for", "while", "try", "except", "finally", "with", "as", "import", "from", "return",
      "raise", "pass", "break", "continue", "yield", "await", "del", "assert", "match", "case"],
    operators: ["and", "or", "not", "is", "in", "def", "class", "lambda", "global", "nonlocal", "async"],
    constants: ["True", "False", "None", "NotImplemented", "Ellipsis"],
    languageVars: ["self", "cls"],
    types: ["bool", "bytearray", "bytes", "classmethod", "complex", "dict", "float", "frozenset", "int", "list",
      "object", "property", "set", "slice", "staticmethod", "str", "super", "tuple", "type"],
    functions: ["abs", "all", "any", "ascii", "bin", "callable", "chr", "compile", "copyright", "credits", "delattr",
      "dir", "divmod", "enumerate", "eval", "exec", "exit", "filter", "format", "getattr", "globals", "hasattr", "hash",
      "help", "hex", "id", "input", "isinstance", "issubclass", "iter", "len", "license", "locals", "map", "max",
      "memoryview", "min", "next", "oct", "open", "ord", "pow", "print", "quit", "range", "reload", "repr", "reversed",
      "round", "setattr", "sorted", "sum", "unichr", "vars", "zip"],
  },
  states: {
    root: [
      { include: "@common" },
      [re`^([ \t]*)(@)(${ID}(?:\.${ID})*)`, ["", "decorator-name", "decorator-name"]],
      [re`(async\s+)?(def)(\s+)(__\w+__)`, ["storage", "storage", "", "builtin-function"], "@signature"],
      [re`(async\s+)?(def)(\s+)(${ID})`, ["storage", "storage", "", "function"], "@signature"],
      [re`(class)(\s+)(${ID})`, ["storage", "", "type"], "@bases"],
      { include: "@expression" },
    ],

    common: [
      [/#.*/, "plain-comment"],
      { include: "@strings" },
    ],
    beforeWord: [
      { include: "@common" },
      [/lambda\b/, "storage", "@lambda"],
      [/0[xXoObB](?=[\da-fA-F_])/, "storage"],
      [/(?<=0[xXoObB])[\da-fA-F_]+/, "number"],
      [/(?:\d[\d_]*(?:\.[\d_]*)?|\.\d[\d_]*)(?:[eE][+-]?\d+)?[jJ]?/, "number"],
      [/\.{3}/, "constant"],
      // Atributos: nunca son palabras clave
      [re`(\.)(__\w+__)`, ["sign", "builtin-function"]],
      [re`(\.)(${ID})(?=\s*\()`, ["sign", "call"]],
      [re`(\.)(${ID})(?=\[)`, ["sign", "indexed-name"]],
      [re`(\.)(_*[A-Z\xC0-\xDE][A-Z\xC0-\xDE\d_]+)(?!\w)`, ["sign", "python-caps"]],
      [re`(\.)(${ID})`, ["sign", "plain-text"]],
      [/(?:not|is)\s+(?:in|not)\b/, "storage"],
      // f(nombre=valor)
      [re`(${ID})(?==(?!=))(?<=[(,]\s{0,20}${ID}|^\s{1,20}${ID})`, "parameter"],
      [/__(?:init|call|enter|exit|new|repr|str|len|iter|next|getitem|setitem|getattr|setattr|eq|hash|add|lt|contains|del|main|name|file|doc|dict|class|version|all|slots|path|package|module)__/, "builtin-function"],
      [/__\w+__/, ""],
      [/(?:(?:Arithmetic|Assertion|Attribute|Connection|EOF|FileExists|FileNotFound|IO|Import|Index|Key|Lookup|ModuleNotFound|Name|NotImplemented|OS|Overflow|Permission|Recursion|Runtime|Syntax|System|Timeout|Type|Unicode(?:Decode|Encode)?|Value|ZeroDivision)Error|(?:Base)?Exception|Stop(?:Async)?Iteration|(?:Deprecation|Future|Import|Resource|Runtime|User)?Warning|KeyboardInterrupt|SystemExit|GeneratorExit)\b/, "exception"],
      [/_*[A-Z\xC0-\xDE][A-Z\xC0-\xDE\d_]+(?!\w)(?!\s*\()/u, "python-caps"],
      [re`${ID}(?=\[)`, { cases: { "@keywords": "keyword", "@operators": "storage", "@languageVars": "language-variable", "@default": "indexed-name" } }],
      words("call", String.raw`(?=\s*\()`),
    ],
    // f(…): muchos temas dan otro color a los argumentos
    callOpen: [[/\((?<=[\w)\]]\()/, "sign", "@callArguments"]],
    callArguments: [
      [/[)\]}]/, "sign", "@pop"],
      [/^(?=(?:def|class|import|from)\s)/, "", "@pop"],
      [/[([{]/, "sign", "@callArguments"],
      { include: "@beforeWord" },
      words("call-argument"),
      { include: "@expression" },
    ],
    expression: [
      { include: "@callOpen" },
      { include: "@beforeWord" },
      words(""),
      [/->/, "sign"],
      [/:=|[-+*/%@&|^~<>=!]+/, "operator"],
      [/[()[\]{}:,;.]/, "sign"],
    ],

    // def f(a: int, *args, b=None, **kw)
    signature: [
      { include: "@common" },
      [/\(/, "sign", ["@pop", "@parameters"]],
      [/(?=\S)/, "", "@pop"],
    ],
    parameters: [
      { include: "@common" },
      [/^(?=(?:def|class|import|from)\s)/, "", "@pop"],
      [/\)/, "sign", "@pop"],
      [/:/, "sign", "@default"],
      [/=/, "operator", "@default"],
      [/\*\*?|\//, "type-operator"],
      [re`${ID}`, "function-parameter"],
      [/,/, "sign"],
    ],
    default: [
      [/(?=[,)])/, "", "@pop"],
      [/^(?=(?:def|class|import|from)\s)/, "", "@pop"],
      { include: "@callOpen" },
      [/[([{]/, "sign", "@group"],
      { include: "@beforeWord" },
      words("indexed-name"),
      { include: "@expression" },
    ],
    group: [
      [/[)\]}]/, "sign", "@pop"],
      [/^(?=(?:def|class|import|from)\s)/, "", "@pop"],
      { include: "@callOpen" },
      [/[([{]/, "sign", "@group"],
      { include: "@expression" },
    ],
    lambda: [
      [/:/, "sign", "@pop"],
      [/$/, "", "@pop"],
      [/=/, "operator", "@lambdaDefault"],
      [/\*\*?/, "type-operator"],
      [re`${ID}`, "parameter"],
      [/,/, "sign"],
    ],
    lambdaDefault: [[/(?=[,:])|$/, "", "@pop"], { include: "@expression" }],
    bases: [
      [/\(/, "sign"],
      [/\)|:/, "sign", "@pop"],
      [/^(?=\S)/, "", "@pop"],
      { include: "@common" },
      [re`(${ID})([ \t]{0,20})(=)(?!=)`, ["parameter", "", "operator"], "@default"],
      [/\[/, "sign", "@group"],
      [re`${ID}(?=\[)`, "indexed-name"],
      [re`${ID}`, "type"],
      [/[,.]/, "sign"],
    ],

    strings: [
      [/([rR][bB]?|[bB][rR])(""")/, ["storage", "string-punctuation"], "@raw3"],
      [/([rR][bB]?|[bB][rR])(''')/, ["storage", "string-punctuation"], "@rawSingle3"],
      [/([rR][bB]?|[bB][rR])("[^"\\]*(?:\\.[^"\\]*)*"?)/, ["storage", "regex"]],
      [/([rR][bB]?|[bB][rR])('[^'\\]*(?:\\.[^'\\]*)*'?)/, ["storage", "regex"]],
      [/([fF][rR]?|[rR][fF])(""")/, ["storage", "string-punctuation"], "@fdouble3"],
      [/([fF][rR]?|[rR][fF])(''')/, ["storage", "string-punctuation"], "@fsingle3"],
      [/([fF][rR]?|[rR][fF])(")/, ["storage", "string-punctuation"], "@fdouble"],
      [/([fF][rR]?|[rR][fF])(')/, ["storage", "string-punctuation"], "@fsingle"],
      [/([bBuU]?)(""")/, ["storage", "string-punctuation"], "@double3"],
      [/([bBuU]?)(''')/, ["storage", "string-punctuation"], "@single3"],
      [/([bBuU]?)(")/, ["storage", "string-punctuation"], "@double"],
      [/([bBuU]?)(')/, ["storage", "string-punctuation"], "@single"],
    ],
    double3: body('"""', false),
    single3: body("'''", false),
    double: body('"', false),
    single: body("'", false),
    fdouble3: body('"""', true),
    fsingle3: body("'''", true),
    fdouble: body('"', true),
    fsingle: body("'", true),
    raw3: [[/"""/, "string-punctuation", "@pop"], [/[^"]+|"/, "string"]],
    rawSingle3: [[/'''/, "string-punctuation", "@pop"], [/[^']+|'/, "string"]],
    format: [
      [/(![rsa])?(:[^{}"']*)?(\})/, ["storage", "storage", "constant"], "@pop"],
      [/(![rsa])?(:)(?=[^{}"']{0,400}\{)/, ["storage", "storage"], "@formatSpec"],
      [/=(?=[ \t]{0,20}[!:}])/, "storage"],
      [UNCLOSED_QUOTE, "", "@pop"],
      [/$/, "", "@pop"],
      { include: "@callOpen" },
      [/[([{]/, "sign", "@group"],
      { include: "@expression" },
    ],
    formatSpec: [
      [/\}/, "constant", ["@pop", "@pop"]],
      [/\{/, "constant", "@format"],
      [/(?=["'])|$/, "", ["@pop", "@pop"]],
      [/[^{}"']+/, "storage"],
    ],
  },
});
