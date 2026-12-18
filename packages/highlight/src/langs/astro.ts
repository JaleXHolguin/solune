import { defineLanguage, re } from "../define/index.ts";
import css from "./css.ts";
import { BEFORE_VALUE } from "./jsx-states.ts";
import scss from "./scss.ts";
import { embeddedTag } from "./shared.ts";
import tsx from "./tsx.ts";
import typescript from "./typescript.ts";

/** Estas etiquetas no se cierran, así que dentro de una expresión no esperan contenido. */
const VOID = "(?:area|base|br|col|embed|hr|img|input|link|meta|source|track|wbr)(?![\\w:.-])";

// Extiende TSX porque las llaves del marcado llevan expresiones con etiquetas dentro
export default defineLanguage({
  name: "astro",
  extends: tsx,
  embeds: [css, scss, typescript],
  states: {
    // El código del componente va entre "---"; antes solo puede haber espacios o comentarios
    root: [
      [/^\s+$/, ""],
      [/^---[ \t]*$/, "comment", { embed: "typescript", until: /^[ \t]*---[ \t]*$/ }],
      { include: "@htmlComments" },
      [/(?=\S)/, "", "@markup"],
    ],
    markup: [
      { include: "@htmlComments" },
      [/(<!)(doctype)/, ["tag-punctuation", "tag"], "@markupTag"],
      [/(<!)(DOCTYPE)/, ["tag-punctuation", "tag"], "@markupTag"],
      [/(<)(script)(?![\w:.-])/, ["tag-punctuation", "tag"], "@scriptTag"],
      [/(<)(style)(?![\w:.-])/, ["tag-punctuation", "tag"], "@styleTag"],
      [/(<\/?)([A-Z\xC0-\xDE][\w.]*|[a-z]\w*\.[\w.]+)/, ["tag-punctuation", "component"], "@markupTag"],
      [/(<\/?)([a-zA-Z][\w:-]*)/, ["tag-punctuation", "tag"], "@markupTag"],
      [/<\/?>/, "tag-punctuation"],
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
    jsxStart: [
      [re`(<)(?<=${BEFORE_VALUE}<)(${VOID})`, ["tag-punctuation", "tag"], "@markupTag"],
      { include: "@super" },
    ],
    jsxChildren: [
      { include: "@htmlComments" },
      [re`(<)(${VOID})`, ["tag-punctuation", "tag"], "@markupTag"],
      { include: "@super" },
    ],
    htmlComments: [[/<!--/, "comment", "@htmlComment"]],
    htmlComment: [[/-->/, "comment", "@pop"], [/[^-]+|-/, "comment"]],
    scriptTag: embeddedTag("script", "typescript"),
    styleTag: [
      // Leer lang como un atributo permite que la apertura ocupe varias líneas.
      [/(lang)([ \t]*)(=)([ \t]*)(?="(?:scss|sass|less)"|'(?:scss|sass|less)'|(?:scss|sass|less)(?=[\s/>]|$))/,
        ["attribute", "", "punctuation", ""], ["@pop", "@scssTag"]],
      ...embeddedTag("style", "css"),
    ],
    scssTag: embeddedTag("style", "scss"),

    markupTag: [
      [/\/?>/, "tag-punctuation", "@pop"],
      { include: "@attributes" },
      // Etiqueta sin cerrar: otra empieza aquí
      [/(?=<)/, "", "@pop"],
    ],
    attributes: [
      { include: "@comments" },
      // Forma corta: {valor}, {...resto}
      [/\{/, "interpolation", "@interpolated"],
      [/(=)(\s*)([^\s"'<>=`{]+)/, ["punctuation", "", "string"]],
      [/=/, "punctuation"],
      [/[^\s"'<>/={}`]+/, "attribute"],
      [/"/, "string-punctuation", "@dvalue"],
      [/'/, "string-punctuation", "@svalue"],
      [/`/, "string-punctuation", "@template"],
      [/\//, "tag-punctuation"],
    ],
    dvalue: [[/"/, "string-punctuation", "@pop"], [/[^"]+/, "string"]],
    svalue: [[/'/, "string-punctuation", "@pop"], [/[^']+/, "string"]],
  },
});
