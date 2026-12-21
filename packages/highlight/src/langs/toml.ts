import { defineLanguage } from "../define/index.ts";
import { quoted } from "./shared.ts";

export default defineLanguage({
  name: "toml",
  states: {
    root: [
      { include: "@comments" },
      [/^\s*\[\[?/, "punctuation", "@table"],
      { include: "@keys" },
      [/=/, "accessor", "@value"],
    ],
    comments: [[/#.*/, "plain-comment"]],
    table: [
      [/\]\]?|$/, "punctuation", "@pop"],
      [/"[^"]*"|'[^']*'|[^\s.\]"']+/, "section"],
    ],
    keys: [
      [/[\w-]+/, "toml-key"],
      [/(["'])([^"']*)(\1)/, ["toml-key", "", "toml-key"]],
      [/\./, "toml-key"],
    ],

    value: [
      [/$/, "", "@pop"],
      { include: "@values" },
    ],
    values: [
      { include: "@comments" },
      [/"""/, "string-punctuation", "@multi"],
      [/'''/, "string-punctuation", "@rawMulti"],
      [/"/, "string-punctuation", "@dstring"],
      [/'[^']*'?/, "string"],
      [/\d{4}-\d\d-\d\d(?:[Tt ][\d:.]+)?(?:Z|[+-]\d\d:\d\d)?|\d\d:\d\d:\d\d/, ""],
      [/[-+]?(?:0[xob][\da-fA-F_]+|\d[\d_]*(?:\.[\d_]+)?(?:[eE][+-]?\d+)?|inf|nan)\b/, "number"],
      [/(?:true|false)\b/, "constant"],
      [/\[/, "punctuation", "@array"],
      [/\{/, "punctuation", "@inline"],
      [/,/, "punctuation"],
    ],
    array: [[/\]/, "punctuation", "@pop"], { include: "@values" }],
    inline: [
      [/\}/, "punctuation", "@pop"],
      [/=/, "accessor", "@inlineValue"],
      { include: "@keys" },
      { include: "@values" },
    ],
    inlineValue: [[/(?=[,}])|$/, "", "@pop"], { include: "@values" }],

    dstring: quoted('"'),
    multi: quoted('"""', { multiline: true }),
    rawMulti: [[/'''/, "string-punctuation", "@pop"], [/[^']+|'/, "string"]],
  },
});
