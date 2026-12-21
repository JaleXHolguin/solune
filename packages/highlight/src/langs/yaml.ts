import { defineLanguage, re, type Rule } from "../define/index.ts";
import { quoted } from "./shared.ts";

/** Donde puede empezar una clave: al inicio de la línea, tras "- " o dentro de { }. */
const KEY_START = String.raw`(?<=^[\s?-]*|[{,[]\s*|^\s*[&!]\S+\s+)`;

/** Valores sin comillas; `end` marca dónde termina uno. */
const values = (end: string, plain: RegExp): Rule[] => [
  [re`(?:true|false|null|yes|no|on|off|True|False|Null|TRUE|FALSE|NULL|~)(?=${end})`, "constant"],
  [re`\d{4}-\d\d-\d\d(?:[Tt ][\d:.]+Z?)?(?=${end})`, ""],
  [re`[-+]?(?:0x[\da-fA-F]+|0o[0-7]+|\d+(?:\.\d*)*(?:[eE][+-]?\d+)?|\.\d+|\.inf|\.nan)(?=${end})`, "number"],
  [plain, "plain-string"],
];

export default defineLanguage({
  name: "yaml",
  aliases: ["yml"],
  states: {
    root: [
      [/^(?:---|\.\.\.)(?=\s|$)/, "package"],
      { include: "@common" },
      ...values(String.raw`\s*$|\s+#`, /[^\s#](?:[^\s]|\s+(?![\s#]))*/),
    ],

    common: [
      [/(?<=^|\s)#.*/, "plain-comment"],
      // Bloque de texto: dura mientras las líneas tengan más sangría que su clave
      [/([|>])([-+\d]*)(?<=^(\s*)-\s+[^\s|>].*)(?=\s*(?:#.*)?$)/, "keyword", "@dashBlock.$3"],
      [/([|>])([-+\d]*)(?<=^(\s*)(?!\s).*)(?=\s*(?:#.*)?$)/, "keyword", "@block.$3"],
      [/(?<=^[\s-]*)[-?](?=\s|$)/, "punctuation"],
      [re`${KEY_START}(on|off|yes|no|y|n|true|false|null)(\s*)(:)(?=\s|$)`, ["constant", "", "accessor"]],
      [re`${KEY_START}([^\s#&*!|>'"%@{}[\],:-](?:[^#:{}[\],]|:(?=\S)|(?<=\S)#){0,200}?)(\s*)(:)(?=\s|$)`, ["yaml-key", "", "accessor"]],
      [re`${KEY_START}("[^"]*"|'[^']*')(\s*)(:)(?=\s|$|["[{])`, ["plain-string", "", "accessor"]],
      [/<<(?=\s*:)/, "language-variable"],
      [/:(?=\s|$)/, "accessor"],
      [/(&)([^\s,[\]{}]+)/, ["keyword", "type"]],
      [/(\*)([^\s,[\]{}]+)/, ["keyword", "variable"]],
      [/!\S*/, "storage"],
      [/"/, "string-punctuation", "@dstring"],
      [/'/, "string-punctuation", "@sstring"],
      [/[{[]/, "punctuation", "@flow"],
    ],
    flow: [
      [/[}\]]/, "punctuation", "@pop"],
      [/,/, "punctuation"],
      { include: "@common" },
      ...values(String.raw`\s*(?:[,\]}]|$)`, /[^\s,[\]{}#][^,[\]{}#]*/),
    ],

    // El contenido va al menos dos columnas más adentro que el guion
    dashBlock: [["^(?!$1\\s{3})(?=.*\\S)", "", "@pop"], [/.+/, "plain-string"]],
    block: [["^(?!$1\\s)(?=.*\\S)", "", "@pop"], [/.+/, "plain-string"]],

    dstring: quoted('"', { multiline: true }),
    sstring: [[/''/, "escape"], [/'/, "string-punctuation", "@pop"], [/[^']+/, "plain-string"]],
  },
});
