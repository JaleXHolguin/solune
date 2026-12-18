import { defineLanguage } from "../define/index.ts";

export default defineLanguage({
  name: "xml",
  aliases: ["svg", "rss", "xsd", "xsl", "plist"],
  states: {
    root: [
      [/<!--/, "comment", "@comment"],
      [/<!\[CDATA\[/, "string", "@cdata"],
      [/(<!)(\w+)/, ["tag-punctuation", "storage"], "@doctype"],
      [/(<\?|<\/?)([a-zA-Z_\xC0-\u{10FFFF}][\w\xC0-\u{10FFFF}:.-]*)/u, ["tag-punctuation", "tag"], "@tag"],
      { include: "@entities" },
      [/[^<&]+|[<&]/, ""],
    ],
    tag: [
      [/[?/]?>/, "tag-punctuation", "@pop"],
      [/[a-zA-Z_\xC0-\u{10FFFF}][\w\xC0-\u{10FFFF}:.-]*/u, "attribute"],
      [/"/, "string-punctuation", "@dvalue"],
      [/'/, "string-punctuation", "@svalue"],
      // Etiqueta sin cerrar: otra empieza aquí
      [/(?=<)/, "", "@pop"],
    ],
    doctype: [
      [/>/, "tag-punctuation", "@pop"],
      [/\[/, "", "@subset"],
      [/"[^"]*"|'[^']*'/, "string"],
      [/[^>["']+/, ""],
    ],
    subset: [[/\]/, "", "@pop"], { include: "@root" }],

    entities: [[/&(?:#\d+|#x[\da-fA-F]+|[\w.-]+);/, "entity"]],
    dvalue: [[/"/, "string-punctuation", "@pop"], { include: "@entities" }, [/[^"&]+|&/, "string"]],
    svalue: [[/'/, "string-punctuation", "@pop"], { include: "@entities" }, [/[^'&]+|&/, "string"]],
    comment: [[/-->/, "comment", "@pop"], [/[^-]+|-/, "comment"]],
    cdata: [[/\]\]>/, "string", "@pop"], [/[^\]]+|\]/, "string"]],
  },
});
