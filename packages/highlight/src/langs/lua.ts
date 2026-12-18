import { defineLanguage } from "../define/index.ts";
import { quoted } from "./shared.ts";

const ESCAPE = /\\(?:x[\da-fA-F]{2}|u\{[\da-fA-F]+\}|\d{1,3}|.)/;

export default defineLanguage({
  name: "lua",
  words: {
    keywords: ["if", "then", "else", "elseif", "end", "for", "while", "do", "in", "repeat", "until", "return", "break", "goto", "function"],
    storage: ["local"],
    operators: ["and", "or", "not"],
    constants: ["true", "false", "nil", "_G", "_VERSION"],
    self: ["self"],
    builtins: ["assert", "collectgarbage", "dofile", "error", "getmetatable", "ipairs", "load", "loadfile", "next", "pairs",
      "pcall", "print", "rawequal", "rawget", "rawlen", "rawset", "require", "select", "setmetatable", "tonumber", "tostring", "type", "xpcall"],
  },
  states: {
    root: [
      [/^#!.*/, "comment"],
      [/---(?!-)/, "comment", "@doc"],
      [/--\[(=*)\[/, "comment", "@longComment.$1"],
      [/--.*/, "comment"],
      [/(function)(\s+)((?:\w+[.:]){0,8})(\w+)/, ["keyword", "", "function", "function"], "@parameters"],
      [/(function)(\s*)(?=\()/, ["keyword", ""], "@parameters"],
      { include: "@values" },
    ],
    // Anotaciones de LuaLS: ---@param nombre tipo
    doc: [
      [/$/, "", "@pop"],
      [/(@(?:param|field)\b)(\s*)([\w.]+\??)?/, ["doc-tag", "", "doc-attribute"], "@docType"],
      [/@\w+/, "doc-tag", "@docType"],
      [/[^@]+|@/, "comment"],
    ],
    docType: [[/.+/, "library-class", "@pop"], [/$/, "", "@pop"]],
    parameters: [
      [/\)|$/, "", "@pop"],
      [/\w+/, "function-parameter"],
      [/[.(,]+/, ""],
    ],
    values: [
      [/"/, "string-punctuation", "@dstring"],
      [/'/, "string-punctuation", "@sstring"],
      [/\[(=*)\[/, "string-punctuation", "@long.$1"],
      [/0[xX][\da-fA-F.]+(?:[pP][+-]?\d+)?|(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?/, "number"],
      [/(::)(\s*\w+\s*)(::)/, ["interpolation", "string", "interpolation"]],
      [/(goto)(\s+)(\w+)/, ["keyword", "", "string"]],
      [/<(?:const|close)>/, "storage"],
      [/math\.(?:huge|pi)\b/, "constant"],
      // Solo la biblioteca estándar: en los demás casos es una función normal
      [/(?:string|table|math|io|os|debug|coroutine|utf8|package)\.\w+/, "builtin-function"],
      [/(?<=[.:]\s{0,20})\w+(?=\s{0,20}(?:[({"']|\[=*\[))/, "library-method"],
      [/\w+(?=\s{0,20}(?:[({"']|\[=*\[))/, {
        cases: { "@keywords": "keyword", "@storage": "storage", "@operators": "operator", "@constants": "constant", "@self": "language-variable", "@builtins": "builtin-function", "@default": "library-method" },
      }],
      [/(?<=[^.]\.\s{0,20})\w+/, "table-field"],
      [/\w+/, {
        cases: { "@keywords": "keyword", "@storage": "storage", "@operators": "operator", "@constants": "constant", "@self": "language-variable", "@builtins": "builtin-function", "@default": "variable" },
      }],
      [/\.{3}/, "constant"],
      [/\.\.|[-+*/%^#]+|[=<>~]=|[=<>]+/, "type-operator"],
    ],
    dstring: quoted('"', { escapes: ESCAPE }),
    sstring: quoted("'", { escapes: ESCAPE }),
    long: [["\\]$1\\]", "string-punctuation", "@pop"], [/[^\]]+|\]/, "string"]],
    longComment: [["\\]$1\\]", "comment", "@pop"], [/[^\]]+|\]/, "comment"]],
  },
});
