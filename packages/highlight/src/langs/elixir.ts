import { defineLanguage, type Rule } from "../define/index.ts";

const NAME = "[a-z_][\\w]*[?!]?";

const escapes: Rule[] = [[/\\(?:x\{[\da-fA-F]+\}|u\{[\da-fA-F]+\}|u[\da-fA-F]{4}|.)/, "escape"]];
const interpolation: Rule = [/#\{/, "interpolation", "@interpolated"];

/** String con interpolación que se cierra con `close`. */
const quoted = (close: string, multiline = false): Rule[] => [
  ...escapes,
  interpolation,
  [new RegExp(close), "string", "@pop"],
  ...(multiline ? [] : [[/$/, "", "@pop"] as Rule]),
  [/[^\\#"']+|./, "string"],
];

/** Sigilo ~r/…/  ~s(…)  ~w[…]: hasta el cierre y sus modificadores. */
const sigil = (close: string): Rule[] => [
  ...escapes,
  interpolation,
  [new RegExp(`${close}[a-zA-Z]*`), "string", "@pop"],
  [/[^\\#)\]}>|/"']+|./, "string"],
];

export default defineLanguage({
  name: "elixir",
  aliases: ["ex", "exs"],
  words: {
    keywords: ["def", "defp", "defmodule", "defmacro", "defmacrop", "defguard", "defguardp", "defstruct",
      "defprotocol", "defimpl", "defdelegate", "defexception", "defoverridable", "do", "end", "else", "after",
      "rescue", "catch", "case", "cond", "if", "unless", "fn", "for", "with", "receive", "try", "raise", "reraise",
      "throw", "use", "alias", "import", "require"],
    operators: ["when", "and", "or", "not", "in"],
    constants: ["true", "false", "nil"],
    languageVars: ["__MODULE__", "__DIR__", "__ENV__", "__CALLER__", "__STACKTRACE__"],
  },
  states: {
    root: [
      [/#.*/, "comment"],
      // La documentación cuenta como comentario: @doc """ … """
      [/@(?:module|type)?doc\s+"""/, "comment", "@docBlock"],
      [/@(?:module|type)?doc\s+~[sS]"""/, "comment", "@docBlock"],
      [/@(?:module|type)?doc\s+(?:"(?:[^"\\]|\\.)*"|false\b)/, "comment"],
      { include: "@expression" },
    ],
    expression: [
      [/"""/, "string", "@heredoc"],
      [/'''/, "string", "@charHeredoc"],
      [/"/, "string", "@double"],
      [/'/, "string", "@single"],
      // Sigilos. ~H es una plantilla HEEx de Phoenix: se resalta como HTML
      [/~H"""/, "", "@heex"],
      [/~[a-zA-Z]"""/, "string", "@heredoc"],
      [/~[a-zA-Z]\//, "string", "@sigilSlash"],
      [/~[a-zA-Z]\|/, "string", "@sigilPipe"],
      [/~[a-zA-Z]"/, "string", "@sigilDouble"],
      [/~[a-zA-Z]'/, "string", "@sigilSingle"],
      [/~[a-zA-Z]\(/, "string", "@sigilParen"],
      [/~[a-zA-Z]\[/, "string", "@sigilBracket"],
      [/~[a-zA-Z]\{/, "string", "@sigilBrace"],
      [/~[a-zA-Z]</, "string", "@sigilAngle"],
      // Átomos y claves: :ok   :"con espacios"   clave:
      [/:"(?:[^"\\]|\\.)*"/, "atom"],
      [/(?<![:\w])(:)([a-zA-Z_][\w@]*[?!]?|<<>>|[-+*/<>=!|&.^~]+)/, ["atom-punctuation", "atom"]],
      [/([a-zA-Z_][\w]*[?!]?)(:)(?!:)/, ["atom-key", "atom-punctuation"]],
      [/\?(?:\\.|[^\s\\])/, "number"],
      [/0x[\da-fA-F_]+|0o[0-7_]+|0b[01_]+|\d[\d_]*(?:\.\d[\d_]*)?(?:[eE][+-]?\d+)?/, "number"],
      [/@[a-z_]\w*/, "variable"],
      [/&\d*/, "variable"],
      [/(?<!\.)__\w+__/, "language-variable"],
      // Variable fijada: ^valor
      [/(\^)([a-z_]\w*)/, ["variable", "variable"]],
      // Función sin paréntesis al final de una tubería: |> to_string
      [new RegExp(`(?<=\\|>\\s{0,20})${NAME}(?![\\w?!]|\\s{0,20}[(.])`, "u"), "function"],
      // _ y _ignorada
      [/_\w*(?!\w|\s{0,20}\()/, "comment"],
      [/[A-Z][\w]*/, "type"],
      // def nombre
      [new RegExp(`(def(?:p|macrop?|guardp?|delegate)?)(\\s+)(${NAME})`, "u"), ["keyword", "", "function"]],
      [new RegExp(`${NAME}(?=\\s{0,20}\\()`, "u"), { cases: { "@keywords": "keyword", "@operators": "type-operator", "@constants": "language-variable", "@default": "function" } }],
      [/[a-z_]\w*[?!]?\.(?=\s*\()/, "function"],
      [new RegExp(NAME, "u"), {
        cases: {
          "@keywords": "keyword", "@operators": "type-operator", "@constants": "language-variable",
          "@languageVars": "language-variable", "@default": "",
        },
      }],
      [/::|->|<-|\\\\/, "type-operator"],
      [/\|>|<>|=>|\+\+|--|\.\./, "operator"],
      [/[-+*/=<>!&|^~]+/, "operator"],
      [/[{}()[\],.;]/, "punctuation"],
      [/%/, ""],
    ],
    interpolated: [
      [/\}/, "interpolation", "@pop"],
      [/\{/, "", "@braces"],
      { include: "@expression" },
    ],
    braces: [[/\}/, "", "@pop"], [/\{/, "", "@braces"], { include: "@expression" }],
    docBlock: [[/^\s*"""/, "comment", "@pop"], [/.+/, "comment"]],
    heex: [
      [/"""/, "", "@pop"],
      [/(<\/?)([a-zA-Z][\w-]*)/, ["tag-punctuation", "tag"], "@heexTag"],
      [/[^"<]+|["<]/, ""],
    ],
    heexTag: [
      [/\/?>/, "tag-punctuation", "@pop"],
      [/(?=""")/, "", "@pop"],
      [/[:@]?[a-zA-Z][\w:.-]*/, "attribute"],
      [/\{[^}\n]*\}|"[^"\n]*"/, "attribute-value"],
      [/[^/>"{:@a-zA-Z]+|./, ""],
    ],
    heredoc: quoted('"""', true),
    charHeredoc: quoted("'''", true),
    double: quoted('"', true),
    single: quoted("'", true),
    sigilSlash: sigil("\\/"),
    sigilPipe: sigil("\\|"),
    sigilDouble: sigil('"'),
    sigilSingle: sigil("'"),
    sigilParen: sigil("\\)"),
    sigilBracket: sigil("\\]"),
    sigilBrace: sigil("\\}"),
    sigilAngle: sigil(">"),
  },
});
