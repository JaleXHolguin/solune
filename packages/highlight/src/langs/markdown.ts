import { defineLanguage, re, type Rule, type TokenName } from "../define/index.ts";

/** Sin el signo con que termina la frase. */
const URL = String.raw`https?:\/\/[^\s<>()\]"]*[^\s<>()\]".,;:!?'*_~]`;

// Se detiene antes del marcado en línea, de una URL o de los delimitadores del estado que lo contiene.
const PLAIN_TEXT = /(?:[^h\\\x60<&*_!\[\]{}\r\n]|h(?!ttps?:\/\/))+/;
const TABLE_TEXT = /(?:[a-gi-zA-Z\d\xC0-\u{10FFFF} ,.:;]|h(?!ttps?:\/\/))+/u;

/** Texto de una línea: marcado en línea y, el resto, con su propio token. */
const text = (token: TokenName, plain = PLAIN_TEXT): Rule[] => [
  { include: "@inline" },
  [plain, token],
  [/$/, "", "@pop"],
  [/./, token],
];

export default defineLanguage({
  name: "markdown",
  aliases: ["md"],
  states: {
    // El frontmatter solo puede estar en la primera línea
    root: [
      [/^---\s*$/, "", { embed: "yaml", until: /^---\s*$/ }],
      [/(?=.)|$/, "", "@body"],
    ],

    body: [
      // El lenguaje y el cierre salen de la propia apertura
      [/^([\s>]*)(`{3,}|~{3,})(\s*)([\w+#-]*)(.*)$/, ["", "punctuation", "", "prose", "prose"], {
        embed: "$4", until: "^[\\s>]*$2[`~]*\\s*$", untilToken: "punctuation",
      }],
      [/^(\s{0,3}#)(?=\s)/, "heading", "@heading1"],
      [/^(\s{0,3}##)(?=\s)/, "heading-2", "@heading2"],
      [/^(\s{0,3}#{3,6})(?=\s)/, "heading-3", "@heading3"],
      [/^\s{0,3}(?:(?:- *){3,}|(?:\* *){3,}|(?:_ *){3,})$/, "prose"],
      [/^(?:=+|-+)\s*$/, "heading"],
      [/^(\s*)(>)/, ["", "quote"], "@quote"],
      [/^(\s*)([-*+]|\d+[.)])(?=\s)/, ["", "list-marker"], "@list"],
      [/^(\s*)(\[)([^\]]+)(\]:)(\s*)(\S+)/, ["", "punctuation", "link-text", "punctuation", "", "link"]],
      [/^(?=\s{2,}\S)/, "", "@list"],
      [/^(?=\s*\|)/, "", "@table"],
      [/(?=.)/, "", "@paragraph"],
    ],

    heading1: text("heading"),
    heading2: text("heading-2"),
    heading3: text("heading-3"),
    quote: [
      [/(?<=^[\s>]*>)(\s*)([-*+]|\d+[.)])(?=\s)/, ["", "list-marker"]],
      ...text("quote"),
    ],
    list: text("list-text"),
    paragraph: text("prose"),
    // En una tabla, la barra sin escapar corta la celda aunque esté entre comillas invertidas.
    table: [[/`+(?=(?:[^`|\\]|\\.)*\|)/, "prose"], [/\||(?<=[|\s])[-:]{3,}(?=[|\s])/, "punctuation"], ...text("prose", TABLE_TEXT)],

    inline: [
      [/\\[\\`*_{}[\]()#+\-.!|<>~]/, "escape"],
      [/(?<!`)(`+)(?!`)(.+?)(?<!`)(\1)(?!`)/, ["code", "code", "code"]],
      [/<!--/, "comment", "@htmlComment"],
      [/(<\/?)([a-zA-Z][\w-]*)(?=[\s/>]|$)/, ["tag-punctuation", "tag"], "@htmlTag"],
      [/&(?:#\d+|#x[\da-f]+|[a-zA-Z]\w*);/, "entity"],
      [re`(<)(${URL})(>)`, ["punctuation", "link", "punctuation"]],
      [/(\*\*|__)(?=\S)(?=.*\1)/, "markup-punctuation", "@bold.$1"],
      [/(\*)(?=[^\s*])(?=.*[^\s*]\*)/, "markup-punctuation", "@italic.$1"],
      [/(?<![a-zA-Z\d\xC0-\u{10FFFF}])(_)(?=[^\s_])(?=.*[^\s_]_(?![a-zA-Z\d\xC0-\u{10FFFF}]))/u, "markup-punctuation", "@italic.$1"],
      [/!?\[(?=(?:[^[\]]|\[[^[\]]*\])*\](?:\(|\[))/, "", "@linkText"],
      [re`${URL}`, "link"],
    ],
    bold: [
      ["$1", "markup-punctuation", "@pop"],
      ...text("bold"),
    ],
    italic: [
      ["$1", "markup-punctuation", "@pop"],
      ...text("italic"),
    ],
    linkText: [
      [/(\])(\()([^\s()]*(?:\([^\s()]*\)[^\s()]*)*)(\s+)(".*?"|'.*?')(\))/, ["", "punctuation", "link", "", "string", "punctuation"], "@pop"],
      [/(\])(\()(<?[^\s()]*(?:\([^\s()]*\)[^\s()]*)*>?)(\))/, ["", "punctuation", "link", "punctuation"], "@pop"],
      [/(\]\[)([^\]]*)(\])/, ["punctuation", "link-text", "punctuation"], "@pop"],
      [/\[[^[\]]*\](?![([])/, "link-text"],
      [/\]/, "", "@pop"],
      [re`${URL}`, "link-text"],
      ...text("link-text"),
    ],

    htmlTag: [
      [/\/?>/, "tag-punctuation", "@pop"],
      [/(=)(\s*)("[^"]*"?|'[^']*'?|[^\s"'<>=`]+)/, ["punctuation", "", "attribute-value"]],
      [/[^\s"'<>/=]+/, "attribute"],
      // Etiqueta sin cerrar: otra empieza aquí, o termina el párrafo
      [/(?=<)|^\s*$/, "", "@pop"],
    ],
    htmlComment: [[/-->/, "comment", "@pop"], [/[^-]+|-/, "comment"]],
  },
});
