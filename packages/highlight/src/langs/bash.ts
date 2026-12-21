import { defineLanguage, type Rule } from "../define/index.ts";

/** Palabra sin comillas: se corta en espacios, operadores y todo lo que se expande. */
const WORD = /[^\s"'`$\\;|&()<>*?]+/;

/** `${nombre:-valor}`; `base` es el color de los signos y del texto de alrededor. */
/** Muchos temas pintan distinto las variables que están dentro de un string. */
const variableToken = (base: string) => (base === "string" ? "shell-string-variable" : "shell-variable");

const parameter = (
  name: string,
  base: "sign" | "string",
  brace: "shell-expansion-brace" | "shell-unquoted-expansion-brace",
): Record<string, Rule[]> => ({
  [name]: [
    [/\}/, brace, "@pop"],
    [/!(?=[a-zA-Z_])/, "operator"],
    [/[#!]?(?:\w+|[@*])|[#@*?]/, variableToken(base), ["@pop", `@${name}Rest`]],
    [/$|(?=.)/, "", ["@pop", `@${name}Rest`]],
  ],
  [`${name}Rest`]: [
    // Sin cerrar en su línea: no contamina las siguientes
    [/$/, "", "@pop"],
    [/\}/, brace, "@pop"],
    [/(\[)([@*])(\])/, [base, "operator", base]],
    [/\[/, base, `@${name}Index`],
    ...(base === "string" ? [{ include: "@stringVariables" } as const] : []),
    { include: "@expansions" },
    [/:?[-=?+]/, "operator", ["@pop", `@${name}Word`]],
    [/##?|%%?/, "operator", ["@pop", `@${name}Pattern`]],
    [/\/\/?|:|\^\^?|,,?/, "operator"],
    [/\d+(?!\w)/, "number"],
    [/\w+/, variableToken(base)],
    [/[^}$"'`\\[\]:/%#=?+^,\w-]+/, base],
  ],
  [`${name}Index`]: [
    [/\]/, base, "@pop"],
    [/$|(?=\})/, "", "@pop"],
    { include: "@expansions" },
    [/\d+/, "number"],
    [/[a-zA-Z_]\w*/, base === "string" ? "shell-quoted-index" : "shell-variable"],
    [/[-+*/%<>=!&|^~?:,]+/, "operator"],
  ],
  [`${name}Word`]: [
    [/\}/, brace, "@pop"],
    [/$/, "", "@pop"],
    ...(base === "string" ? [{ include: "@stringVariables" } as const] : []),
    { include: "@expansions" },
    // ${ENV:-dev}: Shiki pinta las palabras del valor como variables
    [/[\w.-]+/, variableToken(base)],
    [/\//, "operator"],
    [/[^}$"'\\\x60\w./-]+/, "string"],
  ],
  [`${name}Pattern`]: [
    [/\}/, brace, "@pop"],
    [/$/, "", "@pop"],
    ...(base === "string" ? [{ include: "@stringVariables" } as const] : []),
    { include: "@expansions" },
    [/[^}$"'\\\x60]+/, "regex"],
  ],
});

export default defineLanguage({
  name: "bash",
  aliases: ["sh", "shell", "zsh", "shellscript"],
  words: {
    keywords: ["if", "then", "else", "elif", "fi", "for", "while", "until", "do", "done", "select", "in", "esac",
      "return", "break", "continue", "time"],
    modifiers: ["export", "local", "declare", "readonly", "typeset"],
    commands: [":", "bg", "bind", "builtin", "caller", "cd", "command", "dirs", "disown",
      "echo", "enable", "eval", "exec", "exit", "false", "fc", "fg", "getopts", "hash", "help", "history", "jobs",
      "kill", "let", "logout", "popd", "printf", "pushd", "pwd", "read", "set", "shift", "source", "suspend",
      "test", "times", "trap", "true", "type", "ulimit", "umask", "unalias", "unset", "wait"],
  },
  states: {
    root: [
      [/^#!.*/, "plain-comment"],
      { include: "@comments" },
      { include: "@heredocStart" },
      [/(function)(\s+)([\w:.+-]+)(\s*)(\(\s*\))?/, ["storage", "", "function-name", "", "sign"]],
      [/([\w:.+-]+)(\s*)(\(\s*\))/, ["function-name", "", "sign"]],
      [/case\b(?=\s)/, "flow-keyword", "@caseHead"],
      [/(for)([ \t]+)(\(\()/, ["flow-keyword", "", "sign"], "@arithmeticFor"],
      [/(for|select)(\s+)([a-zA-Z_]\w*)/, ["flow-keyword", "", "shell-variable"], "@forHead"],
      [/(?:export|local|declare|readonly|typeset)\b(?![\w-])/, "modifier", "@declaration"],
      [/alias(?=[\s;|&<>)]|$)/, "shell-alias", "@declaration"],
      [/unset(?=[\s;|&<>)]|$)/, "shell-builtin", "@unsetArgs"],
      { include: "@assignment" },
      [/\(\(/, "sign", "@arithmetic"],
      [/\[\[?(?=\s|$)/, "sign", "@test"],
      [/(?:return|break|continue)\b(?![\w-])/, "flow-keyword", "@args"],
      [/(?:if|then|else|elif|fi|while|until|do|done|in|esac|time)(?![\w-])/, "flow-keyword"],
      [/!(?=\s)/, "operator"],
      [/\{(?=\s|$)|\}/, "sign"],
      [/\(/, "sign", "@subshell"],
      { include: "@separators" },
      { include: "@redirects" },
      [/\\$/, "escape"],
      [/(?=\S)/, "", ["@args", "@commandName"]],
    ],
    separators: [
      [/&&/, "sign"],
      [/\|[|&]?|&/, "operator"],
      [/;+&?/, "sign"],
    ],

    // Nombre del comando: puede mezclar texto y variables
    commandName: [
      [/[\w:.+-]+(?=[\s;|&)<>]|$)|:(?=\s)/, { cases: { "@commands": "shell-builtin", "@default": "function" } }, "@pop"],
      [/(?=[\s;|&)<>])|$/, "", "@pop"],
      { include: "@expansions" },
      [WORD, "function"],
      [/./, "function"],
    ],
    args: [
      { include: "@heredocStart" },
      [/$(?<!\\)/, "", "@pop"],
      [/\\$/, "escape"],
      { include: "@comments" },
      { include: "@redirects" },
      [/(?=[;|&)])/, "", "@pop"],
      [/(?<=\s)(?:--?[a-zA-Z][\w-]*|--(?=[\s;|&)]|$))/, "enum-value"],
      [/(?<=\s)\d+(?=[\s;|&)]|$)/, "number"],
      { include: "@words" },
    ],
    words: [
      { include: "@expansions" },
      [/[*?]/, "operator"],
      [WORD, "shell-unset-variable"],
    ],

    unsetArgs: [
      [/(?<=\s)-f(?=[\s;|&)]|$)/, "constant", ["@pop", "@args"]],
      [/([a-zA-Z_]\w*)(\[)(?=[^\]\s]{0,160}\])/, ["shell-unset-variable", "sign"], "@parameterIndex"],
      [/[a-zA-Z_]\w*(?=[\s;|&<>)]|$)/, "shell-unset-variable"],
      { include: "@args" },
    ],

    declaration: [
      [/([a-zA-Z_]\w*)(=)(\d+)(?=[\s;|&)]|$)/, ["shell-variable", "operator", "number"]],
      { include: "@assignment" },
      [/(?<=\s)-[a-zA-Z]+/, "constant"],
      [/[a-zA-Z_]\w*(?=[\s;|&)]|$)/, "shell-variable"],
      { include: "@args" },
    ],
    assignment: [
      [/([a-zA-Z_]\w*)(\+?=)(\()/, ["shell-variable", "operator", "sign"], "@array"],
      [/([a-zA-Z_]\w*)(\+?=)/, ["shell-variable", "operator"], "@assigned"],
      [/([a-zA-Z_]\w*)(\[)(?=[^\]]*\]\+?=)/, ["shell-variable", "sign"], "@index"],
    ],
    index: [
      [/(\])(\+?=)/, ["sign", "operator"], ["@pop", "@assigned"]],
      { include: "@expansions" },
      [/[^\]$"'`]+/, "string"],
      [/$/, "", "@pop"],
    ],
    assigned: [
      [/(?=[\s;|&)])|$/, "", "@pop"],
      { include: "@words" },
    ],
    array: [
      { include: "@comments" },
      [/\)/, "sign", "@pop"],
      // Clave de un array asociativo: ([rojo]=...)
      [/(\[)([^\]\s$]{1,100})(\])(=)/, ["sign", "attribute", "sign", "operator"]],
      [/\d+(?:\.\d+)*(?=[\s)]|$)/, "number"],
      { include: "@words" },
    ],

    forHead: [
      [/in\b/, "flow-keyword", ["@pop", "@args"]],
      [/(?=[;\S])|$/, "", "@pop"],
    ],
    caseHead: [
      [/in\b(?=\s|$)/, "flow-keyword", ["@pop", "@caseBody"]],
      { include: "@words" },
      [/$|(?=;)/, "", "@pop"],
    ],
    caseBody: [
      { include: "@comments" },
      [/esac\b/, "flow-keyword", "@pop"],
      [/\)/, "operator", "@caseClause"],
      [/[|(]/, "operator"],
      { include: "@expansions" },
      [/[*?]/, "operator"],
      [WORD, "regex"],
    ],
    caseClause: [
      [/;;&?|;&/, "sign", "@pop"],
      [/(?=esac\b)/, "", "@pop"],
      { include: "@root" },
    ],

    test: [
      [/\]\]?(?=[\s;|&)]|$)/, "sign", "@pop"],
      [/$(?<!\\|&&\s*|\|\|\s*)/, "", "@pop"],
      [/\\$/, "escape"],
      [/=~/, "operator", "@testRegexStart"],
      [/(?<=\s)-[a-zA-Z]+(?=\s)|[=!]=|&&|\|\||[=<>!]/, "operator"],
      [/(?<=\s)\d+(?=\s)/, "number"],
      [/[()]/, "sign"],
      { include: "@expansions" },
      [/[*?]/, "operator"],
      [/[^\s"'`$\\()*?\]=]+|\]/, ""],
    ],
    testRegexStart: [
      [/$|(?=\]\])/, "", "@pop"],
      [/(?=\S)/, "", ["@pop", "@testRegex"]],
    ],
    testRegex: [
      [/(?=\s|\]\])|$/, "", "@pop"],
      [/\$(?=\s|$)/, "regex"],
      { include: "@expansions" },
      [/[^\s"'$\x60\\]+/, "regex"],
    ],
    arithmeticFor: [[/;/, "sign"], { include: "@arithmetic" }],
    arithmetic: [
      [/\)\)/, "sign", "@pop"],
      [/\(/, "sign", "@arithmeticGroup"],
      { include: "@expansions" },
      [/0[xX][\da-fA-F]+|\d+(?:#\w+)?/, "number"],
      [/[a-zA-Z_]\w*/, "shell-variable"],
      [/[-+*/%<>=!&|^~?:,]+/, "operator"],
      [/[[\]]/, "sign"],
      [/(?=[;)])/, "", "@pop"],
    ],
    arithmeticGroup: [[/\)/, "sign", "@pop"], { include: "@arithmetic" }],
    subshell: [[/\)/, "sign", "@pop"], { include: "@root" }],
    backticks: [[/`/, "string-punctuation", "@pop"], { include: "@root" }],

    redirects: [
      [/&>>?|\d*(?:>>|>\||[<>]&?)(?!\()(?:\d+|-)?(?=[\s"'$/&;|)\w.~]|$)/, "shell-redirect"],
      [/[<>]\(/, "sign", "@subshell"],
    ],
    // El cuerpo empieza en la línea siguiente: al final de esta se mira atrás para saber el cierre
    heredocStart: [
      [/(<<-?)(\s*)(["']?\w+["']?)/, ["operator", "", "string-punctuation"]],
      [/<<</, "operator"],
      [/$(?<=(?<!<)<<-?\s*["'](\w+)["'].*)/, "", ["@pop", "@rawHeredoc.$1"]],
      [/$(?<=(?<!<)<<-?\s*(\w+)(?!\w).*)/, "", ["@pop", "@heredoc.$1"]],
    ],
    heredoc: [
      ["^\\s*$1$", "string-punctuation", "@pop"],
      { include: "@stringVariables" },
      [/\\./, "escape"],
      [/[^$\\`]+|[$\\`]/, "shell-unset-variable"],
    ],
    rawHeredoc: [["^\\s*$1$", "string-punctuation", "@pop"], [/.+/, "shell-unset-variable"]],

    comments: [[/(?<=^|[\s;(])#.*/, "plain-comment"]],
    expansions: [
      [/\\./, "escape"],
      [/"/, "string-punctuation", "@dstring"],
      [/\$'/, "string-punctuation", "@ansiString"],
      [/'/, "string-punctuation", "@sstring"],
      [/`/, "string-punctuation", "@backticks"],
      { include: "@variables" },
      [/\$/, ""],
    ],
    variables: [
      [/\$\(\(/, "sign", "@arithmetic"],
      [/\$\(/, "sign", "@subshell"],
      [/(\$)(\{)/, ["sign", "shell-unquoted-expansion-brace"], "@parameter"],
      { include: "@simpleVariables" },
    ],
    simpleVariables: [
      [/\$[a-zA-Z_]\w*/, "shell-variable"],
      [/\$[\d@*]/, "parameter"],
      [/\$[#?$!-]/, "language-variable"],
    ],
    ...parameter("parameter", "sign", "shell-unquoted-expansion-brace"),

    // Los strings de shell pueden ocupar varias líneas
    dstring: [
      [/\\(?:["$`\\]|$)/, "escape"],
      [/"/, "string-punctuation", "@pop"],
      { include: "@stringVariables" },
      [/`/, "string-punctuation", "@backticks"],
      [/[^"$\\`]+|[$\\]/, "shell-quoted-index"],
    ],
    // Las llaves de una expansión tienen su propio estilo dentro de comillas.
    stringVariables: [
      [/\$\(\(/, "sign", "@arithmetic"],
      [/\$\(/, "string", "@stringSubshell"],
      [/(\$)(\{)/, ["shell-expansion-brace", "shell-expansion-brace"], "@stringParameter"],
      [/\$[a-zA-Z_]\w*/, "shell-string-variable"],
      { include: "@simpleVariables" },
    ],
    stringSubshell: [[/\)/, "string", "@pop"], { include: "@root" }],
    ...parameter("stringParameter", "string", "shell-expansion-brace"),
    sstring: [[/'/, "string-punctuation", "@pop"], [/[^']+/, "shell-quoted-index"]],
    // $'\n\t': los escapes de C sí cuentan
    ansiString: [[/'/, "string-punctuation", "@pop"], [/\\(?:x[\da-fA-F]{1,2}|u[\da-fA-F]{1,8}|[0-7]{1,3}|c.|.)/, "escape"], [/[^'\\]+/, "string"]],
  },
});
