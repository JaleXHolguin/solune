import { defineLanguage, type Rule } from "../define/index.ts";
import css from "./css.ts";
import javascript from "./javascript.ts";
import json from "./json.ts";

/** Etiqueta cuyo contenido es otro lenguaje; el cierre siempre gana, aunque algo quede abierto dentro. */
const embedded = (tag: string, lang: string): Rule[] => [
  [new RegExp(`(?<=</${tag}\\s*>)`.replace("/", "\\/")), "", "@pop"],
  [/\/>/, "tag-punctuation", "@pop"],
  [/>/, "tag-punctuation", {
    embed: lang,
    until: new RegExp(`(<\\/)(${tag})(\\s*)(>)`),
    untilToken: ["tag-punctuation", "tag", "", "tag-punctuation"],
  }],
  { include: "@attributes" },
];

export default defineLanguage({
  name: "html",
  aliases: ["htm", "xhtml"],
  ignoreCase: true,
  embeds: [css, javascript, json],
  states: {
    root: [
      [/<!--/, "plain-comment", "@comment"],
      [/(<!)(doctype)/, ["tag-punctuation", "tag"], "@tag"],
      [/(<)(script)(?=[^>]*\btype\s*=\s*["']?(?:application\/(?:ld\+)?json|importmap))/, ["tag-punctuation", "tag"], "@jsonTag"],
      [/(<)(script)(?![\w-])/, ["tag-punctuation", "tag"], "@scriptTag"],
      [/(<)(style)(?![\w-])/, ["tag-punctuation", "tag"], "@styleTag"],
      [/(<\/?)([a-z][\w:.-]*)/, ["tag-punctuation", "tag"], "@tag"],
      [/&(?:#\d+|#x[\da-f]+|[a-z]\w*);/, "entity"],
      [/[^<&]+|[<&]/, "html-text"],
    ],
    comment: [[/-->/, "plain-comment", "@pop"], [/[^-]+|-/, "plain-comment"]],

    tag: [
      [/\/?>/, "tag-punctuation", "@pop"],
      { include: "@attributes" },
      // Etiqueta sin cerrar: otra empieza aquí
      [/(?=<)/, "", "@pop"],
    ],
    scriptTag: embedded("script", "javascript"),
    styleTag: embedded("style", "css"),
    jsonTag: embedded("script", "json"),

    attributes: [
      [/[^\s"'<>/=]+/, "attribute"],
      [/(=)(\s*)([^\s"'<>=`]+)/, ["punctuation", "", "attribute-value"]],
      [/=/, "punctuation"],
      [/"/, "string-punctuation", "@dvalue"],
      [/'/, "string-punctuation", "@svalue"],
      [/\//, "tag-punctuation"],
    ],
    dvalue: [[/"/, "string-punctuation", "@pop"], { include: "@entities" }, [/[^"&]+|&/, "attribute-value"]],
    svalue: [[/'/, "string-punctuation", "@pop"], { include: "@entities" }, [/[^'&]+|&/, "attribute-value"]],
    entities: [[/&(?:#\d+|#x[\da-f]+|[a-z]\w*);/, "entity"]],
  },
});
