import { defineLanguage } from "../define/index.ts";

const IDENT = "[a-zA-Z_][\\w]*";

export default defineLanguage({
  name: "zig",
  words: {
    // Control de flujo; el resto de palabras clave, los tipos primitivos y las constantes van como storage
    keywords: ["if", "else", "switch", "while", "for", "break", "continue", "return", "defer", "errdefer", "try",
      "catch", "orelse", "unreachable", "suspend", "resume", "nosuspend", "async", "await"],
    storage: ["const", "var", "pub", "fn", "struct", "enum", "union", "opaque", "error", "test", "comptime", "inline",
      "noinline", "extern", "export", "packed", "threadlocal", "volatile", "allowzero", "align", "linksection",
      "callconv", "addrspace", "usingnamespace", "and", "or", "asm", "anyframe", "noalias",
      "null", "undefined", "true", "false",
      "bool", "void", "noreturn", "type", "anyerror", "anytype", "anyopaque", "comptime_int", "comptime_float",
      "isize", "usize", "c_char", "c_short", "c_ushort", "c_int", "c_uint", "c_long", "c_ulong", "c_longlong",
      "c_ulonglong", "c_longdouble", "f16", "f32", "f64", "f80", "f128"],
  },
  states: {
    root: [
      [/\/\/\/(?!\/).*/, "plain-comment"],
      [/\/\/(?=.*\b(?:TODO|FIXME|XXX)\b)/, "comment", "@todoComment"],
      [/\/\/.*/, "comment"],
      [/\\\\.*/, "plain-string"],
      [/"/, "string", "@string"],
      [/'(?:[^'\\]|\\(?:x[\da-fA-F]{2}|u\{[\da-fA-F]+\}|.))'/, "string"],
      [/0x[\da-fA-F_]+(?:\.[\da-fA-F_]+)?(?:[pP][+-]?\d+)?|0o[0-7_]+|0b[01_]+|\d[\d_]*(?:\.\d[\d_]*)?(?:[eE][+-]?\d+)?/, "number"],
      // Identificador con comillas: @"nombre raro"
      [/@"(?:[^"\\\n]|\\.)*"?/, "base-variable"],
      [/@\w+/, "native-function"],
      // u8   i32   u0
      [/\b[iu]\d+\b/, "declaration"],
      // ArrayList(u8)
      [new RegExp(`[A-Z]\\w*(?=\\s{0,20}\\()`, "u"), "plain-type"],
      [new RegExp(`${IDENT}(?=\\s{0,20}\\()`, "u"), { cases: { "@keywords": "keyword", "@storage": "declaration", "@default": "function-name" } }],
      [new RegExp(IDENT, "u"), { cases: { "@keywords": "keyword", "@storage": "declaration", "@default": "base-variable" } }],
      [/[.:]/, "accessor"],
      [/[;,]/, "punctuation"],
      [/[{}()[\]]/, ""],
      [/[-+*/%=<>!&|^~?]+/, "operator"],
    ],
    todoComment: [[/$/, "", "@pop"], [/\b(?:TODO|FIXME|XXX)\b/, "doc-tag"], [/\w+|[^\w]/, "comment"]],
    string: [
      [/\\(?:x[\da-fA-F]{2}|u\{[\da-fA-F]+\}|.)/, "escape"],
      [/"/, "string", "@pop"],
      [/$/, "", "@pop"],
      [/[^"\\]+/, "string"],
    ],
  },
});
