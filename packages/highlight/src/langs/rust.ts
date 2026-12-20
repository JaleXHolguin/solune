import { defineLanguage, re, type Rule } from "../define/index.ts";
import { slashComments } from "./shared.ts";

const ID = String.raw`[a-zA-Z_\xC0-\u{10FFFF}][\w\xC0-\u{10FFFF}]*`;
const NAME = `(?:r#)?${ID}`;
const KEYWORDS = ["if", "else", "match", "loop", "while", "for", "return", "break", "continue", "await", "try", "yield"];
const STORAGE = ["let", "mut", "const", "static", "fn", "pub", "use", "mod", "struct", "enum", "trait", "impl", "type",
  "where", "as", "in", "ref", "move", "unsafe", "async", "extern", "crate", "dyn", "box", "macro"];
const RESERVED = [...KEYWORDS, ...STORAGE].join("|");
const NUMBER: Rule = [/(0[xob][\da-fA-F_]+?|\d[\d_]*(?:\.\d[\d_]*)?(?:[eE][+-]?\d+)?_?)([iuf](?:8|16|32|64|128|size))?(?![\w])/, ["number", "plain-type"]];
// El espacio es válido en una macro, pero "if !(...)" es una negación.
const MACRO: Rule = [re`(?!(?:${RESERVED})\b)(${NAME})([ \t]{0,20})(!)(?!=)`, ["function-name", "", "function-name"]];

export default defineLanguage({
  name: "rust",
  aliases: ["rs"],
  words: {
    keywords: KEYWORDS,
    storage: STORAGE,
    languageVars: ["self", "Self", "super"],
    types: ["bool", "char", "str", "u8", "u16", "u32", "u64", "u128", "usize", "i8", "i16", "i32", "i64", "i128", "isize",
      "f32", "f64",
      // Tipos de C y de SIMD, los únicos habituales en minúscula
      "c_char", "c_schar", "c_uchar", "c_short", "c_ushort", "c_int", "c_uint", "c_long", "c_ulong", "c_longlong", "c_ulonglong",
      "c_float", "c_double", "c_void", "size_t", "ssize_t", "uint8x8_t", "uint8x16_t", "uint16x8_t", "uint32x4_t", "uint64x2_t",
      "__m128i", "__m256i", "__m512i", "v128"],
  },
  states: {
    root: [
      { include: "@comments" },
      { include: "@strings" },
      // #[derive(Debug)]
      [/(#!?)(\[)/, ["attribute-macro", "sign"], "@attribute"],
      [re`(mod)([ \t]+)(${NAME})`, ["other-keyword", "", "package"]],
      [re`(fn)([ \t]+)(${NAME})`, ["other-keyword", "", "function-name"]],
      [re`(struct|enum|union|trait|type)([ \t]+)(${NAME})`, ["storage", "", "plain-type"]],
      [/(macro_rules!)(\s*)(\w+)/, ["function-name", "", "function-name"]],
      [re`(const|static)([ \t]+)(?:(mut)([ \t]+))?(${NAME})(?=[ \t]{0,20}:)`, ["storage", "", "storage", "", "rust-constant"]],
      { include: "@expression" },
    ],
    expression: [
      NUMBER,
      // 'a
      [re`(')(${ID})(?!')`, ["sign", "rust-lifetime"]],
      MACRO,
      [/(\.)(await)\b/, ["type-operator", "flow-keyword"]],
      [re`(\.)(${NAME})(?=[ \t]{0,20}(?:\(|::<))`, ["type-operator", "function-name"]],
      [re`(\.)(${NAME})`, ["type-operator", "rust-field"]],
      [re`${NAME}(?=::<[^>]{0,200}>+\()`, "function-name"],
      [re`(r#${ID}|[a-z_]\w*)(?=[ \t]{0,20}::)`, {
        cases: { "@languageVars": "language-variable", "@storage": "storage", "@types": "plain-type", "@default": "rust-namespace" },
      }],
      [re`([a-z_]\w*|r#${ID})(?=[ \t]{0,20}\()`, { cases: {
        "@languageVars": "language-variable", "@keywords": "flow-keyword", "@storage": "storage", "@types": "plain-type", "@default": "function-name",
      } }],
      [re`r#${ID}`, "plain-variable"],
      [/(?:true|false)\b/, "rust-boolean"],
      [/(?<=(?:\b(?:dyn|impl)|(?<!:):|\+)[ \t]{0,20})(?:FnOnce|FnMut|Fn)(?=[ \t]{0,20}\()/, "plain-type"],
      [/(?<=(?:[A-Z]\w{0,100}|::)<[^;{}]{0,160})(?<!\w)_(?=[ \t]{0,20}[>,])/, "plain-type"],
      [/(?!(?:Some|None|Ok|Err)\b)[A-Z\xC0-\xDE]\w*(?=\()/u, "function-name"],
      [/[A-Z\xC0-\xDE][A-Z\xC0-\xDE\d_]+(?![a-zA-Z\xC0-\u{10FFFF}\d_])/u, "rust-constant"],
      [/[A-Z\xC0-\xDE][\w\xC0-\u{10FFFF}]*/u, { cases: { "@languageVars": "language-variable", "@default": "plain-type" } }],
      [/[a-zA-Z\xC0-\u{10FFFF}][\w\xC0-\u{10FFFF}]*|_\w*/u, { cases: {
        "@languageVars": "language-variable", "@keywords": "flow-keyword", "@storage": "declaration", "@types": "plain-type", "@default": "plain-variable",
      } }],
      [/<(?![=<])(?=[\w\s,'&:<>()[\];=+?]{1,200}(?<!=)>)|(?<=[\w>)\]?])>(?![=\s]*\d|=)|(?<=->.{0,80}|<(?![=<])[^<>]{0,120})>(?!=)/, "sign"],
      [/=>|->|::|\.{2,3}=?|[+\-*/%^?&$@:.](?!=)(?<!&&)(?!&&)/, "type-operator"],
      [/[=<>!&|+\-*/%^]+/, "operator"],
      [/[()[\]]/, "sign"],
      [/[{},;]/, "sign"],
    ],
    attribute: [
      [/\]/, "sign", "@pop"],
      [/[[({]/, "sign", "@attributeGroup"],
      { include: "@attributeBody" },
    ],
    attributeGroup: [[/[\])}]/, "sign", "@pop"], [/[[({]/, "sign", "@attributeGroup"], { include: "@attributeBody" }],
    attributeBody: [
      { include: "@comments" },
      { include: "@strings" },
      NUMBER,
      MACRO,
      [/(?:true|false)\b/, "rust-boolean"],
      [/[A-Z\xC0-\xDE]\w*/u, "plain-type"],
      [re`${NAME}`, { cases: { "@types": "plain-type", "@default": "attribute-macro" } }],
      [/::/, "attribute-macro"],
      [/=/, "operator"],
      [/,/, "sign"],
    ],

    strings: [
      [/[bc]?r(#*)"/, "string", "@raw.$1"],
      [/[bc]?"/, "string-punctuation", "@string"],
      [/b?'(?:[^'\\]|\\(?:x[\da-fA-F]{2}|u\{[\da-fA-F]+\}|.))'/, "string"],
    ],
    string: [
      [/\\(?:x[\da-fA-F]{2}|u\{[\da-fA-F_]+\}|.)|\\$/, "escape"],
      [/"/, "string-punctuation", "@pop"],
      [/[^"\\]+/, "string"],
    ],
    raw: [['"$1', "string", "@pop"], [/[^"]+|"/, "string"]],
    // Los comentarios de bloque de Rust se anidan
    // Los de documentación (/// y //!) tienen otro estilo en algunos temas
    comments: [[/\/\/[/!].*/, "plain-comment"], ...slashComments],
    comment: [[/\*\//, "plain-comment", "@pop"], [/\/\*/, "plain-comment", "@comment"], [/[^*/]+|[*/]/, "plain-comment"]],
  },
});
