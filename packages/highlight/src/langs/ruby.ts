import { defineLanguage, type Rule } from "../define/index.ts";
import { quoted } from "./shared.ts";

const INTERPOLATION: Rule = [/#\{/, "interpolation", "@interpolated"];
/** %w[a b], %i(a b), %(texto)... con un estado por tipo de paréntesis. */
const PAIRS = [["\\(", "\\)"], ["\\[", "\\]"], ["\\{", "\\}"], ["<", ">"]];
const percent = PAIRS.map(([open], i): Rule => [new RegExp(`%(?:[wWiIqQx]${open}|${open}(?<=[=(,\\s]\\s{0,20}%${open})(?!\\s))`), "string", `@percent${i}`]);
// %i[a b]: una lista de símbolos
const symbolList = PAIRS.map(([open], i): Rule => [new RegExp(`%[iI]${open}`), "symbol", `@symbols${i}`]);
const symbolStates = Object.fromEntries(PAIRS.map(([, close], i): [string, Rule[]] => [`symbols${i}`, [
  [new RegExp(close), "symbol", "@pop"],
  [new RegExp(`[^${close}]+`), "symbol"],
]]));
const percentStates = Object.fromEntries(PAIRS.map(([, close], i): [string, Rule[]] => [`percent${i}`, [
  [new RegExp(close), "string", "@pop"],
  INTERPOLATION,
  [/\\./, "escape"],
  [new RegExp(`[^#\\\\${close}]+|#`), "string"],
]]));

export default defineLanguage({
  name: "ruby",
  aliases: ["rb"],
  words: {
    keywords: ["if", "elsif", "else", "unless", "case", "when", "then", "while", "until", "for", "in", "do", "end", "begin", "rescue",
      "ensure", "return", "yield", "break", "next", "redo", "retry", "def", "class", "module", "super", "alias", "undef"],
    operators: ["and", "or", "not"],
    storage: ["require", "require_relative", "include", "extend", "prepend", "attr_reader", "attr_writer", "attr_accessor", "attr", "private", "protected", "public",
      "module_function", "private_class_method", "public_class_method", "private_constant", "raise", "fail", "catch", "throw", "loop", "initialize", "new"],
    constants: ["true", "false"],
    languageVars: ["nil", "self", "__FILE__", "__dir__", "__LINE__", "__method__"],
    functions: ["puts", "print", "p", "pp", "printf", "putc", "gets", "format", "sprintf", "rand", "srand", "sleep", "exit", "abort", "at_exit", "lambda", "proc", "binding",
      "eval", "exec", "system", "fork", "spawn", "trap", "warn", "open", "select", "test", "load", "autoload", "caller", "Integer", "Float", "String", "Array"],
  },
  states: {
    root: [
      [/^=begin\b.*/, "comment", "@comment"],
      [/^__END__$/, "constant-variable", "@end"],
      [/(class)(\s+)(<<)(\s*)/, ["keyword", "", "operator", ""]],
      [/(class|module)(\s+)(?=[A-Z:])/, ["keyword", ""], "@typeHead"],
      [/(def)(\s+)(self)(\.)(?=[\w\[+\-*/%<>=!~])/, ["keyword", "", "function", "function"], "@methodName"],
      [/(def)(\s+)((?:\w+\.)?(?:[A-Za-z_]\w*[?!]?=?(?=[\s(;]|$)|[-+*/%<>=!~[\]]+))(\s*)(\()/, ["keyword", "", "function", "", "punctuation"], "@parameters"],
      [/(def)(\s+)((?:\w+\.)?(?:[A-Za-z_]\w*[?!]?=?|[-+*/%<>=!~[\]]+))/, ["keyword", "", "function"], "@bareParameters"],
      { include: "@expression" },
    ],
    // Lo que sigue a "def self."
    methodName: [
      [/([A-Za-z_]\w*[?!]?=?(?=[\s(;]|$)|[-+*/%<>=!~[\]]+)(\s*)(\()/, ["function", "", "punctuation"], ["@pop", "@parameters"]],
      [/[A-Za-z_]\w*[?!]?=?|[-+*/%<>=!~[\]]+/, "function", ["@pop", "@bareParameters"]],
      [/(?=.)|$/, "", "@pop"],
    ],
    comment: [[/^=end\b.*/, "comment", "@pop"], [/.+/, "comment"]],
    end: [[/.+/, ""]],

    typeHead: [
      [/::/, "type"],
      [/</, "punctuation"],
      [/\w+/, "type"],
      [/\s+/, ""],
      [/(?=\S)|$/, "", "@pop"],
    ],
    parameters: [
      [/\)/, "punctuation", "@pop"],
      { include: "@parameter" },
      { include: "@expression" },
    ],
    bareParameters: [
      [/$|(?=[;=])/, "", "@pop"],
      { include: "@parameter" },
      { include: "@expression" },
    ],
    parameter: [
      [/(?<=[(,]\s{0,20}|^\s{0,20}|\w\s{1,20})(\*\*?|&)?([a-z_]\w*)(?=\s*(?:[,)=]|$))/, ["storage", "function-parameter"]],
      [/(?<=[(,]\s{0,20}|^\s{0,20}|\w\s{1,20})([a-z_]\w*)(:)(?!:)/, ["", "constant"]],
    ],

    expression: [
      [/#.*/, "comment"],
      { include: "@strings" },
      [/0[xXbBoO][\da-fA-F_]+|\d[\d_]*(?:\.\d[\d_]*)?(?:[eE][+-]?\d+)?/, "number"],
      [/@@?\w+|\$(?:\w+|[!@&`'+~=/\\,;.<>*$?:"])/, "variable"],
      // :simbolo   clave:
      [/(:)(")/, ["constant", "symbol"], "@symbolString"],
      [/(?<![:\w])(:)((?:@@?|\$)?[A-Za-z_]\w*[?!=]?(?!=)|[-+*/%<>=!~[\]]+)/, ["constant", "symbol"]],
      [/([A-Za-z_]\w*[?!]?)(:)(?![:\w])/, ["symbol", "constant"]],
      [/\?(?:\\.|[^\s\w]|\w(?!\w))(?<=[\s(,=[{>]\?\\?.)/, "string"],
      [/(\.)(new)\b(?![?!])/, ["punctuation", "storage"]],
      [/(&?\.)([A-Za-z_]\w*[?!]?)/, ["punctuation", "function"]],
      [/(::)([a-z_]\w*[?!]?)/, ["punctuation", "function"]],
      [/::/, "punctuation"],
      [/[A-Z]\w*(?=\s*(?:\.|::))/, "library-class"],
      [/(?:Integer|Float|String|Array)(?=\()/, "builtin-function"],
      [/[A-Z]\w*/, { cases: { "@default": "constant-name" } }],
      // Variable que se declara al inicio de la línea
      [/^(\s*)([a-z_]\w*)(?=\s*(?:\|\||&&|[-+*/])?=(?![=~>]))/, ["", "field"]],
      [/(?:defined|block_given)\?/, "keyword"],
      [/[a-z_]\w*[?!]?(?=\()/, { cases: { "@keywords": "keyword", "@storage": "storage", "@functions": "builtin-function", "@operators": "operator", "@default": "function" } }],
      [/[a-zA-Z_\xC0-\u{10FFFF}]\w*[?!]?/u, { cases: {
        "@keywords": "keyword", "@operators": "operator", "@storage": "storage", "@constants": "constant", "@languageVars": "language-variable",
        "@functions": "builtin-function", "@default": "",
      } }],
      [/=>/, "accessor"],
      [/\|(?<=(?:\bdo|\{)\s{0,20}\|)/, "punctuation", "@blockArgs"],
      [/!(?=[%/])|[=<>!&|+\-*/%^~?]+/, "operator"],
      [/[()[\]{},;.:\\]/, "punctuation"],
    ],
    blockArgs: [
      [/\|/, "punctuation", "@pop"],
      [/\w+/, "variable"],
      [/[*&]/, "storage"],
      [/[,();]/, "punctuation"],
      [/$/, "", "@pop"],
    ],

    strings: [
      [/<<[~-]?(["'`]?)([A-Z]\w*)(\1)/, "string", "@heredocLine"],
      [/"/, "string-punctuation", "@double"],
      [/'/, "string-punctuation", "@single"],
      [/`/, "string-punctuation", "@backticks"],
      [/%r\{/, "regex", "@braceRegex"],
      [/%r\((?:[^()\\]|\\.|\((?:[^()\\]|\\.|\([^()]*\))*\))*\)[imxo]*/, "regex"],
      [/%r([!|/,])(?:(?!\1)[^\\]|\\.)*\1[imxo]*/, "regex"],
      ...symbolList,
      ...percent,
      [/\/(?<=(?:^|[=(,[{|&!~;:]|<<|\b(?:if|unless|when|and|or|not|while|until|return|match|split|gsub|sub|scan)|[a-z_][?!]?(?=\s))\s{0,20}\/)(?![ =])/, "regex", "@regex"],
    ],
    // Lo que queda de la línea donde se abre el heredoc
    heredocLine: [[/$(?<=<<[~-]?["'`]?([A-Z]\w*)(?!\w).*)/, "", ["@pop", "@heredoc.$1"]], { include: "@expression" }],
    heredoc: [["^\\s*$1$", "string", "@pop"], INTERPOLATION, [/\\./, "escape"], [/[^#\\]+|#/, "string"]],
    double: quoted('"', { multiline: true, extra: [INTERPOLATION] }),
    single: quoted("'", { multiline: true, escapes: /\\[\\']/ }),
    backticks: quoted("`", { multiline: true, extra: [INTERPOLATION] }),
    ...percentStates,
    ...symbolStates,
    symbolString: [[/"/, "symbol", "@pop"], INTERPOLATION, [/\\./, "escape"], [/[^"\\#]+|#/, "symbol"]],
    braceRegex: [[/\}[imxounse]*/, "regex", "@pop"], [/\{/, "regex", "@braceRegex"], INTERPOLATION, [/\\./, "escape"], [/[^{}\\#]+|#/, "regex"]],
    regex: [
      [/\/[imxounse]*/, "regex", "@pop"],
      [/\\./, "escape"],
      INTERPOLATION,
      [/[^/\\#]+|#/, "regex"],
      [/$/, "", "@pop"],
    ],
    interpolated: [[/\}/, "interpolation", "@pop"], [/\{/, "punctuation", "@braces"], { include: "@expression" }],
    braces: [[/\}/, "punctuation", "@pop"], [/\{/, "punctuation", "@braces"], { include: "@expression" }],
  },
});
