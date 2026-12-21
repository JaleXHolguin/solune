import { defineLanguage, re } from "../define/index.ts";
import javascript, { FUNCTION, ID } from "./javascript.ts";
import { BEFORE_VALUE } from "./jsx-states.ts";

const nest = (inside: string) => String.raw`(?:[^<>()]|=>|\([^()]*\)${inside && `|<${inside}{0,200}>`})`;
/**
 * Argumentos de tipo en una línea, con tres niveles anidados, seguidos de "(".
 * Un "<" solo al final de la línea es una comparación, como en Shiki: `forwardRef<` sigue sin tipos.
 */
const TYPE_ARGS_CALL = String.raw`(?=${nest(nest(nest(nest(""))))}{1,200}>\s*\(|[^()]{0,200}[{[<]$)`;
/** Antes de "{" en un tipo: es un objeto de tipos y no el cuerpo de una función. */
const BEFORE_TYPE = String.raw`(?:[=:|&<,(?[]|=>|\b(?:as|satisfies|extends|keyof|is|readonly))\s*`;

export default defineLanguage({
  name: "typescript",
  aliases: ["ts", "mts", "cts"],
  extends: javascript,
  words: {
    storage: [...javascript.words.storage, "implements", "declare", "abstract", "readonly", "public", "private",
      "protected", "override", "namespace", "enum", "interface", "accessor"],
    primitives: ["string", "number", "boolean", "any", "unknown", "never", "void", "object", "symbol", "bigint",
      "null", "undefined", "true", "false"],
    typeOperators: ["keyof", "typeof", "infer", "is", "asserts", "extends", "readonly", "unique", "in", "new", "abstract"],
  },

  states: {
    typeDeclarations: [
      [re`(type)(\s+)(${ID})(?=\s*[=<])`, ["storage", "", "plain-type"], "@aliasHead"],
      [re`(interface)(\s+)(${ID})`, ["storage", "", "plain-type"], "@interfaceHead"],
      [re`(enum)(\s+)(${ID})(\s*)(\{)`, ["storage", "", "plain-type", "", "punctuation"], "@enumBody"],
      [re`(namespace|module)(\s+)([\w\xC0-\u{10FFFF}$.]+)(?=\s*\{)`, ["storage", "", "namespace"]],
      [/(declare)(\s+)(module|global)(?=\s*["'{])/, ["storage", "", "storage"]],
      [re`(?:declare|abstract)(?=\s+[a-zA-Z\xC0-\u{10FFFF}])`, "storage"],
      // Continuación de una unión de tipos en la línea siguiente
      [/(?<=^\s*)[|&](?=\s)/, "operator", "@type"],
    ],
    aliasHead: [
      { include: "@typeParams" },
      [/=/, "operator", ["@pop", "@alias"]],
      [/(?=\S)/, "", "@pop"],
    ],
    // Sigue en las líneas siguientes hasta ";" o hasta otra declaración
    alias: [
      { include: "@recover" },
      [/^(?=[^\s|&?:)\]}>{(/])/, "", "@pop"],
      [/^(?=\s*(?:if|for|return|declare)\b)/, "", "@pop"],
      [/(?=[;)\]}>,])/, "", "@pop"],
      [/\{/, "punctuation", "@typeObject"],
      // Sin ";" al final, la línea siguiente decide si el tipo sigue
      [/$(?<!(?:[=|&?:<,(]|\b(?:extends|keyof|typeof|infer|readonly)|\/\/.*)\s*)/, "", ["@pop", "@aliasNext"]],
      { include: "@types" },
    ],
    aliasNext: [
      [/^(?=\s*(?:[|&?:]|\/[/*]))/, "", ["@pop", "@alias"]],
      [/(?=\S)/, "", "@pop"],
      [/\s+/, ""],
    ],
    interfaceHead: [
      { include: "@recover" },
      [/\{/, "punctuation", ["@pop", "@typeObject"]],
      { include: "@types" },
      [/(?=[;})])/, "", "@pop"],
    ],
    enumBody: [
      { include: "@recover" },
      [/\}/, "punctuation", "@pop"],
      [re`${ID}(?=\s*(?:[=,}]|$))`, "enum-member"],
      [/=/, "operator", "@patternDefault"],
      { include: "@expression" },
    ],

    jsxStart: [], // "<" abre un tipo; solo tsx tiene etiquetas
    typeHooks: [
      [re`\((?<!\bcatch\s*\()(?=\s*(?:\.{3})?${ID}\??:\s)`, "punctuation", "@paramList"],
      [re`(?<=[\w\xC0-\u{10FFFF}$)\]}"'\x60]\s+)(as|satisfies)(\s+)(const\b)?`, ["import", "", "type"], "@type"],
      [re`(?<=[\w\xC0-\u{10FFFF}$?!)\]}])(?<!\bcase\s[^:]*):(?=\s)`, "type-operator", "@type"],
      [/\?(?=:)/, "type-operator"],
      [re`<(?<=[\w\xC0-\u{10FFFF}$]<)${TYPE_ARGS_CALL}`, "punctuation", "@typeArgs"],
      [re`<(?<=(?:${BEFORE_VALUE}|\basync\s*)<)(?=\s*(?:(?:const\s+)?${ID}\s*(?:,|>\s*\(|extends\b|=)|$))`, "punctuation", "@typeArgs"],
      [/implements\b/, "storage"],
    ],
    classHead: [
      // extends a.B   y   extends a.b(c)
      [re`(\.)(${ID})(?![\w\xC0-\u{10FFFF}$]|\s*\()`, ["accessor", "type"]],
      [re`${ID}(?=(?:\.${ID}){1,5}\s*\()`, "object"],
      [/</, "punctuation", "@typeArgs"],
      { include: "@super" },
    ],
    members: [
      { include: "@indexSignature" },
      [re`(?:public|private|protected|readonly|override|abstract|declare|accessor)\b(?=\s+[a-zA-Z_\xC0-\u{10FFFF}$#[*{])`, "storage"],
    ],
    // [clave: string]: valor
    indexSignature: [[re`(\[)(${ID})(:)`, ["bracket", "parameter", "type-operator"], "@typeBrackets"]],
    parens: [
      [re`^(?=\s*${ID}\??:\s)`, "", ["@pop", "@paramList"]],
      { include: "@super" },
    ],
    typeParams: [[/</, "punctuation", "@typeArgs"]],
    paramHooks: [
      [re`${ID}(?=\??:\s*${FUNCTION})`, "function"],
      [/(?:public|private|protected|readonly|override)\b(?=\s+\w)/, "storage"],
      [/\?(?=:)/, "type-operator"],
      [/:/, "type-operator", "@type"],
      // El tipo de un parámetro que sigue en otra línea
      [/(?<=^\s*)[|&?:](?=\s)/, "operator", "@type"],
    ],

    // Un tipo suelto: termina donde vuelve a empezar el código
    type: [
      [/(?=[;,)\]}>]|=(?!>)|=>)/, "", "@pop"],
      [re`\{(?<=${BEFORE_TYPE}\{)`, "punctuation", "@typeObject"],
      [/(?=\{)/, "", "@pop"],
      [/$(?<![=|&:,<(?]\s*)/, "", "@pop"],
      { include: "@types" },
    ],
    types: [
      { include: "@comments" },
      [/`/, "string-punctuation", "@typeTemplate"],
      { include: "@strings" },
      [/-?\d[\d_.]*n?/, "number"],
      [/\(/, "punctuation", "@typeParens"],
      [/\[/, "bracket", "@typeBrackets"],
      [/</, "punctuation", "@typeArgs"],
      [/=>/, "storage"],
      [/\.{3}|[|&?:=+-]/, "operator"],
      [re`(\.)(${ID})`, ["accessor", "type"]],
      [/\./, "accessor"],
      [/(typeof)(\s+)(import)\b/, ["storage", "", "import"]],
      [re`(typeof)(\s+)(${ID})`, ["storage", "", "variable"], "@typeQuery"],
      // asserts val is string   { [K in keyof T as Nuevo] }   x satisfies T
      [re`(asserts)(\s+)(?!is\b)(${ID})`, ["type-operator", "", "parameter"]],
      [/(?:as|satisfies)\b/, "import"],
      [re`${ID}`, { cases: {
        "@typeOperators": "modifier", "@primitives": "builtin", "@languageVars": "language-variable", "@default": "type",
      } }],
      [/,/, "punctuation"],
    ],
    typeTemplate: [
      [/\$\{/, "interpolation", "@typeInterpolated"],
      { include: "@template" },
    ],
    typeInterpolated: [[/\}/, "interpolation", "@pop"], { include: "@types" }],
    // Después de "typeof valor": solo propiedades
    typeQuery: [
      [re`(\.)(${ID})`, ["accessor", "property"]],
      [/(?=.)|$/, "", "@pop"],
    ],
    typeArgs: [
      { include: "@recover" },
      [/>/, "punctuation", "@pop"],
      [/\{/, "punctuation", "@typeObject"],
      { include: "@types" },
      [/(?=[;)}\]])/, "", "@pop"],
    ],
    typeBrackets: [
      { include: "@recover" },
      [/\]/, "bracket", "@pop"],
      [/\{/, "punctuation", "@typeObject"],
      [re`(${ID})(\??)(:)`, ["type", "type-operator", "type-operator"]],
      { include: "@types" },
    ],
    // Paréntesis de un tipo función; el "=>" se consume aquí para que no termine el tipo
    typeParens: [
      { include: "@recover" },
      [/(\))(\s*)(=>)/, ["punctuation", "", "storage"], "@pop"],
      [/\)/, "punctuation", "@pop"],
      [/\{(?=[^{}]*\}\s*:)/, "punctuation", "@paramPattern"],
      [re`(${ID})(\??)(:)(?=\s*${FUNCTION})`, ["function", "type-operator", "type-operator"]],
      [re`(${ID})(\??)(:)`, ["parameter", "type-operator", "type-operator"]],
      [/\{/, "punctuation", "@typeObject"],
      { include: "@types" },
    ],
    typeObject: [
      { include: "@recover" },
      { include: "@comments" },
      [/\}/, "punctuation", "@pop"],
      [/(?:readonly|get|set)\b(?=\s+[\w[$])|new(?=\s*[(<])/, "storage"],
      { include: "@indexSignature" },
      [re`\[(?=${ID}(?:\.${ID})*\]\s*\??:)`, "bracket", "@brackets"],
      // El tipo de un miembro que sigue en otra línea
      [/(?<=^\s*)[|&?:](?=\s)/, "operator", "@memberType"],
      [re`(${ID})(\??)(?=\s*[(<])`, ["function", "type-operator"]],
      [re`(${ID})(\??)(:)(?=\s*${FUNCTION})`, ["function", "type-operator", "type-operator"], "@memberType"],
      [re`(${ID})(-?\??)(\s*)(:)`, ["field", "type-operator", "", "type-operator"], "@memberType"],
      [/(-?\??)(:)/, ["type-operator", "type-operator"], "@memberType"],
      [/;/, "punctuation"],
      { include: "@types" },
    ],
    memberType: [
      { include: "@recover" },
      [/(?=[;,}])/, "", "@pop"],
      [/\{/, "punctuation", "@typeObject"],
      [/$(?<![=|&:,<(?]\s*)(?<!:)/, "", "@pop"],
      { include: "@types" },
    ],
  },
});
