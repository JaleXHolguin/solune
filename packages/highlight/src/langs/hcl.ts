import { defineLanguage } from "../define/index.ts";
import { NUMBER } from "./shared.ts";

export default defineLanguage({
  name: "hcl",
  aliases: ["terraform", "tf", "tfvars"],
  words: {
    types: ["string", "number", "bool", "list", "map", "set", "object", "tuple", "any"],
    constants: ["true", "false", "null"],
    keywords: ["for", "in", "if", "else", "endif", "endfor"],
  },
  states: {
    root: [
      { include: "@comments" },
      // resource "aws_vpc" "this" {
      [/(?<![\w-])([\w-]+)(?=\s{0,20}(?:"[^"\n]*"\s{0,20}){0,3}\{)/, "plain-type", "@blockHead"],
      [/(?<![\w-])([\w-]+)(\s*)(=)(?![=>])/, ["hcl-key", "", "operator"], "@value"],
      // Un trozo suelto de una lista: "us-east-1a",
      [/"/, "string-punctuation", "@dstring"],
      [/[}\]),]/, "punctuation"],
    ],
    comments: [
      [/(?:#|\/\/).*/, "plain-comment"],
      [/\/\*/, "plain-comment", "@comment"],
    ],
    // Los comentarios van como plain-comment: night-owl-light los pinta como los de #
    comment: [[/\*\//, "plain-comment", "@pop"], [/[^*]+|\*/, "plain-comment"]],
    blockHead: [
      [/"[^"\n]*"/, "enum-member"],
      [/\{/, "punctuation", ["@pop", "@block"]],
    ],
    block: [
      [/\}/, "punctuation", "@pop"],
      { include: "@root" },
    ],

    // Valor de un atributo: termina con la línea, salvo dentro de llaves, corchetes o paréntesis
    value: [
      [/$/, "", "@pop"],
      [/(?=\})/, "", "@pop"],
      { include: "@expression" },
    ],
    expression: [
      { include: "@comments" },
      [/"/, "string-punctuation", "@dstring"],
      [/(<<-?)(\w+)/, ["operator", "keyword"], "@heredoc.$2"],
      [NUMBER, "number"],
      [/\{/, "punctuation", "@braces"],
      [/\[/, "punctuation", "@brackets"],
      [/\(/, "", "@parens"],
      [/(?<![\w-])([\w-]+)(\s*)(\()/, [{ cases: { "@types": "storage", "@default": "builtin-function" } }, "", "punctuation"], "@call"],
      [/(\.)([\w-]+)/, ["type-operator", "hcl-key"]],
      [/\[\*\]|\.\*/, "operator"],
      [/=>/, "storage"],
      // Shiki solo colorea los nombres sueltos dentro de corchetes, for e interpolaciones
      [/[\w-]+/, { cases: { "@constants": "language-constant", "@keywords": "keyword", "@types": "storage", "@default": "plain-text" } }],
      [/[-+*/%<>=!&|?:]+|\.\.\./, "type-operator"],
      [/,/, "punctuation"],
    ],
    braces: [
      [/\}/, "punctuation", "@pop"],
      [/for\b/, "keyword", ["@pop", "@forBody"]],
      [/(?<![\w-])([\w-]+)(\s*)(=|:)(?![=>])/, ["hcl-key", "", "operator"]],
      // En los valores de un objeto, Shiki no colorea los atributos (var.nombre)
      [/\.[\w-]+/, ""],
      { include: "@expression" },
    ],
    forBody: [[/\}/, "punctuation", "@pop"], { include: "@names" }],
    brackets: [[/\]/, "punctuation", "@pop"], { include: "@names" }],
    names: [
      { include: "@comments" },
      [NUMBER, "number"],
      [/[\w-]+(?![\w-]|\s*\()/, { cases: { "@constants": "language-constant", "@keywords": "keyword", "@types": "storage", "@default": "hcl-key" } }],
      { include: "@expression" },
    ],
    parens: [[/\)/, "", "@pop"], { include: "@expression" }],
    call: [[/\)/, "punctuation", "@pop"], { include: "@expression" }],

    dstring: [
      [/\$\$\{|%%\{/, "string"],
      [/[$%]\{/, "storage", "@interpolation"],
      [/\\./, "escape"],
      [/"/, "string-punctuation", "@pop"],
      [/[^"\\$%]+|[$%]/, "string"],
      [/$/, "", "@pop"],
    ],
    interpolation: [
      [/~?\}/, "storage", "@pop"],
      [/(?<![\w-])([\w-]+)(\()/, ["builtin-function", "string"], "@interpolationCall"],
      { include: "@names" },
    ],
    interpolationCall: [[/\)/, "string", "@pop"], { include: "@expression" }],
    heredoc: [
      ["^\\s*$1$", "keyword", "@pop"],
      [/[$%]\{/, "storage", "@interpolation"],
      [/[^$%]+|[$%]/, "string"],
    ],
  },
});
