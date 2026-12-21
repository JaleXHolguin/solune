// Estados de JSX, compartidos por javascript y tsx.
import { re, type Rule } from "../define/index.ts";

/** Antes de una expresión: aquí "/" abre una regex, "{" un objeto y "<" una etiqueta JSX. */
export const BEFORE_VALUE = String.raw`(?:^|[=(,:;!&|?{[+\-*%<>~^]|\b(?:return|typeof|case|throw|await|yield|default|in|of|else|do))\s*`;

const NAME = String.raw`[a-zA-Z_\xC0-\u{10FFFF}$][\w\xC0-\u{10FFFF}$:-]*`;
const COMPONENT = String.raw`[A-Z\xC0-\xDE][\w\xC0-\u{10FFFF}$.]*|${NAME}\.[\w\xC0-\u{10FFFF}$.]+`;

const openTag = (before: string): Rule[] => [
  [re`(<)${before}(>)`, ["tag-punctuation", "tag-punctuation"], "@jsxChildren"],
  [re`(<)${before}(${COMPONENT})`, ["tag-punctuation", "jsx-component"], "@jsxTag"],
  [re`(<)${before}(${NAME})`, ["tag-punctuation", "tag"], "@jsxTag"],
];

export const jsxStates: Record<string, Rule[]> = {
  // "<" solo abre una etiqueta donde se espera un valor: en "a < b" es un operador
  jsxStart: openTag(`(?<=${BEFORE_VALUE}<)`),
  jsxTag: [
    { include: "@comments" },
    [/\/>/, "tag-punctuation", "@pop"],
    [/>/, "tag-punctuation", ["@pop", "@jsxChildren"]],
    [/"/, "string-punctuation", "@jsxString"],
    [/'/, "string-punctuation", "@sstring"],
    [/\{/, "interpolation", "@interpolated"],
    { include: "@typeParams" },
    [re`${NAME}`, "jsx-attribute"],
    [/=/, "operator"],
  ],
  jsxString: [
    [/"/, "string-punctuation", "@pop"],
    // Puede ocupar varias líneas; si quedó sin cerrar, termina en la siguiente etiqueta
    [/^(?=\s*(?:<\/?[a-zA-Z]|\/?>))/, "", "@pop"],
    [/[^"]+/, "string"],
  ],
  jsxChildren: [
    [re`(<\/)(${COMPONENT})?(\s*)(>)`, ["tag-punctuation", "jsx-component", "", "tag-punctuation"], "@pop"],
    [re`(<\/)(${NAME})(\s*)(>)`, ["tag-punctuation", "tag", "", "tag-punctuation"], "@pop"],
    ...openTag(""),
    [/\{/, "interpolation", "@interpolated"],
    [/&[#\w]+;/, "entity"],
    [/[^<{&]+/, ""],
  ],
};
