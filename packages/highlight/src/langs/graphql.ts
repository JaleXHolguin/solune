import { defineLanguage } from "../define/index.ts";
import { quoted } from "./shared.ts";

export default defineLanguage({
  name: "graphql",
  aliases: ["gql"],
  words: {
    declarations: ["type", "interface", "input", "enum", "union", "scalar", "directive", "extend", "schema", "fragment",
      "query", "mutation", "subscription", "implements", "on", "repeatable"],
  },
  states: {
    root: [
      { include: "@common" },
      [/"(?:[^"\\]|\\.)*"/, "comment"],
      [/(directive)(\s+)(@\w+)/, ["storage", "", "function"], "@directive"],
      [/(scalar)(\s+)(\w+)/, ["storage", "", "package"]],
      [/(?:extend\s+)?schema\b/, "storage", "@schemaHead"],
      [/(enum)(\s+)(\w+)/, ["storage", "", "library-type"], "@enumHead"],
      [/(query|mutation|subscription|fragment)(\s+)(\w+)/, ["storage", "", "function"], "@operation"],
      [/(?:query|mutation|subscription)(?=\s*[{(])/, "storage", "@operation"],
      [/\{/, "punctuation", "@fields"],
      [/\w+/, { cases: { "@declarations": "storage", "@default": "library-type" } }],
      [/[&=|]/, "operator"],
    ],
    // schema @link(url: "...") { query: Query }
    schemaHead: [
      [/\{/, "punctuation", ["@pop", "@fields"]],
      [/^(?=[a-z])/, "", "@pop"],
      [/\(/, "", "@schemaArguments"],
      { include: "@common" },
      [/"(?:[^"\\]|\\.)*"/, "comment"],
    ],
    schemaArguments: [[/"(?:[^"\\]|\\.)*"(?!\s*$)/, "string"], { include: "@arguments" }],
    common: [
      [/#.*/, "comment"],
      [/"""/, "comment", "@doc"],
      [/@\w+/, "function"],
      [/\$\w+/, "variable"],
      [/\(/, "", "@arguments"],
      [/!/, "type-operator"],
      [/[}:,]/, "punctuation"],
      [/[[\])]/, ""],
    ],
    // directive @x(a: Int) on FIELD | OBJECT
    directive: [
      [/on\b/, "storage"],
      [/^(?!\s*(?:on\b|[|A-Z)]|repeatable))(?=.)/, "", "@pop"],
      { include: "@common" },
      [/repeatable\b/, "function", "@repeatable"],
      [/\w+/, "library-type"],
      [/\|/, ""],
    ],
    repeatable: [[/on\b/, "storage"], [/[A-Z_]+/, "function"], [/\s+|\|/, ""], [/(?=\S)/, "", ["@pop", "@pop"]]],
    doc: [[/"""/, "comment", "@pop"], [/[^"]+|"/, "comment"]],

    // type X { campo(arg: Tipo): Tipo }
    fields: [
      [/\}/, "punctuation", "@pop"],
      [/"(?:[^"\\]|\\.)*"(?=\s*$)/, "comment"],
      // [Tipo]: los corchetes se leen como parte del tipo
      [/[[\]]/, "library-type"],
      { include: "@common" },
      [/(?<=[:[]\s{0,20})\w+/, "library-type"],
      [/\w+/, "schema-field"],
    ],
    arguments: [
      [/\)/, "", "@pop"],
      [/"(?:[^"\\]|\\.)*"(?=\s*$)/, "comment"],
      { include: "@common" },
      [/(\$?\w+)(\s*)(:)/, ["parameter", "", "punctuation"]],
      { include: "@values" },
      [/=/, "punctuation"],
      [/\w+/, "library-type"],
    ],
    values: [
      [/"/, "string-punctuation", "@dstring"],
      [/-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/, "number"],
      [/(?:true|false|null)\b/, "constant"],
      [/\b[A-Z][A-Z\d_]*\b(?!\s*[!\]])/, "enum-value"],
      [/\{/, "punctuation", "@object"],
    ],
    object: [[/\}/, "punctuation", "@pop"], { include: "@arguments" }],
    enumHead: [
      [/\{/, "punctuation", ["@pop", "@enumBody"]],
      [/(?=[^\s@{(])/, "", "@pop"],
      { include: "@common" },
    ],
    enumBody: [
      [/\}/, "punctuation", "@pop"],
      [/"(?:[^"\\]|\\.)*"/, "comment"],
      { include: "@common" },
      [/\w+/, "enum-value"],
    ],

    // Consultas: los nombres son campos, no tipos
    operation: [
      [/(on)(\s+)(\w+)/, ["storage", "", "library-type"]],
      [/\{/, "punctuation", ["@pop", "@selection"]],
      { include: "@common" },
      { include: "@arguments" },
    ],
    selection: [
      [/\}/, "punctuation", "@pop"],
      [/\{/, "punctuation", "@selection"],
      { include: "@common" },
      [/(\.{3})(\s*)(on)(\s+)(\w+)/, ["operator", "", "storage", "", "library-type"]],
      [/(\.{3})(\w+)/, ["operator", "variable"]],
      [/\.{3}/, "operator"],
      [/(\w+)(\s*)(:)/, ["string", "", "punctuation"]],
      [/\w+/, "schema-field"],
    ],
    dstring: quoted('"', { token: "schema-string" }),
  },
});
