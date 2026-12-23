import { defineLanguage } from "../define/index.ts";
import { NUMBER } from "./shared.ts";

const TYPE = /(?:u?int|bytes)\d*\b|(?:address|bool|string|byte|u?fixed[\dx]*)\b/;

export default defineLanguage({
  name: "solidity",
  aliases: ["sol"],
  words: {
    keywords: ["pragma", "import", "return", "returns", "if", "else", "for", "while", "do", "break",
      "continue", "emit", "revert", "require", "assert", "try", "catch", "unchecked", "assembly", "new", "delete",
      "using", "throw", "switch", "case", "default", "leave"],
    storage: ["contract", "interface", "library", "abstract", "function", "modifier", "event", "error", "struct",
      "enum", "mapping", "constructor", "public", "private", "internal", "external", "pure", "view", "payable",
      "virtual", "override", "constant", "immutable", "memory", "storage", "calldata", "indexed", "anonymous", "is",
      "let", "transient"],
    constants: ["true", "false"],
    units: ["wei", "gwei", "ether", "finney", "szabo", "seconds", "minutes", "hours", "days", "weeks", "years"],
    languageVars: ["this", "super", "msg", "block", "tx", "now", "abi", "type", "blockhash", "gasleft"],
    builtins: ["addmod", "mulmod", "keccak256", "sha256", "sha3", "ripemd160", "ecrecover"],
  },
  states: {
    root: [
      [/\/\/\//, "plain-comment", "@lineDoc"],
      [/\/\/.*/, "plain-comment"],
      [/\/\*\*(?!\/)/, "plain-comment", "@doc"],
      [/\/\*/, "plain-comment", "@comment"],
      [/(pragma)(\s+)(\w+)(\s+)([^;\n]*)/, ["keyword", "", "plain-tag", "", "plain-constant"]],
      [/(?:hex|unicode)?"/, "string", "@dstring"],
      [/(?:hex|unicode)?'/, "string", "@sstring"],
      [NUMBER, "number"],
      [/(import)(\s*)(\{)/, ["keyword", "", "punctuation"], "@importNames"],
      [/(event)(\s+)(\w+)(\s*)(\()/, ["storage", "", "plain-type", "", "punctuation"], "@params"],
      [/(enum)(\s+)(\w+)(\s*)(\{)/, ["storage", "", "plain-type", "", "punctuation"], "@enumBody"],
      [/(contract|interface|library|struct|enum|event|error)(\s+)(\w+)/, ["storage", "", "plain-type"]],
      [/(is)(\s+)/, ["storage", ""], "@inherits"],
      // Tras los parámetros van los modificadores: onlyOwner, returns (...)
      [/(function|modifier)(\s+)(\w+)(\s*)(\()/, ["storage", "", "function-name", "", "punctuation"], ["@signature", "@params"]],
      [/(constructor)(\s*)(\()/, ["storage", "", "punctuation"], ["@signature", "@params"]],
      [/(?:fallback|receive)(?=\s*\()/, "function-name"],
      [/msg\.sender\b/, "language-variable"],
      [/(using)(\s+)(\w+)/, ["keyword", "", "plain-type"]],
      [/from(?=\s*["'])/, "keyword"],
      [/assembly(?=\s*\()/, "function-name"],
      [TYPE, "builtin"],
      [/_(?=\s*;)/, "constant"],
      [/[a-zA-Z_$]\w*(?=\s*\()/, { cases: { "@keywords": "keyword", "@storage": "storage", "@builtins": "library-function", "@languageVars": "language-variable", "@default": "function-name" } }],
      [/[a-zA-Z_$]\w*/, { cases: { "@keywords": "keyword", "@storage": "storage", "@constants": "constant", "@units": "language-constant", "@languageVars": "language-variable", "@default": "" } }],
      [/\./, "accessor"],
      [/[{}()[\];,]/, "punctuation"],
      [/=>|:=|[-+*/%]?=(?!=)|\+\+|--|\*\*|[-+*/%](?!=)/, "operator"],
      [/[-+*/%^~&|!<>=?:]+/, "type-operator"],
    ],
    // contract A is B, C {
    inherits: [
      [/(?=\{)/, "", "@pop"],
      [/\w+/, "plain-type"],
      [/\(/, "punctuation", "@arguments"],
      [/,/, ""],
    ],
    arguments: [[/\)/, "punctuation", "@pop"], { include: "@root" }],
    importNames: [[/\}/, "punctuation", "@pop"], [/as\b/, "keyword"], [/\w+/, "type"], [/,/, "punctuation"]],
    enumBody: [[/\}/, "punctuation", "@pop"], { include: "@comments" }, [/\w+/, "constant-variable"], [/,/, "punctuation"]],
    signature: [
      [/(?=[{;])/, "", "@pop"],
      { include: "@comments" },
      [/(returns)(\s*)(\()/, ["keyword", "", "punctuation"], "@params"],
      [/(\w+)(\s*)(\()/, [{ cases: { "@storage": "storage-type", "@default": "function-name" } }, "", "punctuation"], "@modifierArgs"],
      [/\w+/, { cases: { "@storage": "storage-type", "@default": "function-name" } }],
      [/[,.]/, "punctuation"],
    ],
    // onlyRole(getRoleAdmin(role)): Shiki pinta todos los nombres como el modificador
    modifierArgs: [
      [/\)/, "punctuation", "@pop"],
      [/\(/, "punctuation", "@modifierArgs"],
      { include: "@comments" },
      [/"/, "string", "@dstring"],
      [NUMBER, "number"],
      [/\w+/, { cases: { "@languageVars": "language-variable", "@default": "function-name" } }],
      [/[,.]/, "punctuation"],
    ],
    // (address to, uint256 amount)
    params: [
      [/\)/, "punctuation", "@pop"],
      // Sin ) de cierre: el cuerpo { cierra los parámetros
      [/(?=\{)/, "", "@pop"],
      [/\(/, "punctuation", "@params"],
      { include: "@comments" },
      [TYPE, "builtin"],
      // Los tipos propios llevan el color de storage en Shiki
      [/[a-zA-Z_$][\w$]*(?![\w$])(?=\s*(?:\[[^\]\n]*\]\s*)*[a-zA-Z_$])/, "storage-type"],
      [/[a-zA-Z_$]\w*(?=\s*(?:[,)]|$))/, { cases: { "@storage": "storage", "@default": "parameter" } }],
      [/[a-zA-Z_$]\w*/, { cases: { "@storage": "storage", "@default": "" } }],
      [/\./, "accessor"],
      [/[[\],]/, "punctuation"],
      [/=>/, "operator"],
    ],
    comments: [[/\/\/.*/, "plain-comment"], [/\/\*/, "plain-comment", "@comment"]],
    // Los comentarios van como plain-comment: night-owl-light los pinta como los de #
    comment: [[/\*\//, "plain-comment", "@pop"], [/[^*]+|\*/, "plain-comment"]],
    // NatSpec: /** @param nombre ... */ y ///
    doc: [
      [/\*\//, "plain-comment", "@pop"],
      { include: "@natspec" },
      [/[^*@]+|[*@]/, "plain-comment"],
    ],
    lineDoc: [[/$/, "", "@pop"], { include: "@natspec" }, [/[^@\n]+|@/, "plain-comment"]],
    natspec: [
      [/(@(?:param|return))(\s+)(\w+)/, ["doc-tag", "", "variable"]],
      [/@\w+(?::\w+)?/, "doc-tag"],
    ],
    dstring: [[/\\./, "string"], [/"/, "string", "@pop"], [/[^"\\]+/, "string"], [/$/, "", "@pop"]],
    sstring: [[/\\./, "string"], [/'/, "string", "@pop"], [/[^'\\]+/, "string"], [/$/, "", "@pop"]],
  },
});
