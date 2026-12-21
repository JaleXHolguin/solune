import { defineLanguage, type Rule } from "../define/index.ts";
import css from "./css.ts";
import html from "./html.ts";
import javascript from "./javascript.ts";
import json from "./json.ts";
import scss from "./scss.ts";
import typescript from "./typescript.ts";

/** Bloque del archivo cuyo contenido es otro lenguaje: <script lang="ts">. */
const block = (tag: string, lang: string): Rule[] => [
  [new RegExp(`(?<=<\\/${tag}\\s*>)`), "", "@pop"],
  [/\/>/, "tag-punctuation", "@pop"],
  [/>/, "tag-punctuation", {
    embed: lang,
    until: new RegExp(`(<\\/)(${tag})(\\s*)(>)`),
    untilToken: ["tag-punctuation", "tag", "", "tag-punctuation"],
  }],
  { include: "@attributes" },
];
const open = (tag: string, langs: string, state: `@${string}`): Rule =>
  [new RegExp(`(<)(${tag})(?=[^>]*\\slang\\s*=\\s*["']?(?:${langs})\\b)`), ["tag-punctuation", "tag"], state];

export default defineLanguage({
  name: "vue",
  extends: html,
  ignoreCase: false, // <Boton> es un componente y <button> una etiqueta de HTML
  embeds: [css, scss, javascript, typescript, json],
  states: {
    root: [
      open("script", "ts|tsx|typescript", "@tsBlock"),
      open("style", "scss|sass|less", "@scssBlock"),
      [/(<)(i18n)(?![\w-])/, ["tag-punctuation", "tag"], "@jsonBlock"],
      // Shiki lee las directivas como código en los componentes y como string en las etiquetas de HTML
      [/(<)([A-Z][\w.]*|[a-z]\w*(?:-\w+)+)/, ["tag-punctuation", "tag"], "@componentTag"],
      [/(<\/)([A-Z][\w.]*)/, ["tag-punctuation", "tag"], "@tag"],
      // {{ expresión }}: en texto, sin color de comillas ni de etiquetas
      [/\{\{/, "", "@mustache"],
      [/[^<&{]+|\{/, "html-text"],
      { include: "@super" },
    ],
    mustache: [[/\}\}/, "", "@pop"], [/(?=<\/)/, "", "@pop"], [/[^}<]+|[}<]/, ""]],
    tsBlock: block("script", "typescript"),
    scssBlock: block("style", "scss"),
    jsonBlock: block("i18n", "json"),
    componentTag: [
      [/(v-(?:if|else-if|for))(=)(")/, ["keyword", "accessor", "punctuation"], { embed: "typescript", until: /"/, untilToken: "punctuation" }],
      [/([:@#])([\w.:@[\]-]+)(=)(")/, ["punctuation", "attribute", "accessor", "punctuation"], { embed: "typescript", until: /"/, untilToken: "punctuation" }],
      [/(v-[\w-]+)(:)?([\w.-]+)?(=)(")/, ["attribute", "punctuation", "attribute", "accessor", "punctuation"], { embed: "typescript", until: /"/, untilToken: "punctuation" }],
      [/([:@#])([\w.-]+)/, ["punctuation", "attribute"]],
      { include: "@tag" },
    ],
    attributes: [
      [/v-else(?:-if)?(?![\w-])/, "keyword"],
      [/=/, "accessor"],
      { include: "@super" },
    ],
    dvalue: [[/"/, "string-punctuation", "@pop"], [/[^"]+/, "attribute-value"]],
    svalue: [[/'/, "string-punctuation", "@pop"], [/[^']+/, "attribute-value"]],
  },
});
