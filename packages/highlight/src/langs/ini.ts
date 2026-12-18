import { defineLanguage } from "../define/index.ts";
import { quoted } from "./shared.ts";

export default defineLanguage({
  name: "ini",
  aliases: ["env", "dotenv", "properties", "editorconfig", "conf"],
  states: {
    root: [
      [/^(\s*)([;#].*)/, ["", "comment"]],
      [/^\s*\[[^\]]*\]?/, "config-section"],
      [/([\w.-]+)(\s*)(=)/, ["storage", "", "accessor"]],
      [/(?<=\s)[;#].*/, "comment"],
      [/"/, "string-punctuation", "@dstring"],
      [/'/, "string-punctuation", "@sstring"],
      [/[^\s"'=;#]+|\s+|[=;#]/, "config-value"],
    ],
    dstring: quoted('"'),
    sstring: quoted("'"),
  },
});
