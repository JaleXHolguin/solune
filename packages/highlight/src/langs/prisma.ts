import { defineLanguage } from "../define/index.ts";
import { quoted } from "./shared.ts";

export default defineLanguage({
  name: "prisma",
  words: {
    primitives: ["String", "Boolean", "Int", "BigInt", "Float", "Decimal", "DateTime", "Json", "Bytes"],
  },
  states: {
    root: [
      { include: "@comments" },
      [/(datasource|generator)(\s+)(\w+)/, ["storage", "", "plain-type"], "@config"],
      [/(enum)(\s+)(\w+)/, ["storage", "", "plain-type"], "@enum"],
      [/(model|view|type)(\s+)(\w+)/, ["storage", "", "plain-type"], "@model"],
      [/(namespace)(\s+)(\w+)/, ["storage", "", "plain-type"], "@namespace"],
      [/types\b/, "storage", "@types"],
      // Campos y atributos sin su model, como en los trozos de una guía
      { include: "@attributes" },
      [/(\w+)([ \t]+)(?=[A-Z])/, ["plain-variable", ""], "@fieldType"],
    ],
    namespace: [
      [/\}/, "prisma-punctuation", "@pop"],
      [/\{/, "prisma-punctuation"],
      { include: "@root" },
    ],
    // types { Slug = VarChar(64) }
    types: [
      [/\}/, "prisma-punctuation", "@pop"],
      [/\{/, "prisma-punctuation"],
      { include: "@comments" },
      [/(\w+)(\s*)(=)/, ["plain-type", "", "type-operator"]],
      [/\w+(?=\()/, "builtin"],
      [/\([^)\n]*\)?/, ""],
    ],
    comments: [[/\/\/.*/, "plain-comment"]],

    // datasource db { provider = "postgresql" }: Shiki no colorea la llave de cierre
    config: [
      [/\}/, "", "@pop"],
      [/\{/, "prisma-punctuation"],
      { include: "@comments" },
      [/(\w+)(\s*)(=)/, ["plain-variable", "", "type-operator"]],
      { include: "@values" },
    ],
    enum: [
      [/\}/, "prisma-punctuation", "@pop"],
      [/\{/, "prisma-punctuation"],
      { include: "@comments" },
      { include: "@attributes" },
      [/\w+/, "plain-variable"],
    ],
    // campo Tipo? @atributo(...)
    model: [
      [/\}/, "prisma-punctuation", "@pop"],
      [/\{/, "prisma-punctuation"],
      { include: "@comments" },
      { include: "@attributes" },
      [/(\w+)(\s+)/, ["plain-variable", ""], "@fieldType"],
    ],
    fieldType: [
      [/\w+(?:\.\w+)?/, { cases: { "@primitives": "builtin", "@default": "prisma-relation" } }],
      [/\?|\[\]/, "type-operator"],
      // DateTime(as: temporal), Unsupported("cidr"): Shiki deja sin color lo que va entre paréntesis
      [/\([^)\n]*\)?/, ""],
      [/(?=\S)|$/, "", "@pop"],
    ],
    attributes: [
      [/@@?\w+(?:\.\w+)?/, "function-name"],
      [/\(/, "prisma-punctuation", "@arguments"],
    ],
    arguments: [
      [/\)/, "prisma-punctuation", "@pop"],
      // Sin ) de cierre: el siguiente campo o la } del bloque cierran los argumentos
      [/^(?=\s{0,40}(?:\w+\s+[A-Za-z]|\}))/, "", "@pop"],
      [/(\w+)(\s*)(:)/, ["parameter", "", "punctuation"]],
      { include: "@values" },
    ],
    values: [
      [/"/, "string", "@dstring"],
      [/-?\d+(?:\.\d+)?/, "number"],
      [/(?:true|false)\b/, "constant"],
      [/(\w+)(\s*)(\()/, ["library-function", "", "prisma-punctuation"], "@arguments"],
      [/\w+/, "prisma-constant"],
    ],
    dstring: quoted('"'),
  },
});
