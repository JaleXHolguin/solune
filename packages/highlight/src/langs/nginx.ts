import { defineLanguage } from "../define/index.ts";

export default defineLanguage({
  name: "nginx",
  aliases: ["nginxconf"],
  words: {
    constants: ["on", "off", "true", "false", "kqueue", "rtsig", "epoll", "select", "poll", "eventport", "max", "all",
      "default_server", "default", "main", "crit", "error", "debug", "warn", "notice", "last"],
    others: ["permanent", "redirect", "break"],
  },
  states: {
    root: [
      [/#.*/, "plain-comment"],
      // location ~* \.(jpg|png)$ {
      [/(location)(\s+)([~^=*]{1,2})(\s+)([^\s{]+)/, ["declaration", "", "type-operator", "", "regex"]],
      [/(location|upstream)(\s+)([^\s{]+)/, ["declaration", "", "package"]],
      [/(map)(\s+)(\$)(\w+)(\s+)(\$)(\w+)/, ["declaration", "", "", "parameter", "", "", "plain-variable"]],
      [/(if)(\s*)(\()/, ["keyword", "", ""], "@condition"],
      [/(?:return|break|rewrite_log)\b/, "keyword", "@arguments"],
      [/(?:http|server|events|stream|mail|types|location|upstream|map|geo|split_clients|limit_except)(?=\s*\{)/, "declaration"],
      [/[a-zA-Z_][\w.-]*/, "declaration", "@arguments"],
      [/[{}]/, ""],
      [/;/, "punctuation"],
    ],
    // Valores de una directiva, hasta ; o {
    arguments: [
      [/;/, "punctuation", "@pop"],
      [/(?=[{}])/, "", "@pop"],
      [/#.*/, "plain-comment"],
      [/(\s)([~^]\S*)/, ["", "regex"]],
      { include: "@values" },
    ],
    condition: [
      [/\)/, "", "@pop"],
      [/[!~]\*?|!?-[fdex]\b|!?=/, "type-operator"],
      { include: "@values" },
    ],
    values: [
      [/(\$)(\{?)(\w+)(\}?)/, ["", "", "plain-variable", ""]],
      [/"/, "string", "@dstring"],
      [/'/, "string", "@sstring"],
      [/(?<![\w./:-])\d+[kKmMgGsdhwy]?(?![\w./:-])/, "number"],
      [/(\w+)(=)/, ["parameter", "type-operator"]],
      [/[\w-]+/, { cases: { "@constants": "language-constant", "@others": "keyword", "@default": "" } }],
    ],
    dstring: [[/\\./, "string"], [/"/, "string", "@pop"], [/(\$)(\{?)(\w+)(\}?)/, ["string", "string", "plain-variable", "string"]], [/[^"\\$]+|\$/, "string"]],
    sstring: [[/\\./, "string"], [/'/, "string", "@pop"], [/(\$)(\{?)(\w+)(\}?)/, ["string", "string", "plain-variable", "string"]], [/[^'\\$]+|\$/, "string"]],
  },
});
