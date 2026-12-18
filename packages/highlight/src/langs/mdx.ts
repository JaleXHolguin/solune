import { defineLanguage, re } from "../define/index.ts";
import markdown from "./markdown.ts";
import tsx from "./tsx.ts";

const { root, body, inline, paragraph, ...states } = markdown.states;
const NAME = String.raw`[a-zA-Z_$][\w$:-]*`;

// Markdown para el texto y TSX para las etiquetas, las expresiones y los import
export default defineLanguage({
  name: "mdx",
  extends: tsx,
  states: {
    ...states,
    root,
    paragraph,
    body: [
      [/^(?=(?:import|export)\b(?=\s*[{*"']|\s+[\w$]))/, "", "@esm"],
      // El texto con sangría dentro de una etiqueta es un párrafo, no código
      [/^(?=\s+[^\s\-*+>#`~\d|])/, "", "@paragraph"],
      ...body,
    ],
    list: [{ include: "@paragraph" }],
    inline: [
      [/\{/, "interpolation", "@interpolated"],
      [re`(<\/?)([A-Z][\w$.]*|${NAME}\.[\w$.]+)`, ["tag-punctuation", "component"], "@inlineTag"],
      [re`(<\/?)(${NAME})(?!:\/\/)`, ["tag-punctuation", "tag"], "@inlineTag"],
      [/<\/?>/, "tag-punctuation"],
      ...inline,
    ],
    // El contenido de la etiqueta vuelve a ser Markdown
    inlineTag: [
      [/\/?>/, "tag-punctuation", "@pop"],
      { include: "@jsxTag" },
      [/(?=<)/, "", "@pop"],
    ],

    // import y export: hasta la primera línea en blanco
    esm: [
      [/^\s*$/, "", "@pop"],
      { include: "@comments" },
      { include: "@declarations" },
      { include: "@expression" },
    ],
    block: [
      [/\}/, "punctuation", "@pop"],
      { include: "@comments" },
      { include: "@declarations" },
      { include: "@expression" },
    ],
  },
});
