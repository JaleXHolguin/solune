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
      [/"(?!"")(?:[^"\\]|\\.)*"/, "plain-comment"],
      [/(directive)(\s+)(@\w+)/, ["declaration", "", "function-name"], "@directive"],
      [/(scalar)(\s+)(\w+)/, ["declaration", "", "package"]],
      [/(?:extend\s+)?schema\b/, "declaration", "@schemaHead"],
      [/(enum)(\s+)(\w+)/, ["declaration", "", "library-type"], "@enumHead"],
      [/(query|mutation|subscription|fragment)(\s+)(\w+)/, ["declaration", "", "function-name"], "@operation"],
      [/(?:query|mutation|subscription)(?=\s*[{(])/, "declaration", "@operation"],
      [/\{/, "sign", "@fields"],
      // Un campo sin su type: id: ID!
      [/\w+(?=\s{0,10}(?:\([^)\n]{0,300}\)\s{0,10})?:)/, "schema-field"],
      [/\w+/, { cases: { "@declarations": "declaration", "@default": "library-type" } }],
      [/[&=|]/, "operator"],
    ],
    // schema @link(url: "...") { query: Query }
    schemaHead: [
      [/\{/, "sign", ["@pop", "@fields"]],
      [/^(?=[a-z])/, "", "@pop"],
      [/\(/, "bracket", "@schemaArguments"],
      { include: "@common" },
      [/"(?!"")(?:[^"\\]|\\.)*"/, "plain-comment"],
    ],
    schemaArguments: [[/"(?:[^"\\]|\\.)*"(?!\s*$)/, "string"], { include: "@arguments" }],
    common: [
      [/#.*/, "plain-comment"],
      [/"""/, "plain-comment", "@doc"],
      [/@\w+/, "function-name"],
      [/\$\w+/, "variable"],
      [/\(/, "bracket", "@arguments"],
      [/!/, "type-operator"],
      [/[}:,]/, "sign"],
      [/[[\])]/, ""],
    ],
    // directive @x(a: Int) on FIELD | OBJECT
    directive: [
      [/on\b/, "declaration"],
      [/^(?!\s*(?:on\b|[|A-Z)]|repeatable))(?=.)/, "", "@pop"],
      { include: "@common" },
      [/repeatable\b/, "function-name", "@repeatable"],
      [/\w+/, "library-type"],
      [/\|/, ""],
    ],
    repeatable: [[/on\b/, "declaration"], [/[A-Z_]+/, "function-name"], [/\s+|\|/, ""], [/(?=\S)/, "", ["@pop", "@pop"]]],
    doc: [[/"""/, "plain-comment", "@pop"], [/[^"]+|"/, "plain-comment"]],

    // type X { campo(arg: Tipo): Tipo }
    fields: [
      [/\}/, "sign", "@pop"],
      [/"(?:[^"\\]|\\.)*"(?=\s*$)/, "plain-comment"],
      // [Tipo]: los corchetes se leen como parte del tipo
      [/[[\]]/, "library-type"],
      { include: "@common" },
      [/(?<=[:[]\s{0,20})\w+/, "library-type"],
      [/\w+/, "schema-field"],
    ],
    arguments: [
      [/\)/, "bracket", "@pop"],
      [/"(?:[^"\\]|\\.)*"(?=\s*$)/, "schema-string"],
      { include: "@common" },
      [/(\$?\w+)(\s*)(:)/, ["parameter", "", "sign"]],
      { include: "@values" },
      [/=/, "sign"],
      [/\w+/, "library-type"],
    ],
    values: [
      [/"/, "string-punctuation", "@dstring"],
      [/-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/, "number"],
      [/(?:true|false|null)\b/, "constant"],
      [/\b[A-Z][A-Z\d_]*\b(?!\s*[!\]])/, "enum-value"],
      [/\{/, "sign", "@object"],
    ],
    object: [[/\}/, "sign", "@pop"], { include: "@arguments" }],
    enumHead: [
      [/\{/, "sign", ["@pop", "@enumBody"]],
      [/(?=[^\s@{(])/, "", "@pop"],
      { include: "@common" },
    ],
    enumBody: [
      [/\}/, "sign", "@pop"],
      [/"(?!"")(?:[^"\\]|\\.)*"/, "plain-comment"],
      { include: "@common" },
      [/\w+/, "enum-value"],
    ],

    // Consultas: los nombres son campos, no tipos
    operation: [
      [/(on)(\s+)(\w+)/, ["declaration", "", "library-type"]],
      [/\{/, "sign", ["@pop", "@selection"]],
      { include: "@common" },
      { include: "@arguments" },
    ],
    selection: [
      [/\}/, "sign", "@pop"],
      [/\{/, "sign", "@selection"],
      { include: "@common" },
      [/(\.{3})(\s*)(on)(\s+)(\w+)/, ["operator", "", "declaration", "", "library-type"]],
      [/(\.{3})(\w+)/, ["operator", "variable"]],
      [/\.{3}/, "operator"],
      [/(\w+)(\s*)(:)/, ["string", "", "sign"]],
      [/\w+/, "schema-field"],
    ],
    dstring: quoted('"', { token: "schema-string" }),
  },
});
