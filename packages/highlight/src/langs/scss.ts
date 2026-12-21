import { defineLanguage, type Rule } from "../define/index.ts";
import css from "./css.ts";
import { CSS_IDENTIFIER } from "./shared.ts";

const INTERPOLATION: Rule = [/#\{/, "css-variable", "@interpolated"];
const string = (quote: string): Rule[] => [
  INTERPOLATION,
  [/\\./, "escape"],
  [new RegExp(quote), "string-punctuation", "@pop"],
  [new RegExp(`[^${quote}\\\\#]+|#`), "quoted-string"],
  [/$/, "string", "@pop"],
];

export default defineLanguage({
  name: "scss",
  aliases: ["sass"],
  extends: css,
  words: {
    // Propiedades que aparecen también como valor: transition: opacity 1s
    properties: ["property", "transform", "opacity", "box-shadow", "color", "background-color", "border-color", "width", "height", "max-width", "max-height",
      "min-width", "min-height", "visibility", "vertical-align", "align", "size", "aspect-ratio", "overflow-x", "overflow-y", "container-type", "inline-size", "transition", "outline-width", "display", "overflow", "flex-direction", "gap", "row-gap", "column-gap", "margin",
      "padding", "border", "border-width", "border-radius", "font-size", "font-weight", "font-family", "font-style", "line-height", "text-align", "float", "order",
      "top", "bottom", "left", "right", "z-index", "cursor", "object-fit", "box-sizing", "background", "translate", "rotate", "scale"],
  },
  states: {
    root: [{ include: "@sass" }, { include: "@super" }],
    block: [
      [/(\$[\w-]+)(\s*)(:)/, ["css-variable", "", "css-punctuation"], "@variableValue"],
      // La llave de una interpolación en el nombre no abre un bloque.
      [/(?<![\w-])(?=[\w-]{0,120}(?:#\{[^{}]{1,120}\}[\w-]{0,120}){1,4}[ \t]{0,20}:[ \t])/, "", "@interpolatedProperty"],
      { include: "@sass" },
      [/(?<![\w-])((?:-webkit-)?transition(?:-property)?|will-change)([ \t]*)(:)(?![^;{}]{0,300}\{)/,
        ["css-property", "", "css-punctuation"], "@propertyValue"],
      // El valor puede llevar #{...}: su llave no abre un bloque
      [/(?<![\w-])(--[\w-]+)(\s*)(:)(?=(?:[^;{}]|#\{[^{}]*\}){0,300}(?:;|\}|$))/, ["css-variable", "", "css-punctuation"], "@value"],
      [/(?<![\w-])([a-z-]+)(\s*)(:)(?=\s(?:[^;{}]|#\{[^{}]*\}){0,300}(?:;|\}|$))/, ["css-property", "", "css-punctuation"], "@value"],
      { include: "@super" },
    ],
    interpolatedProperty: [
      [/:/, "css-punctuation", ["@pop", "@value"]],
      INTERPOLATION,
      [/--[\w-]*/, "css-variable"],
      [/[\w-]+/, "css-property"],
      [/(?=\S)|$/, "", "@pop"],
    ],
    sass: [
      { include: "@comments" },
      [/(\$[\w-]+)(\s*)(:)/, ["scss-variable", "", "css-punctuation"], "@variableValue"],
      [/(@mixin)(\s+)([\w-]+)/, ["keyword", "", "function"], "@signature"],
      [/(@include)(\s+)(?:([\w-]+)(\.))?([\w-]+)/, ["import", "", "css-variable", "punctuation", "function"], "@mixin"],
      [/(@function)(\s+)([\w-]+)/, ["keyword", "", "css-function"], "@signature"],
      [/(@extend)(\s+)/, ["keyword", ""]],
      [/@else\s+if\b/, "keyword", "@control"],
      [/@(?:if|else|while|each|for|return|debug|warn|error)\b/, "keyword", "@control"],
      [/@(?:content)\b/, "keyword"],
      [/@(?:use|forward)\b/, "keyword", "@module"],
      // Shiki no reconoce @layer en Sass: va sin color
      [/@layer\b[^{};]*/, ""],
      INTERPOLATION,
    ],
    // Dentro de #{...} Shiki da el color de variable también a "modulo." y a los paréntesis
    interpolated: [
      [/\}/, "css-variable", "@pop"],
      [/(?=;)|$/, "", "@pop"],
      [/[\w-]+\.(?=[$a-zA-Z])|[()]/, "css-variable"],
      { include: "@script" },
    ],
    interpolatedValue: [[/\$[\w-]+/, "scss-variable"], { include: "@interpolated" }],
    script: [
      [/([\w-]+)(\.)(?=[$a-zA-Z])/, ["css-variable", "punctuation"]],
      [/\$[\w-]+/, "css-variable"],
      [/(?:and|or|not)(?![\w-])/, "operator"],
      [/(?:true|false|null)(?![\w-])/, "css-value"],
      [/[=!<>]=/, "operator"],
      { include: "@values" },
    ],
    control: [
      [/,/, ""],
      [/(?=[{};])/, "", "@pop"],
      INTERPOLATION,
      [/\((?=[^()]*$|[^()]*:)/, "punctuation", "@list"],
      [/(?:in|from|through|to)(?![\w-])/, "keyword"],
      { include: "@script" },
      [/:/, "css-punctuation"],
    ],
    module: [
      [/(?=[;{}])|$/, "", "@pop"],
      { include: "@strings" },
      [/(?:as|with|show|hide)(?![\w-])/, "keyword"],
      [/\$[\w-]+/, "scss-variable"],
      [/[\w-]+\*?|\*/, "css-variable"],
      [/:/, "css-punctuation"],
      { include: "@script" },
    ],
    // @mixin nombre($a, $b: 1px)   @include nombre($b: 2px)
    signature: [
      [/(?=[;{}])/, "", "@pop"],
      [/\$[\w-]+(?=\s*[:,)]|\.{3})/, "base-variable"],
      [/:/, "css-punctuation"],
      [/\.{3}/, "operator"],
      { include: "@script" },
    ],
    mixin: [
      [/(?=[;{}])/, "", "@pop"],
      [/--[\w-]+/, "css-variable"],
      [/(using)(\s*)/, ["keyword", ""]],
      // El mapa puede empezar en su propia línea
      [/\((?<=(?:[(,]\s{0,20}|^\s{0,40})\()/, "punctuation", "@mixinMap"],
      { include: "@script" },
      [/:/, "css-punctuation"],
      [/\.{3}/, "operator"],
    ],
    // Un mapa como argumento de @include: ahí #{$x} lleva el color de variable
    mixinMap: [INTERPOLATION, { include: "@map" }],
    variableValue: [
      [/;/, "punctuation", "@pop"],
      [/(?=\})/, "", "@pop"],
      [/^(?=\s*(?:[$@.#&]|[\w-]+\s*:\s))(?<!\(.*)(?![^;]*\)\s*(?:!default\s*)?;)/, "", "@pop"],
      [/\(/, "punctuation", "@map"],
      [/(#)([\da-fA-F]{3,8})\b/, ["hex-color", "hex-color"]],
      [/(?:true|false|null)(?![\w-])/, ""],
      { include: "@values" },
    ],
    propertyValue: [
      { include: "@valueEnd" },
      [/[a-z][\w-]*(?![\w(.-])/, { cases: { "@properties": "css-property", "@default": "css-value" } }],
      { include: "@values" },
    ],
    // Mapa anidado o escrito dentro de @each: sus palabras no llevan color
    list: [
      [/\)/, "punctuation", "@pop"],
      [/(?=;)/, "", "@pop"],
      [/\(/, "punctuation", "@list"],
      [/[a-z-]+(?=\s*:)/, { cases: { "@properties": "css-property", "@default": "" } }],
      [/--[\w-]+(?=\s*[:,)])/, "field"],
      [/[a-z][\w-]*(?![\w(-])/, { cases: { "@properties": "css-property", "@default": "" } }],
      [/[:,]/, ""],
      { include: "@values" },
    ],
    map: [
      [/\)/, "punctuation", "@pop"],
      [/(?=;)/, "", "@pop"],
      [/\((?<=["']\s{0,20}:\s{0,20}\()/, "punctuation", "@list"],
      [/\(/, "punctuation", "@map"],
      [/--[\w-]+(?=\s*:)/, "scss-variable"],
      [/([\w-]+)(\s*)(:)/, ["library-type", "", "css-punctuation"]],
      [/:/, "css-punctuation"],
      { include: "@values" },
    ],

    selectors: [
      INTERPOLATION,
      [new RegExp(`(::)(${CSS_IDENTIFIER})`, "u"), ["css-pseudo", "css-pseudo-element"]],
      [/(?<=[.%][\w-]{0,40}#\{[^{}]{0,80}\})[\w-]+/, "css-class"],
      [/(&)([\w-]+)/, ["css-tag", "css-class"]],
      [/&/, "css-tag"],
      [/(%)([\w-]+)/, ["css-selector-punctuation", "css-class"]],
      [/(\.)([\w-]*)(?=#\{)/, ["css-selector-punctuation", "css-class"], "@className"],
      { include: "@super" },
    ],
    // .is-#{$w}by#{$h}: el nombre sigue después de cada interpolación
    className: [INTERPOLATION, [/[\w-]+/, "css-class"], [/(?=.)|$/, "", "@pop"]],
    // Sass exige @apply ... #{!important}
    apply: [INTERPOLATION, { include: "@super" }],
    atQuery: [INTERPOLATION, [/\$[\w-]+/, "scss-variable"], { include: "@super" }],
    atValue: [INTERPOLATION, [/\$[\w-]+/, "scss-variable"], { include: "@super" }],
    atName: [INTERPOLATION, [/[\w-]+/, "function"], { include: "@super" }],
    values: [
      [/#\{/, "css-variable", "@interpolatedValue"],
      [/(?<=\})-?[a-zA-Z][\w-]*(?!\()/, { cases: { "@properties": "css-property", "@default": "css-url" } }],
      [/([\w-]+)(\.)(?=\$[\w-])/, ["css-variable", "punctuation"]],
      [/([a-zA-Z][\w-]*)(\.)(?=[a-zA-Z][\w-]*\()/, ["scss-variable", "punctuation"]],
      [/\$[\w-]+|--[\w-]+(?![\w(-])/, "scss-variable"],
      [/[()]/, "css-bracket"],
      [/!(?:default|global)\b/, "other-keyword"],
      { include: "@super" },
    ],
    dstring: string('"'),
    sstring: string("'"),
    comments: [[/\/\/.*/, "plain-comment"], { include: "@super" }],
  },
});
