import { defineLanguage } from "../define/index.ts";
import { comment, slashComments } from "./shared.ts";

export default defineLanguage({
  name: "proto",
  aliases: ["protobuf"],
  words: {
    keywords: ["syntax", "edition", "package", "import", "option", "message", "enum", "service", "rpc", "returns", "stream",
      "oneof", "extend", "reserved", "to", "max", "weak", "public", "group"],
    types: ["double", "float", "int32", "int64", "uint32", "uint64", "sint32", "sint64", "fixed32", "fixed64",
      "sfixed32", "sfixed64", "bool", "string", "bytes", "map", "repeated", "optional", "required"],
    constants: ["true", "false", "inf", "nan"],
  },
  states: {
    root: [
      { include: "@common" },
      [/(package)(\s+)([\w.]+)/, ["other-keyword", "", "string"]],
      // Shiki no colorea edition ni extensions
      [/(edition)(\s*)(=)(\s*)("[^"\n]*")/, ["", "", "operator", "", ""]],
      [/extensions\b[^;\n]*/, ""],
      [/(import)(\s+option\s+"[^"\n]*")/, ["other-keyword", ""]],
      [/(syntax)(\s*)(=)/, ["other-keyword", "", "operator"]],
      [/(oneof)(\s+)(\w+)/, ["other-keyword", "", "plain-variable"]],
      [/(map)(\s*)(<)/, ["other-keyword", "", ""], "@mapTypes"],
      [/(message|service|extend|enum)(\s+)([\w.]+)/, ["other-keyword", "", "scala-class"]],
      [/(rpc)(\s+)(\w+)/, ["other-keyword", "", "function"], "@rpc"],
      [/option\b/, "other-keyword", "@optionName"],
      // Tipo nombre = 1;
      [/([\w.]+)(\s+)(\w+)(\s*)(=)/, ["storage", "", "plain-variable", "", "operator"]],
      [/(\w+)(\s*)(=)/, ["plain-variable", "", "operator"]],
      [/\[/, "", "@fieldOptions"],
      [/[\w.]+/, { cases: { "@keywords": "modifier", "@types": "storage", "@constants": "constant", "@default": "" } }],
    ],
    common: [
      ...slashComments,
      [/"/, "quoted-string", "@dstring"],
      [/'/, "quoted-string", "@sstring"],
      [/-?(?:0[xX][\da-fA-F]+|\d+(?:\.\d*)?(?:[eE][+-]?\d+)?)\b/, "number"],
      [/;/, "punctuation"],
      [/=/, "operator"],
    ],
    mapTypes: [[/>/, "", "@pop"], [/[\w.]+/, "storage"], [/,/, ""]],
    // rpc Get(GetRequest) returns (stream Foo)
    rpc: [
      [/(?=[{;])/, "", "@pop"],
      [/(returns|stream)\b/, "other-keyword"],
      [/[\w.]+/, "scala-class"],
      [/[()]/, ""],
    ],
    // option (google.api.http) = { get: "/v1/..." };
    optionName: [
      [/=/, "operator", ["@pop", "@optionValue"]],
      [/\.?(?:\([\w.]+\)|\w+)/, "support-name"],
      [/(?=;)|$/, "", "@pop"],
    ],
    // Una opción termina en ;; solo sigue en otra línea dentro de { }
    optionValue: [
      [/(?=;)|$/, "", "@pop"],
      [/\{/, "", "@aggregate"],
      { include: "@values" },
    ],
    aggregate: [
      [/\}/, "", "@pop"],
      [/\{/, "", "@aggregate"],
      [/(\w+)(\s*)(:)/, ["other-keyword", "", "accessor"]],
      [/\w+(?=\s*\{)/, "other-keyword"],
      { include: "@values" },
    ],
    // string name = 1 [deprecated = true, (x.y) = REQUIRED];
    fieldOptions: [
      [/\]/, "", "@pop"],
      // Sin ] de cierre: la siguiente declaración cierra las opciones
      [/^(?=\s{0,40}(?:\}|(?:message|enum|oneof|reserved)\b|(?:(?:repeated|optional|required)\s+)?[\w.]+\s+\w+\s{0,20}=\s{0,20}\d))/, "", "@pop"],
      // Cada tramo va separado por un punto: sin cuantificadores anidados sobre lo mismo
      [/((?:\([\w.]+\)|\w+)(?:\.?\([\w.]+\)|\.\w+)*)(\s*)(=)/, ["support-name", "", ""]],
      [/\{/, "", "@aggregate"],
      { include: "@values" },
    ],
    values: [
      { include: "@common" },
      [/[\w.]+/, { cases: { "@constants": "language-constant", "@default": "language-constant" } }],
    ],
    comment,
    // Shiki no distingue los escapes
    dstring: [[/\\./, "quoted-string"], [/"/, "quoted-string", "@pop"], [/[^"\\]+/, "quoted-string"], [/$/, "", "@pop"]],
    sstring: [[/\\./, "quoted-string"], [/'/, "quoted-string", "@pop"], [/[^'\\]+/, "quoted-string"], [/$/, "", "@pop"]],
  },
});
