import { defineLanguage, re } from "../define/index.ts";
import { comment, quoted, slashComments } from "./shared.ts";

const TYPE_WORDS = { cases: { "@storage": "storage", "@keywords": "keyword", "@default": "c-type" } } as const;
const PARAMETER_TYPES = { cases: { ...TYPE_WORDS.cases, "@default": "c-parameter-type" } } as const;
const ID = String.raw`[A-Za-z_]\w*`;
const TAG = String.raw`(?:struct|union|enum)`;
const QUALIFIERS = String.raw`(?:(?:const|volatile|restrict|_Atomic)[ \t]{1,20}){0,4}`;
const DECLARATION_PREFIX = String.raw`^[ \t]{0,20}(?:(?:typedef|const|volatile|static|extern|inline|register)[ \t]{1,20}){0,6}`;
const POINTER = String.raw`(?:[ \t]{0,20}\*[ \t]{0,20}${QUALIFIERS}){1,8}`;
const CAST_START = String.raw`(?:(?<=\([ \t]{0,20}${QUALIFIERS})(?<!\w[ \t]{0,20}\([ \t]{0,20}${QUALIFIERS})|(?<=\breturn[ \t]{1,20}\([ \t]{0,20}${QUALIFIERS}))`;
const CALLABLE_ALIAS = String.raw`(\([ \t]{0,20})(\**)([ \t]{0,20})(${ID})([ \t]{0,20}\))(?=[ \t]{0,20}(?:\(|$))`;
const RESERVED_TYPEDEF = String.raw`(?:[A-Za-z_]\w*_t|u_(?:char|short|int|long))\b`;
const TYPED_PARAMETER_START = String.raw`(?:\b(?:const|volatile|restrict|struct|union|enum|void|char|short|int|long|signed|unsigned|float|double|_Bool)\b|${ID}[ \t]{1,20}${ID}|${RESERVED_TYPEDEF}${POINTER}${ID})`;
const NON_FUNCTION = String.raw`(?!(?:if|else|for|while|do|switch|case|return|goto|sizeof|alignof|typeof|_Alignof|_Generic|_Static_assert|static_assert|asm|__asm__|const|volatile|__volatile__|restrict|_Atomic)\b)`;

export default defineLanguage({
  name: "c",
  aliases: ["h"],
  words: {
    keywords: ["if", "else", "for", "while", "do", "switch", "case", "default", "return", "break", "continue", "goto"],
    storage: ["void", "char", "short", "int", "long", "float", "double", "signed", "unsigned", "bool", "_Bool", "const", "static",
      "extern", "register", "volatile", "restrict", "inline", "struct", "union", "enum", "typedef", "sizeof", "auto", "_Static_assert", "_Atomic", "_Thread_local", "asm", "__asm__"],
    constants: ["true", "false"],
    languageVars: ["NULL", "TRUE", "FALSE", "nullptr"],
  },
  states: {
    root: [
      { include: "@directives" },
      { include: "@declarations" },
      { include: "@expression" },
    ],
    directives: [
      [/^(\s*#\s*include)(\s*)([<"][^>"]*[>"]?)/, ["directive", "", "string"]],
      [/^(\s*#\s*define)(\s+)(\w+)(\()(?=[\w\s,.]*\))/, ["directive", "", "macro-name", "punctuation"], ["@macro", "@macroParameters"]],
      [/^(\s*#\s*define)(\s+)(\w+)/, ["directive", "", "macro-name"], "@macro"],
      [/^(\s*#\s*(?:ifdef|ifndef|undef))(\s+)(\w+)/, ["directive", "", "macro-name"]],
      [/^(\s*#\s*(?:error|warning))\b(.*)/, ["directive", "string"]],
      [/^(\s*#\s*(?:el)?if)\b/, "directive", "@condition"],
      [/^(\s*#\s*pragma)\b(.*)/, ["directive", ""]],
      [/^\s*#\s*\w+/, "directive"],
    ],
    // Cuerpo de #define: sigue en la línea siguiente si termina en "\"
    macro: [
      [/\\$/, "escape"],
      [/(?<!\\)$/, "", "@pop"],
      [/##?/, "system-operator"],
      { include: "@cTagType" },
      [/([A-Za-z_]\w*)(\()(?<!\b(?:if|for|while|switch|return|sizeof|do|else|case|int|void|char)\()/, ["function", "punctuation"]],
      [/(?!(?:NULL|TRUE|FALSE|true|false|nullptr)\b)[A-Za-z_]\w*(?!\w|\s*(?:->|\.|\[))(?<!(?:->|\.)\w+)(?<!_t)/, { cases: { "@keywords": "keyword", "@storage": "storage", "@default": "macro-text" } }],
      { include: "@expression" },
    ],
    condition: [
      [/\\$/, "escape"],
      [/(?<!\\)$/, "", "@pop"],
      ...slashComments,
      [/defined\b/, "directive"],
      [/\d\w*/, "number"],
      [/\w+/, "macro-name"],
      [/[-+*/%=<>!&|^~?:]+/, "system-operator"],
      [/[(),]/, "punctuation"],
    ],
    macroParameters: [[/\)/, "punctuation", "@pop"], [/\w+|\.{3}/, "parameter"], [/,/, "punctuation"], [/$/, "", "@pop"]],
    declarations: [
      [re`(typedef)([ \t]+${TAG}\b)(?:([ \t]+)(${ID}))?`, ["storage", "storage", "", "c-type"], "@cTypedefHead"],
      [re`(${TAG}\b)(?:([ \t]+)(${ID}))?(?=[ \t]{0,20}(?:\{|$))`, ["storage", "", "c-type"], "@cTagHead"],
      // typedef T (*Nombre)(...) y typedef T (Nombre)(...).
      [re`(?<=^[ \t]{0,20}typedef[ \t]{1,20}[A-Za-z_][\w \t*]{0,180})${CALLABLE_ALIAS}`,
        ["punctuation", "system-operator", "", "c-type", "punctuation"], "@cCallableParameters"],
      // Definición o prototipo: "tipo nombre(..." al inicio de la línea
      [re`(?<=^[ \t]{0,20}[A-Za-z_][\w \t*]{0,200}[ \t*])(?<!\b(?:return|else|case|goto)\s{1,20})${NON_FUNCTION}(${ID})([ \t]{0,20})(\()(?![ \t]{0,20}(?:\*|${ID}[ \t]{0,20}\)[ \t]{0,20}\())(?=[^;]{0,300}$|[ \t]{0,20}(?:${TYPED_PARAMETER_START}|\w+[ \t*]{1,20}\w|\w+[ \t]{0,20}[*),]))`,
        ["function", "", "punctuation"], "@parameters"],
      // La sintaxis del primer parámetro también distingue firmas con el retorno en la línea anterior.
      [re`^([ \t]{0,20})(?![A-Z][A-Z\d_]+\b)${NON_FUNCTION}(${ID})([ \t]{0,20})(\()(?=[ \t]{0,20}${TYPED_PARAMETER_START})`,
        ["", "function", "", "punctuation"], "@parameters"],
      // API(Tipo *) nombre(Tipo *parametro): una macro envuelve el tipo de retorno.
      [re`(?=[A-Za-z_]\w*[ \t]{0,20}\()(?<=^[ \t]{0,20}(?:(?:static|extern|inline)[ \t]{1,20}){0,3}\w{0,60}[A-Z]{2}\w{0,60}\([\w \t*]{1,120}\)[ \t]{0,20})${NON_FUNCTION}(${ID})([ \t]{0,20})(\()(?=[ \t]{0,20}(?:${TYPED_PARAMETER_START}|${ID}[ \t]{0,20}\*{1,4}[ \t]{0,20}${QUALIFIERS}${ID}[ \t]{0,20}[,)\[]))`,
        ["function", "", "punctuation"], "@parameters"],
      { include: "@cTagType" },
      { include: "@cTypedef" },
      [re`(?<=^[ \t]{0,20}typedef[ \t]{1,20}${QUALIFIERS})${ID}(?=(?:${POINTER})?[ \t]{0,20}${CALLABLE_ALIAS})`, TYPE_WORDS],
      [re`(?<=${DECLARATION_PREFIX})${ID}(?=${POINTER}${ID}[ \t]{0,20}\([^;{}]{0,250}\)[ \t]{0,20}\{)`, TYPE_WORDS],
      [re`(?<=${DECLARATION_PREFIX}\b(?:extern|const|volatile|register|static|typedef)[ \t]{1,20})${ID}(?=${POINTER}${ID}[ \t]{0,20}\()`, TYPE_WORDS],
      [/(?<=^[ \t]{0,20}typedef[ \t]{1,20}[\w \t*]{1,200}[ \t*])[A-Za-z_]\w*(?=[ \t]{0,20}[;\[])/, "c-type"],
      [re`(?<=${DECLARATION_PREFIX})${ID}(?=[ \t]{1,20}${ID}[ \t]{0,20}(?:[=;[,(]|$))`, TYPE_WORDS],
      [re`(?<=${DECLARATION_PREFIX})${ID}(?=${POINTER}${ID}[ \t]{0,20}=(?!=))`, TYPE_WORDS],
      [re`(?<=${DECLARATION_PREFIX}\b(?:extern|const|volatile|register|static|typedef)[ \t]{1,20})${ID}(?=${POINTER}${ID}[ \t]{0,20}[;,[)])`, TYPE_WORDS],
      // "Tipo *nombre;": el asterisco pegado a un solo lado distingue la declaración de "a * b".
      [re`(?=[A-Za-z_]\w*[ \t]{0,20}\*)(?<=(?:^|[;{}])[ \t]{0,40})${ID}(?=(?:[ \t]{1,20}\*{1,4}|\*{1,4}[ \t]{1,20})${ID}(?:[ \t]{0,20}\[[^\]{};]{0,100}\]){0,4}[ \t]{0,20}(?:,[^;{}]{0,150})?;)`, TYPE_WORDS],
    ],
    cTagHead: [
      ...slashComments,
      [/\{/, "punctuation", ["@pop", "@cTagBody"]],
      [/(?=\S)/, "", "@pop"],
    ],
    cCallableParameters: [
      ...slashComments,
      [/\(/, "punctuation", ["@pop", "@parameters"]],
      [/(?=\S)/, "", "@pop"],
    ],
    cTypedefHead: [
      ...slashComments,
      [/\{/, "punctuation", ["@pop", "@cTypedefAliases", "@cTagBody"]],
      [/(?=\S)/, "", "@pop"],
    ],
    cTagBody: [
      [/\}/, "punctuation", "@pop"],
      [/\{/, "punctuation", "@cTagBody"],
      [re`(?<=(?:^|[;{}])[ \t]{0,20}[A-Za-z_][\w \t*]{0,140})(\([ \t]{0,20})(\*+)([ \t]{0,20})(${ID})([ \t]{0,20}\))([ \t]{0,20})(\()`,
        ["punctuation", "system-operator", "", "variable", "punctuation", "", "punctuation"], "@parameters"],
      [re`(?<=(?:^|[;{}])[ \t]{0,20}${QUALIFIERS})${ID}(?=${POINTER}${ID}(?:[ \t]{0,20}\[[^\]{};]{0,100}\]){0,4}[ \t]{0,20}(?:,[^;{}]{0,150})?;)`, TYPE_WORDS],
      { include: "@root" },
    ],
    cTypedefAliases: [
      ...slashComments,
      [/(?=[;{}])/, "", "@pop"],
      [/^(?=[ \t]{0,20}[A-Za-z_]\w*[ \t]{1,20}[A-Za-z_]\w*)/, "", "@pop"],
      [re`${ID}(?=[ \t]{0,20}[,;\[])`, "c-type"],
      [/\[/, "punctuation", "@cAliasArray"],
      { include: "@expression" },
    ],
    cAliasArray: [
      [/\]/, "punctuation", "@pop"],
      [/\[/, "punctuation", "@cAliasArray"],
      [/(?=[;{}])/, "", "@pop"],
      { include: "@expression" },
    ],
    cTagType: [
      [/((?:struct|union|enum)[ \t]+)([A-Za-z_]\w*)/, ["storage", "c-type"]],
    ],
    cTypedef: [
      [/(?:u?int(?:8|16|32|64|max|ptr)|s?size|ptrdiff|wchar)_t\b/, "storage"],
      [re`${RESERVED_TYPEDEF}`, "reserved-type"],
    ],
    cCastTypes: [
      [re`(?<=\([ \t]{0,20}${QUALIFIERS})${ID}(?=${POINTER}[ \t]{0,20}\))`, TYPE_WORDS],
      // Un operando adyacente distingue (Tipo)valor de una expresión entre paréntesis.
      [re`${CAST_START}${ID}(?=[ \t]{0,20}\)[ \t]{0,20}(?:[\w"']|\.\d|[!~](?!=)))`, TYPE_WORDS],
      [re`${CAST_START}${ID}(?=(?:[ \t]{0,20}\[[^\]{};]{0,100}\]){0,4}[ \t]{0,20}\)[ \t]{0,20}\{)`, TYPE_WORDS],
    ],
    parameters: [
      { include: "@directives" },
      [/\)/, "punctuation", "@pop"],
      [/(?=[;{}])/, "", "@pop"],
      [/\(/, "punctuation", "@parameters"],
      [/(?!(?:void|char|short|int|long|float|double|unsigned|bool)\b)([A-Za-z_]\w*)(?=\s*(?:\[[^\]]*\]\s*)*(?:[,)]|$))(?<=[\w*&>]\s{0,20}\b\w+)/, "parameter"],
      { include: "@cParameterTypes" },
      [/((?:struct|union|enum)\s+)(\w+)/, ["storage", ""]],
      { include: "@expression" },
    ],
    cParameterTypes: [
      { include: "@cTagType" },
      { include: "@cTypedef" },
      [/[A-Za-z_]\w*(?=[ \t]{0,20}\*|[ \t]{1,20}[A-Za-z_])/, PARAMETER_TYPES],
      // En un prototipo, un identificador aislado puede ser un typedef sin nombre de parámetro.
      [/(?<=[(,][ \t]{0,20})[A-Za-z_]\w*(?=[ \t]{0,20}(?:,[^;{}]{0,180})?\)[ \t]{0,20};)/, PARAMETER_TYPES],
    ],

    expression: [
      ...slashComments,
      [/(?:u8|[LuU])?"/, "string-punctuation", "@string"],
      [/(?:u8|[LuU])?'(?:[^'\\]|\\.[^']*)'/, "string"],
      { include: "@cTagType" },
      // El prefijo y el sufijo llevan el color de las unidades: 0xFF  10UL
      [/(0[xXbB])([\da-fA-F']+)([uUlLzZ]*)/, ["css-unit", "number", "css-unit"]],
      [/((?:\d[\d']*(?:\.[\d']*)?|\.\d[\d']*)(?:[eE][+-]?\d+)?)([uUlLfFzZ]*)/, ["number", "css-unit"]],
      [/\\$/, "escape"],
      [/(->|\.)([A-Za-z_]\w*)(?=\s*\()/, ["punctuation", "function"]],
      [/(->|\.)([A-Za-z_]\w*)/, ["punctuation", "variable"]],
      [/\w+(?=\s*(?:->|\.(?!\.|\d)))/, { cases: { "@languageVars": "language-variable", "@default": "object" } }],
      { include: "@cTypedef" },
      { include: "@cCastTypes" },
      [/\w+(?=\[)/, "field"],
      [/^(\s*[A-Z][A-Z\d_]+)(\s*)(\()(?=[^;]*$|.*\\$)/, ["function", "", "punctuation"], "@arguments"],
      [/([A-Z][A-Z\d_]{2,})(\()(?=.*\\$)/, ["function", "punctuation"], "@arguments"],
      [/[A-Za-z_]\w*(?=\s*\()/, { cases: { "@keywords": "keyword", "@storage": "storage", "@default": "function" } }],
      [/[A-Za-z_]\w*/, { cases: { "@keywords": "keyword", "@storage": "storage", "@constants": "constant", "@languageVars": "language-variable", "@default": "" } }],
      [/[-+*/%=<>!&|^~?:]+/, "system-operator"],
      [/[()[\]{},;.#\\]/, "punctuation"],
    ],
    // MACRO(a, b) al inicio de la línea: aquí los nombres sí llevan color
    arguments: [
      { include: "@directives" },
      [/\)/, "punctuation", "@pop"],
      [/(?=[;{}])/, "", "@pop"],
      [/\((?!\s*(?:\w+_t|struct\s+\w+|void|char|int|unsigned|const)\b)/, "punctuation", "@arguments"],
      [/(?!(?:NULL|TRUE|FALSE|true|false|nullptr|sizeof|struct|const|void|char|int|unsigned|long|short|float|double|\w+_t)\b)[A-Za-z_]\w*(?!\s*(?:\(|->|\.|\[|::)|\w)/, "variable"],
      { include: "@expression" },
    ],
    string: quoted('"', { extra: [[/%[-+# 0]*(?:\d+|\*)?(?:\.(?:\d+|\*))?(?:hh?|ll?|[jztL])?[a-zA-Z%]/, "number"]] }),
    comment,
  },
});
