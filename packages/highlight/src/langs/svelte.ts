import { defineLanguage, re } from "../define/index.ts";
import css from "./css.ts";
import scss from "./scss.ts";
import { embeddedTag } from "./shared.ts";
import typescript from "./typescript.ts";

// Extiende TypeScript porque las llaves del marcado llevan expresiones con su misma sintaxis
export default defineLanguage({
  name: "svelte",
  extends: typescript,
  embeds: [css, scss, typescript],
  states: {
    root: [
      [/<!--/, "comment", "@htmlComment"],
      [/(<)(script)(?![\w-])/, ["tag-punctuation", "plain-tag"], "@scriptTag"],
      [/(<)(style)(?=[^>]*\slang\s*=\s*["']?(?:scss|sass|less)\b)/, ["tag-punctuation", "plain-tag"], "@scssTag"],
      [/(<)(style)(?![\w-])/, ["tag-punctuation", "plain-tag"], "@styleTag"],
      [/(<\/?)(svelte)(:)([\w-]+)/, ["tag-punctuation", "keyword", "", "plain-tag"], "@markupTag"],
      [/(<\/?)([A-Z\xC0-\xDE]\w*|[a-z]\w*(?=\.))(\.)?([\w.]+)?/u, ["tag-punctuation", "jsx-component", "", "jsx-component"], "@markupTag"],
      [/(<\/?)([a-zA-Z][\w:-]*)/, ["tag-punctuation", "plain-tag"], "@markupTag"],
      // {#if x} {:else} {/if} {@render x()}
      [/(\{)(\s*[#:/])(else if|\w+)/, ["punctuation", "", "flow-keyword"], "@blockTag"],
      [/(\{)(\s*@)(\w+)/, ["punctuation", "", "other-keyword"], "@blockTag"],
      [/\{/, "interpolation", "@interpolated"],
      [/&(?:#\d+|#x[\da-f]+|[a-z]\w*);/, "entity"],
      [/[^<{&]+|[<&]/, ""],
    ],
    // Dentro de una función, "{" abre código y no marcado
    block: [
      [/\}/, "punctuation", "@pop"],
      { include: "@comments" },
      { include: "@declarations" },
      { include: "@expression" },
    ],
    htmlComment: [[/-->/, "comment", "@pop"], [/[^-]+|-/, "comment"]],
    scriptTag: embeddedTag("script", "typescript"),
    styleTag: embeddedTag("style", "css"),
    scssTag: embeddedTag("style", "scss"),

    blockTag: [
      [/\}/, "punctuation", "@pop"],
      [/(?:as|then|catch)\b/, "keyword"],
      [re`(?<=snippet\s+)[a-zA-Z_\xC0-\u{10FFFF}$][\w\xC0-\u{10FFFF}$]*`, "function"],
      [/(?=<\/)/, "", "@pop"],
      { include: "@expression" },
    ],
    markupTag: [
      [/\/?>/, "tag-punctuation", "@pop"],
      { include: "@attributes" },
      // Etiqueta sin cerrar: otra empieza aquí
      [/(?=<)/, "", "@pop"],
    ],
    attributes: [
      { include: "@comments" },
      // on:click  bind:value  class:activo
      [/(use|transition|in|out|animate)(:)([\w.-]+)/, ["keyword", "", "parameter"]],
      [/(class)(:)([\w-]+)/, ["attribute", "", "attribute"]],
      [/(on|bind|let)(:)([\w.-]+)/, ["keyword", "", "type"]],
      [/(style)(:)([\w-]+)/, ["attribute", "", "parameter"]],
      // Forma corta: {valor}, {...resto}
      [/\{(?<!=\s*\{)/, "attribute", "@shorthand"],
      [/\{/, "interpolation", "@interpolated"],
      [/(=)(\s*)([^\s"'<>=`{]+)/, ["accessor", "", "string"]],
      [/=/, "accessor"],
      [/[^\s"'<>/={}|]+/, "attribute"],
      [/(\|)(\w+)/, ["", "storage"]],
      [/"/, "string-punctuation", "@dvalue"],
      [/'/, "string-punctuation", "@svalue"],
      [/\//, "tag-punctuation"],
    ],
    shorthand: [[/\}/, "attribute", "@pop"], { include: "@interpolated" }],
    dvalue: [[/"/, "string-punctuation", "@pop"], [/\{/, "interpolation", "@interpolated"], [/[^"{]+/, "string"]],
    svalue: [[/'/, "string-punctuation", "@pop"], [/\{/, "interpolation", "@interpolated"], [/[^'{]+/, "string"]],
  },
});
