import { defineLanguage, re } from "../define/index.ts";
import c from "./c.ts";

const TEMPLATE_TAIL = String.raw`[\w \t,:*&<>.()[\]]{0,200}>`;
const TEMPLATE = `<${TEMPLATE_TAIL}`;
const DECLARATION_PREFIX = String.raw`^\s{0,20}[\w:*&<>,][\w:*&<>,\s]{0,200}(?:\s|::|[*&])`;
const INITIALIZATION_PREFIX = String.raw`^[ \t]{0,20}[\w:*&<>,][\w:*&<>, \t]{0,200}[ \t]`;
const STATEMENT_PREFIX = String.raw`\b(?:return|co_return|co_yield|else|case|goto|throw|new|delete)\s{1,20}[\w:]{0,100}`;
const INITIALIZER = String.raw`(?:[+\-]?\d|(?:u8|[LuU])?["']|&[ \t]{0,20}[A-Za-z_]|\{|(?:new|true|false|nullptr|this)\b)`;
const BUILTIN_TYPEDEF = /(?:u?int(?:8|16|32|64|max|ptr)|s?size|ptrdiff)_t\b/;
const RESERVED_TYPEDEF = /[A-Za-z_]\w*_t\b/;

export default defineLanguage({
  name: "cpp",
  aliases: ["c++", "cc", "cxx", "hpp", "hh"],
  extends: c,
  words: {
    keywords: ["if", "else", "for", "while", "do", "switch", "case", "default", "return", "break", "continue", "goto",
      "new", "delete", "throw", "try", "catch", "using", "co_await", "co_return", "co_yield", "asm"],
    storage: ["void", "char", "short", "int", "long", "float", "double", "signed", "unsigned", "bool", "wchar_t", "char8_t", "char16_t", "char32_t",
      "const", "constexpr", "consteval", "constinit", "static", "extern", "register", "volatile", "inline", "struct", "class", "union", "enum", "typedef", "auto",
      "namespace", "template", "typename", "concept", "requires", "public", "private", "protected", "virtual", "override", "final", "explicit", "friend",
      "mutable", "noexcept", "thread_local", "static_assert", "sizeof", "alignof", "decltype", "typeid"],
    constants: ["true", "false"],
    languageVars: ["NULL", "nullptr", "this"],
    operators: ["static_cast", "dynamic_cast", "reinterpret_cast", "const_cast", "operator",
      "and", "and_eq", "bitand", "bitor", "compl", "not", "not_eq", "or", "or_eq", "xor", "xor_eq"],
  },
  states: {
    declarations: [
      // Módulos de C++20: import std;   export module app;
      [/^(\s*)((?:export\s+)?)(import|module)(?=\s+[\w<":.])/, ["", "keyword", "keyword"]],
      [/(public|private|protected)(\s*:)(?!:)/, ["storage", "storage"]],
      [/(namespace)(\s+)([\w:]+)/, ["storage", "", "type"]],
      [/(using)(\s+)(namespace)(\s+)([\w:]+)/, ["keyword", "", "storage", "", "type"]],
      [/(using)(\s+)(\w+)(\s*)(=)/, ["keyword", "", "type", "", "system-operator"], "@typeUse"],
      [/((?:class|struct|union|enum(?:\s+(?:class|struct))?)\s+)((?:[A-Z][A-Z\d_]+\s+)?)(\w+)(?=\s*(?:final\b|[:{;<]|$))/, ["storage", "", "type"], "@typeHead"],
      [/(template)(\s*)(<)/, ["storage", "", "punctuation"], "@template"],
      [/(operator)(\s*)([-+*/%=<>!&|^~]+|\(\)|\[\])(\()/, ["type-operator", "", "function", "punctuation"], "@parameters"],
      [/^(\s*(?:explicit\s+)?)(~?[A-Z]\w*)(\()(?=[^()]*\)\s*(?:[:{]|=\s*(?:default|delete)|$))/, ["storage", "function", "punctuation"], "@parameters"],
      // Un literal, una expresión con & o un new no pueden empezar un parámetro.
      [re`(?<!\w)[A-Za-z_]\w*(?=[ \t]{0,20}\([ \t]{0,20}${INITIALIZER})(?<=${INITIALIZATION_PREFIX}\w{1,160})(?<!${STATEMENT_PREFIX}\w{1,160})`, "variable"],
      // Tipo::metodo(   Tipo metodo(   al inicio de la línea
      [re`(?<=${DECLARATION_PREFIX})(?<!${STATEMENT_PREFIX})(?!(?:if|for|while|switch|return|sizeof|decltype|noexcept|static_assert|catch)\b)(~?[A-Za-z_]\w*)(\s*)(\()(?!\s*["\d])`, ["function", "", "punctuation"], "@parameters"],
    ],
    // C++ tiene sus propias reglas para los tipos de los parámetros.
    cParameterTypes: [],
    cCastTypes: [],
    // Nombre(Tipo a) : a_(a) {
    parameters: [
      { include: "@literals" },
      [BUILTIN_TYPEDEF, "storage"],
      [RESERVED_TYPEDEF, "reserved-type"],
      [/(?<=[\w*&>]\s{0,20})(?<!^\s{0,20})[A-Za-z_]\w*(?=\s*(?:\[[^\]]*\]\s*)?(?:[,)=]|$))(?<=(?:[\w>]\s{1,20}|[*&]\s{0,20})\w+)/, { cases: { "@storage": "storage", "@default": "parameter" } }],
      [/[A-Za-z_]\w*(?!\w)(?=\s*[&*]+\s*(?:[A-Za-z_]|[,)])|\s+[A-Za-z_])/, { cases: { "@storage": "storage", "@languageVars": "language-variable", "@keywords": "keyword", "@default": "type" } }],
      [/[&*]+(?=\s*(?:[A-Za-z_]|[,)]))/, "storage"],
      { include: "@super" },
    ],
    typeHead: [
      [/(?=[{;])/, "", "@pop"],
      { include: "@literals" },
      [/(?:public|private|protected|virtual|final)\b/, "storage"],
      [/</, "punctuation", "@template"],
      [/\w+(?=::)/, "type"],
      [/\w+/, "type"],
      [/[:,]+/, "punctuation"],
      { include: "@expression" },
    ],
    typeUse: [
      [/[ \t]+/, ""],
      [/(?:const|volatile)\b/, "storage"],
      [/[A-Za-z_]\w*(?=::)/, "scope-name"],
      [/::/, "punctuation"],
      [re`([A-Za-z_]\w*)(<)(?=${TEMPLATE_TAIL})`, ["type", "punctuation"], ["@pop", "@template"]],
      [BUILTIN_TYPEDEF, "storage", "@pop"],
      [RESERVED_TYPEDEF, { cases: { "@storage": "storage", "@default": "reserved-type" } }, "@pop"],
      [/[A-Za-z_]\w*/, { cases: { "@storage": "storage", "@default": "type" } }, "@pop"],
      [/(?=.)|$/, "", "@pop"],
    ],
    template: [
      [/>/, "punctuation", "@pop"],
      [/</, "punctuation", "@template"],
      [/\(/, "punctuation", "@templateExpression"],
      [/(?=[;{}])/, "", "@pop"],
      { include: "@literals" },
      [/\w+(?=::)/, "scope-name"],
      [/::/, "punctuation"],
      // No consumir el cierre junto a un operador, como en reinterpret_cast<T*>.
      [/(?:[-+*%=!&|^~?:]|\/(?![/*]))+/, "system-operator"],
      [/[A-Za-z_]\w*/, { cases: { "@storage": "storage", "@constants": "constant", "@keywords": "keyword", "@operators": "type-operator", "@default": "type" } }],
      { include: "@expression" },
    ],
    templateExpression: [
      [/\)/, "punctuation", "@pop"],
      [/\(/, "punctuation", "@templateExpression"],
      [/(?=[;{}])/, "", "@pop"],
      [/(?<=::)[A-Za-z_]\w*(?=[ \t]{0,20}[*&]+[ \t]{0,20}[,)])/, "type"],
      { include: "@expression" },
    ],

    arguments: [
      { include: "@literals" },
      { include: "@super" },
    ],
    literals: [
      [/(?:u8|[LuU])?R"([^\s()\\]{0,16})\(/, "string", "@raw.$1"],
      [/(?:u8|[LuU])?"/, "string-punctuation", "@string"],
      [/(?:u8|[LuU])?'(?:[^'\\]|\\.)+'/, "string"],
    ],

    expression: [
      { include: "@literals" },
      // Los flotantes hexadecimales siempre llevan exponente binario.
      [/(0[xX])((?:[\da-fA-F][\da-fA-F']*(?:\.[\da-fA-F']*)?|\.[\da-fA-F][\da-fA-F']*)[pP][+-]?\d[\d']*)([fFlL]?)/,
        ["css-unit", "number", "css-unit"]],
      // [[nodiscard]]   [[deprecated("x")]]
      [/(\[\[)([^\]]{0,200})(\]\])/, ["punctuation", "scope-name", "punctuation"]],
      [/\w+(?=::)/, "scope-name"],
      [/::/, "punctuation"],
      // size_t y los demás *_t van antes que las reglas "tipo nombre"
      [BUILTIN_TYPEDEF, "storage"],
      [RESERVED_TYPEDEF, "reserved-type"],
      [/new(?=[ \t]+(?:::|[A-Za-z_]))/, "keyword", "@typeUse"],
      [/(?<=::)[A-Za-z_]\w*(?=[ \t]{0,20}\{)/, "type"],
      [new RegExp(String.raw`(?<=\w)<(?=${TEMPLATE_TAIL}[ \t]{0,20}\()`), "punctuation", "@template"],
      // Tipo<...>   Tipo nombre   Tipo& nombre
      [new RegExp(String.raw`(?!(?:return|else|case|goto|throw|new|delete|using|const|static|template|operator|static_cast|dynamic_cast|reinterpret_cast|const_cast|typename|class|struct|if|auto)\b)([A-Za-z_]\w*)(<)(?=${TEMPLATE_TAIL}(?:[\s&*]{1,20}\w|::|[ \t]{0,20}\{))`),
        ["type", "punctuation"], "@template"],
      [/nullptr\b/, "language-variable"],
      [/(?:static|dynamic|reinterpret|const)_cast\b/, "type-operator"],
      [/([A-Z]\w*)(\s*)([&*]+)(?=\s*(?:\w|[,)>]))(?<![(=]\s{0,20}\w+\s{0,20}[&*]+)/, ["type", "", "storage"]],
      [/(?<=::)\w+(?!\w)(?=\s*(?:[&*]+\s*)?[A-Za-z_]\w*\s*[=;,)({[])(?<=(?:[<,({;}]|^|\bconst)\s{0,20}(?:\w+::)+\w+)/, "type"],
      [/(?<=^[ \t]{0,20})[A-Za-z_]\w*(?=[ \t]{1,20}[A-Za-z_]\w*[ \t]{0,20}\()/, {
        cases: { "@storage": "storage", "@keywords": "keyword", "@operators": "type-operator", "@default": "type" },
      }],
      [/[A-Z]\w*(?=\s+[A-Za-z_]\w*\s*[=;,()[{:])/, "type"],
      // tipo nombre)   tipo nombre;   con el tipo en minúscula
      [/[a-z_]\w*(?=[ \t]{1,20}(?!(?:and|or|xor|not_eq|bitand|bitor|const|noexcept|override|final|requires)\b)[A-Za-z_]\w*[ \t]{0,20}(?:=(?!=)|[;,)]))/, {
        cases: { "@storage": "storage", "@keywords": "keyword", "@operators": "type-operator", "@languageVars": "language-variable", "@default": "type" },
      }],
      [/(?<=::)[A-Za-z_]\w*(?=[ \t]{0,20}[&*]{1,2}[ \t]{0,20}(?:[,)]|\/\*))/, "type"],
      [/(?<=\b(?:void|char|short|int|long|float|double|bool|auto|const|unsigned|\w+_t|>)\s{0,20})[&*]+(?=\s*(?:\w|[,)>]))/, "storage"],
      [new RegExp(String.raw`[A-Za-z_]\w*(?=[ \t]{0,20}\(|${TEMPLATE}[ \t]{0,20}\()`), { cases: {
        "@keywords": "keyword", "@storage": "storage", "@operators": "type-operator", "@languageVars": "language-variable", "@default": "function",
      } }],
      [new RegExp(String.raw`(->|\.)(\w+)(?=[ \t]{0,20}(?:\(|${TEMPLATE}[ \t]{0,20}\())`), ["punctuation", "function"]],
      [/(->|\.)([A-Za-z_]\w*)/, ["punctuation", "variable"]],
      [/[A-Za-z_]\w*(?=\[)/, { cases: { "@keywords": "keyword", "@storage": "storage", "@languageVars": "language-variable", "@default": "object" } }],
      [/[A-Za-z_]\w*(?=\s*(?:->|\.(?!\.|\d)))/, { cases: { "@languageVars": "language-variable", "@storage": "storage", "@default": "object" } }],
      [/[A-Za-z_]\w*/, { cases: {
        "@keywords": "keyword", "@storage": "storage", "@constants": "constant", "@languageVars": "language-variable", "@operators": "type-operator", "@default": "variable",
      } }],
      { include: "@super" },
    ],
    raw: [['\\)$1"', "string", "@pop"], [/[^)]+|\)/, "string"]],
  },
});
