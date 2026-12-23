import { defineLanguage, type Rule } from "../define/index.ts";

/** Un objeto y las listas dentro de él; los objetos interiores usan `inner`. */
const object = (key: string, inner: string): Rule[] => [
  { include: "@common" },
  [/\}/, "punctuation", "@pop"],
  [/"(?=(?:[^"\\]|\\.)*"\s*:)/, "json-key-punctuation", `@${key}`],
  [/\{/, "punctuation", "@nested"],
  [/\[/, "punctuation", `@${inner}`],
];
const key = (token: "json-key" | "json-key-nested"): Rule[] => [
  [/\\./, "escape"],
  [/"/, "json-key-punctuation", "@pop"],
  [/[^"\\]+/, token],
  [/$/, "", "@pop"],
];
const list = (inner: string): Rule[] => [
  { include: "@common" },
  [/\]/, "punctuation", "@pop"],
  [/\{/, "punctuation", `@${inner}`],
  [/\[/, "punctuation", inner === "object" ? "@list" : "@nestedList"],
  // ["a": 1] no es válido, pero sus comillas tienen que cerrarse igual
  [/"/, "string-punctuation", "@string"],
];

export default defineLanguage({
  name: "json",
  aliases: ["webmanifest"],
  states: {
    root: [
      { include: "@common" },
      // Un trozo sin llaves, como los que se pegan en una guía: "scripts": { ... }
      [/"(?=(?:[^"\\]|\\.)*"\s*:)/, "json-key-punctuation", "@key"],
      [/\{/, "punctuation", "@object"],
      [/\[/, "punctuation", "@list"],
      [/[}\]]/, "punctuation"],
    ],
    object: object("key", "nestedList"),
    nested: object("nestedKey", "nestedList"),
    list: list("object"),
    nestedList: list("nested"),
    common: [
      [/\/\/.*/, "comment"],
      [/\/\*/, "comment", "@blockComment"],
      [/"(?!(?:[^"\\]|\\.)*"\s*:)/, "string-punctuation", "@string"],
      [/-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/, "number"],
      [/(?:true|false|null)\b/, "constant"],
      [/[,:]/, "terminator"],
    ],
    key: key("json-key"),
    nestedKey: key("json-key-nested"),
    string: [
      [/\\(?:u[\da-fA-F]{4}|.)/, "escape"],
      [/"/, "string-punctuation", "@pop"],
      [/[^"\\]+/, "json-string"],
      [/$/, "", "@pop"],
    ],
    blockComment: [[/\*\//, "comment", "@pop"], [/[^*]+|\*/, "comment"]],
  },
});
