import { defineLanguage, type Rule } from "../define/index.ts";
import { CSS_IDENTIFIER as IDENTIFIER } from "./shared.ts";

const string = (quote: string): Rule[] => [
  [/\\./, "escape"],
  [new RegExp(quote), "string-punctuation", "@pop"],
  [new RegExp(`[^${quote}\\\\]+`), "quoted-string"],
  [/$/, "string", "@pop"],
];

export default defineLanguage({
  name: "css",
  aliases: ["postcss", "pcss", "tailwindcss"],
  words: {
    valueWords: ["none", "inherit", "initial", "unset", "revert", "auto", "normal", "bold", "bolder", "lighter", "italic",
      "oblique", "small-caps", "serif", "sans-serif", "monospace", "cursive", "fantasy", "system-ui", "ui-monospace",
      "infinite", "linear", "ease", "ease-in", "ease-out", "ease-in-out", "step-start", "step-end", "alternate",
      "reverse", "alternate-reverse", "forwards", "backwards", "both", "running", "paused", "span", "size",
      "inline-size", "Arial", "Helvetica", "Verdana", "Georgia", "Courier", "Times", "Tahoma", "Impact"],
  },
  states: {
    root: [
      { include: "@comments" },
      { include: "@atRules" },
      [/\{/, "css-bracket", "@block"],
      [/\}/, "css-bracket"],
      // "color: red;" sin selector: termina en ; y no abre llaves
      [/(?<![\w-])(--[\w-]+)(\s*)(:)(?=[^{}\n]{0,300};)/, ["css-variable", "", "css-punctuation"], "@value"],
      [/(?<![\w-])([a-z-]+)(\s*)(:)(?=[^{}\n]{0,300};)/, ["css-property", "", "css-punctuation"], "@value"],
      { include: "@selectors" },
    ],

    block: [
      { include: "@comments" },
      [/\}/, "css-bracket", "@pop"],
      { include: "@atRules" },
      // Con un pseudoelemento o una pseudoclase funcional, el selector puede continuar en otra línea.
      [/[a-zA-Z][\w-]*(?=:(?::|(?:dir|has|host(?:-context)?|is|lang|not|nth-(?:last-)?(?:child|of-type)|state|where)\())/, "css-tag", "@nestedSelector"],
      // (?<![\w-]): sin él, una fila enorme de guiones se vuelve a recorrer en cada posición
      [/(?<![\w-])(--[\w-]*\*?)(\s*)(:)/, ["css-variable", "", "css-punctuation"], "@value"],
      // Aquí los nombres los pone el autor: solo las palabras de CSS llevan color
      [/((?:-webkit-)?animation(?:-name)?|font(?:-family)?|grid-(?:area|row|column|template-areas)|container(?:-name)?|view-transition-name)(\s*)(:)(?![^;{}]{0,300}\{)/,
        ["css-property", "", "css-punctuation"], "@namedValue"],
      // "a:hover {" es un selector anidado; "color: red" es una propiedad
      [/(?<![\w-])([\w-]+)(\s*)(:)(?![^;{}]{0,300}\{)/, ["css-property", "", "css-punctuation"], "@value"],
      [/\{/, "css-bracket", "@block"],
      [/;/, "punctuation"],
      [/(?=\S)/, "", "@nestedSelector"],
    ],
    nestedSelector: [
      [/(?=[;{}])/, "", "@pop"],
      { include: "@comments" },
      { include: "@selectors" },
    ],

    selectors: [
      { include: "@strings" },
      [new RegExp(`::${IDENTIFIER}`, "u"), "css-pseudo"],
      [new RegExp(`(:)(${IDENTIFIER})`, "u"), ["css-selector-punctuation", "css-pseudo"]],
      [new RegExp(String.raw`(\.)(${IDENTIFIER})`, "u"), ["css-selector-punctuation", "css-class"]],
      [new RegExp(`(#)(${IDENTIFIER})`, "u"), ["css-selector-punctuation", "css-id"]],
      [/\[/, "punctuation", "@attribute"],
      [/(?:from|to)(?=\s*[,{])|\d+(?:\.\d+)?%/, ""],
      [/[+-]?\d*n(?:\s*[+-]\s*\d+)?(?![\w-])|\d+/, "number"],
      [new RegExp(String.raw`${IDENTIFIER}|\*`, "u"), "css-tag"],
      // Selector anidado: & > .hijo
      [/&/, "css-tag"],
      [/[>+~]/, "operator"],
      [/[(),;]/, "punctuation"],
    ],
    attribute: [
      [/\]|$/, "punctuation", "@pop"],
      { include: "@strings" },
      [/[~|^$*]?=/, "operator"],
      [/[\w-]+/, "attribute"],
    ],

    atRules: [
      [/@(?:import|charset|namespace)\b/, "keyword", "@atValue"],
      [/@(?:-\w+-)?keyframes\b/, "keyword", "@atName"],
      [/@(?:layer|container|counter-style|property)\b/, "keyword", "@atName"],
      [/@(?:media|supports|custom-media)\b/, "keyword", "@atQuery"],
      { include: "@tailwind" },
      [/@[\w-]+/, "keyword", "@atValue"],
    ],
    atName: [
      [/(?=\()/, "", ["@pop", "@atQuery"]],
      [/(?=[;{}])/, "", "@pop"],
      [/--[\w-]+|[\w-]+/, "parameter"],
      [/[,.]/, "punctuation"],
    ],
    atQuery: [
      { include: "@comments" },
      [/(?=[;{}])/, "", "@pop"],
      [/(?:and|or|not|only)\b/, "operator"],
      // @supports selector(:has(a))
      [/(selector)(\()/, ["css-function", "punctuation"], "@selectorArg"],
      [/([a-zA-Z][\w-]*)(?=\s*[:)<>=])/, "css-property"],
      [/:/, "css-punctuation"],
      { include: "@values" },
    ],
    selectorArg: [
      [/\)/, "punctuation", "@pop"],
      [/\(/, "punctuation", "@selectorArg"],
      [/(?=[;{}])/, "", "@pop"],
      { include: "@selectors" },
    ],
    // Directivas de Tailwind. Las demás (@theme, @plugin, @config...) se leen como cualquier regla con @
    tailwind: [
      [/@apply\b/, "keyword", "@apply"],
      [/(@utility)(\s+)([\w-]+\*?)/, ["keyword", "", "css-class"]],
      [/(@custom-variant)(\s+)([\w-]+)/, ["keyword", "", "css-pseudo"], "@variantSelector"],
      [/@(?:variants?|screen)\b/, "keyword", "@variantNames"],
      [/(@source)(\s+)(not)\b/, ["keyword", "", "operator"], "@atValue"],
    ],
    variantNames: [[/(?=[;{}])/, "", "@pop"], [/[^\s,;{}]+/, "css-pseudo"], [/,/, "punctuation"]],
    // @custom-variant dark (&:where(.dark, .dark *));
    variantSelector: [
      [/(?=[;{}])/, "", "@pop"],
      [/@(?:media|supports|container)\b/, "keyword", "@atQuery"],
      { include: "@selectors" },
    ],
    // @apply hover:bg-blue-500/50 data-[state=open]:p-[2px] !important;
    apply: [
      [/(?=[;{}])/, "", "@pop"],
      // Falta el ";": la línea siguiente ya es una propiedad u otra directiva
      [/^(?=\s*(?:[\w-]+\s*:\s|@[a-z-]+\s))/, "", "@pop"],
      { include: "@comments" },
      [/!important\b/, "other-keyword"],
      [/!/, "operator"],
      [/(?<![\w-])((?:[\w@*/-]|\[[^\]\s]{1,100}\]){1,80})(:)/, ["css-pseudo", "css-punctuation"]],
      [/\[/, "punctuation", "@arbitrary"],
      [/(?<=\()--[\w-]+/, "css-argument"],
      [/[()]/, "punctuation"],
      [/(?:[\w.%@*-]|\/(?![/*]))+/, "css-class"],
    ],
    arbitrary: [
      [/\]/, "punctuation", "@pop"],
      [/(?=[\s;{}])|$/, "", "@pop"],
      [/[\w-]+(?=:)/, "css-property"],
      [/:/, "css-punctuation"],
      { include: "@values" },
    ],
    atValue: [
      [/(?=[;{}])/, "", "@pop"],
      { include: "@values" },
    ],

    value: [
      { include: "@valueEnd" },
      { include: "@values" },
    ],
    valueEnd: [
      [/;/, "terminator", "@pop"],
      [/(?=\})/, "", "@pop"],
      // Falta el ";": la línea siguiente ya es otra propiedad
      [/^(?=\s*[\w-]+\s*:\s)/, "", "@pop"],
    ],
    namedValue: [
      [/-?[a-zA-Z_][\w-]*(?![\w(-])/, { cases: { "@valueWords": "css-value", "@default": "" } }],
      { include: "@value" },
    ],
    values: [
      { include: "@comments" },
      { include: "@strings" },
      [/(url)(\()(?=\s*["'])/, ["css-function", "punctuation"]],
      [/(url)(\()([^)]*)(\))?/, ["css-function", "punctuation", "css-url", "punctuation"]],
      [/#[\da-fA-F]{3,8}\b/, "css-color"],
      [/!\s*important\b/, "other-keyword"],
      [/([+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)(%|[a-zA-Z]+)?/, ["number", "css-unit"]],
      // theme(colors.blue.500)   --spacing(4)   --value(--tab-size-*)
      [/(theme)(\()([\w.[\]-]+)/, ["css-function", "punctuation", "css-argument"]],
      [/--[\w-]+(?=\()/, "css-function"],
      [/--[\w-]*-\*|--[\w-]+/, "css-argument"],
      [/-?[a-zA-Z][\w-]*(?=\()/, "css-function"],
      [/-?[a-zA-Z_][\w-]*/, "css-value"],
      [/[(),]/, "punctuation"],
      [/[+*/<>=-]/, "operator"],
    ],

    strings: [
      [/"/, "string-punctuation", "@dstring"],
      [/'/, "string-punctuation", "@sstring"],
    ],
    dstring: string('"'),
    sstring: string("'"),
    comments: [[/\/\*/, "plain-comment", "@comment"]],
    comment: [[/\*\//, "plain-comment", "@pop"], [/[^*]+|\*/, "plain-comment"]],
  },
});
