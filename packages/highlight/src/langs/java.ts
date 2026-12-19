import { defineLanguage } from "../define/index.ts";
import { comment, quoted, slashComments } from "./shared.ts";

/** Antes de un nombre, estas palabras no son su tipo: "return x" no declara nada. */
const NOT_TYPE = String.raw`(?<!\b(?:return|throw|new|else|case|instanceof|assert|yield|package|import|goto)\s{1,20})`;
const ARGS = String.raw`[\w \t$,?.<>&[\]@()]{0,250}>`;
const IDENTIFIER = String.raw`[a-zA-Z_$][\w$]*`;
const ANNOTATION = String.raw`(@)(${IDENTIFIER}(?:\.${IDENTIFIER})*)`;
const NUMBER = /0[xX](?:[\da-fA-F][\da-fA-F_]*(?:\.[\da-fA-F_]*)?|\.[\da-fA-F][\da-fA-F_]*)[pP][+-]?\d[\d_]*[fFdD]?|0[xX][\da-fA-F][\da-fA-F_]*[lL]?|0[bB][01][01_]*[lL]?|(?:\d[\d_]*(?:\.[\d_]*)?|\.\d[\d_]*)(?:[eE][+-]?\d[\d_]*)?[lLfFdD]?/;

export default defineLanguage({
  name: "java",
  words: {
    keywords: ["if", "else", "for", "while", "do", "switch", "case", "default", "return", "break", "continue", "try", "catch",
      "finally", "throw", "new", "assert", "yield", "boolean", "byte", "char", "short", "int", "long", "float", "double", "void", "var"],
    storage: ["public", "private", "protected", "static", "final", "abstract", "synchronized", "volatile", "transient", "native",
      "strictfp", "sealed", "non-sealed", "class", "interface", "enum", "record", "extends", "implements", "instanceof", "package", "import", "throws"],
    languageVars: ["this", "super", "null", "true", "false"],
  },
  states: {
    root: [
      { include: "@comments" },
      [/(package|import)(\s+static)?(?=\s)/, ["storage", "storage"], "@path"],
      [/(@interface|class|interface|enum|record)(\s+)(\w+)/, ["storage", "", "type"], "@typeHead"],
      { include: "@annotations" },
      // Declaración de un método: "Tipo nombre("
      [new RegExp(String.raw`(?<=[\w>\]]\s{1,20})${NOT_TYPE}(\w+)(\s*)(\()(?!\s*\d|\s*")`), ["function", "", "punctuation"], "@parameters"],
      [/^(\s*)([A-Z]\w*)(\s*)(\()(?=[^()]{0,300}\)[^;]{0,200}\{\s*$)/, ["", "function", "", "punctuation"], "@parameters"],
      [/(throws)(\s+)([\w.]+(?:\s*,\s*[\w.]+)*)/, ["storage", "", "class-name"]],
      { include: "@expression" },
    ],
    comments: [[/\/\*\*(?!\/)/, "comment", "@doc"], ...slashComments],
    annotations: [
      [new RegExp(ANNOTATION), ["", "java-annotation"], "@annotationTail"],
    ],
    annotationTail: [
      [/\(/, "punctuation", ["@pop", "@annotationArgs"]],
      [/(?=\S)|$/, "", "@pop"],
    ],
    annotationArgs: [
      [/\)/, "punctuation", "@pop"],
      [/\(/, "punctuation", "@annotationArgs"],
      [/(?=;)/, "", "@pop"],
      { include: "@comments" },
      { include: "@annotations" },
      { include: "@expression" },
    ],
    expression: [
      [/"""/, "string-punctuation", "@textBlock"],
      [/"/, "string-punctuation", "@string"],
      [/'(?:[^'\\]|\\.[^']*)'/, "string"],
      [NUMBER, "number"],
      [/\bnew(?<!::[ \t]{0,20}new)(?=\s|$)/, "keyword", "@constructType"],
      [/\binstanceof(?=\s|$)/, "storage", "@typeReference"],
      // Patrones de switch: case Integer i when i > 0 ->
      [/(case)(\s+)(?=[A-Z][\w$.]*(?:<[^>]{0,200}>)?\s+[a-z_$][\w$]*\s*(?:->|:|\bwhen\b))/, ["keyword", ""], "@typeReference"],
      [/\((?=[ \t]{0,20}[A-Z])/, "punctuation", "@possibleCast"],
      [/\.(?=[A-Z][\w$]*<)/, "punctuation", "@typeReference"],
      // Exterior.Interior nombre
      [/\.(?=[A-Z][\w$]*(?:\[\]|\.{3})*[ \t]{1,20}(?!instanceof\b)[a-zA-Z_$][\w$]*[ \t]{0,20}(?:=(?!=)|[;:,)(]))/, "punctuation", "@typeReference"],
      { include: "@types" },
      // Nombre declarado: "Tipo nombre ="
      [new RegExp(String.raw`(?<=[\w>\]]\s{1,20})${NOT_TYPE}(?!(?:instanceof|extends|implements|null|this|super|true|false|new)\b)([a-z_$]\w*|[A-Z][A-Z\d_]*)(?=\s*(?:=(?!=)|[;:,)]))`), "variable"],
      [/(\.)(\w+)(?=\s*\()/, ["punctuation", "function"]],
      [/\.(?=new\s)/, "punctuation"],
      [/(\.)(class|this|super|new)\b/, ["punctuation", "language-variable"]],
      [/(\.)(\w+)/, ["punctuation", "object"]],
      [/\w+(?=\s*\.(?!\.))/, { cases: { "@languageVars": "language-variable", "@keywords": "keyword", "@default": "object" } }],
      [/\w+(?=\s*\()/, { cases: { "@languageVars": "language-variable", "@keywords": "keyword", "@storage": "storage", "@default": "function" } }],
      [/non-sealed\b|[a-zA-Z_\xC0-\u{10FFFF}$][\w\xC0-\u{10FFFF}$]*/u, { cases: { "@keywords": "keyword", "@storage": "storage", "@languageVars": "language-variable", "@default": "" } }],
      [/->/, "storage"],
      [/::|[?:]/, "keyword"],
      [/\+\+|--/, "type-operator"],
      [/[=<>!&|+\-*/%^~]+/, "operator"],
      [/[()[\]{},;.]/, "punctuation"],
    ],

    possibleCast: [
      [/[A-Z][\w$]*(?=(?:\.[A-Z][\w$]*){1,6}(?:\[\]){0,6}[ \t]{0,20}\)[ \t]{0,20}[\w$("'~!])/, "class-name"],
      [/\.(?=[A-Z])/, "punctuation"],
      [/[A-Z][\w$]*(?=(?:\[\]){0,6}[ \t]{0,20}\)[ \t]{0,20}[\w$("'~!])/, "class-name", "@pop"],
      [/(?=\S)|$/, "", "@pop"],
    ],
    types: [
      // Tipo<...> nombre   Tipo... nombre   Tipo[] nombre
      [new RegExp(String.raw`([A-Z][\w$]*)(<)(?=${ARGS})`), ["class-name", "punctuation"], "@typeArgs"],
      [new RegExp(String.raw`<(?=[A-Z?@]${ARGS})(?:(?<!\w[ \t]{0,20}<)|(?<=\b(?:public|private|protected|static|final|abstract|default|synchronized)[ \t]{1,20}<))`), "punctuation", "@typeArgs"],
      // Tipo nombre   Exterior.Interior nombre   Exterior.Interior<...>   catch (A | B e)
      [new RegExp(String.raw`[A-Z][\w$]*(?![\w$])(?=(?:\[\]|\.{3})*\s+[a-zA-Z_$][\w$]*\s*(?:[=;:,)({]|$)|(?:\.[A-Z][\w$]*){1,6}(?:<${ARGS}|(?:\[\]|\.{3})*[ \t]{1,20}(?!instanceof\b)[a-zA-Z_$][\w$]*[ \t]{0,20}(?:=(?!=)|[;:,)(]))|[ \t]{0,20}\|[ \t]{0,20}[A-Z](?<=\bcatch[ \t]{0,20}\([\w$.| \t]{1,200}))`), "class-name"],
    ],
    constructType: [
      [new RegExp(String.raw`${IDENTIFIER}(?=[ \t]{0,20}\()`), "java-constructor", "@pop"],
      { include: "@typeReference" },
    ],
    typeReference: [
      { include: "@annotations" },
      [/([A-Za-z_$][\w$]*)([ \t]*)(<)/, ["class-name", "", "punctuation"], ["@pop", "@typeArgs"]],
      [/[A-Z][\w$]*(?=[ \t]{0,20}\.)/, "class-name"],
      [/[a-z_$][\w$]*(?=[ \t]{0,20}\.)/, "object"],
      [/\./, "punctuation"],
      [/[A-Za-z_$][\w$]*/, { cases: { "@keywords": "keyword", "@default": "class-name" } }, "@pop"],
      [/(?=\S)|$/, "", "@pop"],
    ],
    typeArgs: [
      [/>/, "punctuation", "@pop"],
      [/</, "punctuation", "@typeArgs"],
      [/(?:extends|super)\b/, "storage"],
      [/\?/, "storage"],
      { include: "@annotations" },
      [/[a-z_$][\w$]*(?=[ \t]{0,20}\.)/, "object"],
      [/[A-Za-z_$][\w$]*/, "builtin"],
      [/[,.&[\]]/, "punctuation"],
      [/(?=[;(){}])|$/, "", "@pop"],
    ],

    path: [
      [/;/, "punctuation", "@pop"],
      [/$/, "", "@pop"],
      [/\*/, "constant-variable"],
      [/[\w.]+/, "import-path"],
    ],
    // class A<T> extends B<C> implements D, E {
    typeHead: [
      { include: "@comments" },
      [/(?=[{;)])/, "", "@pop"],
      [/\(/, "punctuation", "@parameters"],
      [/(?:extends|implements|permits)\b/, "storage"],
      [/</, "punctuation", "@typeArgs"],
      [/\w+/, "type"],
      [/[,.]/, "punctuation"],
    ],
    parameters: [
      { include: "@comments" },
      [/\)/, "punctuation", "@pop"],
      // Era una llamada o falta cerrar el paréntesis
      [/(?=[;{}])/, "", "@pop"],
      { include: "@annotations" },
      { include: "@types" },
      [/[a-zA-Z_$][\w$]*(?=\s*(?:\[\]\s*)?(?:[,)]|$))/, "parameter"],
      { include: "@expression" },
    ],

    doc: [
      [/\*\//, "comment", "@pop"],
      [/(@param)(\s+)(\S+)/, ["doc-tag", "", "parameter"]],
      [/@(?:author|deprecated|exception|link|return|see|serial|since|throws|version|inheritDoc)\b/, "doc-tag"],
      [/[^*@]+|[*@]/, "comment"],
    ],
    comment,
    string: quoted('"'),
    textBlock: quoted('"""', { multiline: true }),
  },
});
