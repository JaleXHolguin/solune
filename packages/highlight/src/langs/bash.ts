import { defineLanguage, type Rule } from "../define/index.ts";

/** Palabra sin comillas: se corta en espacios, operadores y todo lo que se expande. */
const WORD = /[^\s"'`$\\;|&()<>*?]+/;

/** `${nombre:-valor}`; `base` es el color de los signos y del texto de alrededor. */
const parameter = (
  name: string,
  base: "punctuation" | "string",
  brace: "shell-expansion-brace" | "shell-unquoted-expansion-brace",
): Record<string, Rule[]> => ({
  [name]: [
    [/\}/, brace, "@pop"],
    [/!(?=[a-zA-Z_])/, "operator"],
    [/[#!]?(?:\w+|[@*])|[#@*?]/, "variable", ["@pop", `@${name}Rest`]],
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
    [/\w+/, "variable"],
    [/[^}$"'`\\[\]:/%#=?+^,\w-]+/, base],
  ],
  [`${name}Index`]: [
    [/\]/, base, "@pop"],
    [/$|(?=\})/, "", "@pop"],
    { include: "@expansions" },
    [/\d+/, "number"],
    [/[a-zA-Z_]\w*/, base === "string" ? "shell-quoted-index" : "variable"],
    [/[-+*/%<>=!&|^~?:,]+/, "operator"],
  ],
  [`${name}Word`]: [
    [/\}/, brace, "@pop"],
    [/$/, "", "@pop"],
    ...(base === "string" ? [{ include: "@stringVariables" } as const] : []),
    { include: "@expansions" },
    // ${ENV:-dev}: Shiki pinta las palabras del valor como variables
    [/[\w.-]+/, "variable"],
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
      [/^#!.*/, "comment"],
      { include: "@comments" },
      { include: "@heredocStart" },
      [/(function)(\s+)([\w:.+-]+)(\s*)(\(\s*\))?/, ["storage", "", "function", "", "punctuation"]],
      [/([\w:.+-]+)(\s*)(\(\s*\))/, ["function", "", "punctuation"]],
      [/case\b(?=\s)/, "keyword", "@caseHead"],
      [/(for)([ \t]+)(\(\()/, ["keyword", "", "punctuation"], "@arithmeticFor"],
      [/(for|select)(\s+)([a-zA-Z_]\w*)/, ["keyword", "", "variable"], "@forHead"],
      [/(?:export|local|declare|readonly|typeset)\b(?![\w-])/, "storage", "@declaration"],
      [/alias(?=[\s;|&<>)]|$)/, "shell-alias", "@declaration"],
      [/unset(?=[\s;|&<>)]|$)/, "shell-builtin", "@unsetArgs"],
      { include: "@assignment" },
      [/\(\(/, "punctuation", "@arithmetic"],
      [/\[\[?(?=\s|$)/, "punctuation", "@test"],
      [/(?:return|break|continue)\b(?![\w-])/, "keyword", "@args"],
      [/(?:if|then|else|elif|fi|while|until|do|done|in|esac|time)(?![\w-])/, "keyword"],
      [/!(?=\s)/, "operator"],
      [/\{(?=\s|$)|\}/, "punctuation"],
      [/\(/, "punctuation", "@subshell"],
      { include: "@separators" },
      { include: "@redirects" },
      [/\\$/, "escape"],
      [/(?=\S)/, "", ["@args", "@commandName"]],
    ],
    separators: [
      [/&&/, "punctuation"],
      [/\|[|&]?|&/, "operator"],
      [/;+&?/, "punctuation"],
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
      [/(?<=\s)(?:--?[a-zA-Z][\w-]*|--(?=[\s;|&)]|$))/, "constant"],
      [/(?<=\s)\d+(?=[\s;|&)]|$)/, "number"],
      { include: "@words" },
    ],
    words: [
      { include: "@expansions" },
      [/[*?]/, "operator"],
      [WORD, "string"],
    ],

    unsetArgs: [
      [/(?<=\s)-f(?=[\s;|&)]|$)/, "constant", ["@pop", "@args"]],
      [/([a-zA-Z_]\w*)(\[)(?=[^\]\s]{0,160}\])/, ["shell-unset-variable", "punctuation"], "@parameterIndex"],
      [/[a-zA-Z_]\w*(?=[\s;|&<>)]|$)/, "shell-unset-variable"],
      { include: "@args" },
    ],

    declaration: [
      [/([a-zA-Z_]\w*)(=)(\d+)(?=[\s;|&)]|$)/, ["variable", "operator", "number"]],
      { include: "@assignment" },
      [/(?<=\s)-[a-zA-Z]+/, "constant"],
      [/[a-zA-Z_]\w*(?=[\s;|&)]|$)/, "variable"],
      { include: "@args" },
    ],
    assignment: [
      [/([a-zA-Z_]\w*)(\+?=)(\()/, ["variable", "operator", "punctuation"], "@array"],
      [/([a-zA-Z_]\w*)(\+?=)/, ["variable", "operator"], "@assigned"],
      [/([a-zA-Z_]\w*)(\[)(?=[^\]]*\]\+?=)/, ["variable", "punctuation"], "@index"],
    ],
    index: [
      [/(\])(\+?=)/, ["punctuation", "operator"], ["@pop", "@assigned"]],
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
      [/\)/, "punctuation", "@pop"],
      // Clave de un array asociativo: ([rojo]=...)
      [/(\[)([^\]\s$]{1,100})(\])(=)/, ["punctuation", "attribute", "punctuation", "operator"]],
      [/\d+(?:\.\d+)*(?=[\s)]|$)/, "number"],
      { include: "@words" },
    ],

    forHead: [
      [/in\b/, "keyword", ["@pop", "@args"]],
      [/(?=[;\S])|$/, "", "@pop"],
    ],
    caseHead: [
      [/in\b(?=\s|$)/, "keyword", ["@pop", "@caseBody"]],
      { include: "@words" },
      [/$|(?=;)/, "", "@pop"],
    ],
    caseBody: [
      { include: "@comments" },
      [/esac\b/, "keyword", "@pop"],
      [/\)/, "operator", "@caseClause"],
      [/[|(]/, "operator"],
      { include: "@expansions" },
      [/[*?]/, "operator"],
      [WORD, "regex"],
    ],
    caseClause: [
      [/;;&?|;&/, "punctuation", "@pop"],
      [/(?=esac\b)/, "", "@pop"],
      { include: "@root" },
    ],

    test: [
      [/\]\]?(?=[\s;|&)]|$)/, "punctuation", "@pop"],
      [/$(?<!\\|&&\s*|\|\|\s*)/, "", "@pop"],
      [/\\$/, "escape"],
      [/=~/, "operator", "@testRegexStart"],
      [/(?<=\s)-[a-zA-Z]+(?=\s)|[=!]=|&&|\|\||[=<>!]/, "operator"],
      [/(?<=\s)\d+(?=\s)/, "number"],
      [/[()]/, "punctuation"],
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
    arithmeticFor: [[/;/, "punctuation"], { include: "@arithmetic" }],
    arithmetic: [
      [/\)\)/, "punctuation", "@pop"],
      [/\(/, "punctuation", "@arithmeticGroup"],
      { include: "@expansions" },
      [/0[xX][\da-fA-F]+|\d+(?:#\w+)?/, "number"],
      [/[a-zA-Z_]\w*/, "variable"],
      [/[-+*/%<>=!&|^~?:,]+/, "operator"],
      [/[[\]]/, "punctuation"],
      [/(?=[;)])/, "", "@pop"],
    ],
    arithmeticGroup: [[/\)/, "punctuation", "@pop"], { include: "@arithmetic" }],
    subshell: [[/\)/, "punctuation", "@pop"], { include: "@root" }],
    backticks: [[/`/, "string-punctuation", "@pop"], { include: "@root" }],

    redirects: [
      [/&>>?|\d*(?:>>|>\||[<>]&?)(?!\()(?:\d+|-)?(?=[\s"'$/&;|)\w.~]|$)/, "shell-redirect"],
      [/[<>]\(/, "punctuation", "@subshell"],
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
      [/[^$\\`]+|[$\\`]/, "string"],
    ],
    rawHeredoc: [["^\\s*$1$", "string-punctuation", "@pop"], [/.+/, "string"]],

    comments: [[/(?<=^|[\s;(])#.*/, "comment"]],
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
      [/\$\(\(/, "punctuation", "@arithmetic"],
      [/\$\(/, "punctuation", "@subshell"],
      [/(\$)(\{)/, ["punctuation", "shell-unquoted-expansion-brace"], "@parameter"],
      { include: "@simpleVariables" },
    ],
    simpleVariables: [
      [/\$[a-zA-Z_]\w*/, "variable"],
      [/\$[\d@*]/, "parameter"],
      [/\$[#?$!-]/, "language-variable"],
    ],
    ...parameter("parameter", "punctuation", "shell-unquoted-expansion-brace"),

    // Los strings de shell pueden ocupar varias líneas
    dstring: [
      [/\\(?:["$`\\]|$)/, "escape"],
      [/"/, "string-punctuation", "@pop"],
      { include: "@stringVariables" },
      [/`/, "string-punctuation", "@backticks"],
      [/[^"$\\`]+|[$\\]/, "string"],
    ],
    // Las llaves de una expansión tienen su propio estilo dentro de comillas.
    stringVariables: [
      [/\$\(\(/, "string", "@arithmetic"],
      [/\$\(/, "string", "@stringSubshell"],
      [/(\$)(\{)/, ["string", "shell-expansion-brace"], "@stringParameter"],
      { include: "@simpleVariables" },
    ],
    stringSubshell: [[/\)/, "string", "@pop"], { include: "@root" }],
    ...parameter("stringParameter", "string", "shell-expansion-brace"),
    sstring: [[/'/, "string-punctuation", "@pop"], [/[^']+/, "string"]],
    // $'\n\t': los escapes de C sí cuentan
    ansiString: [[/'/, "string-punctuation", "@pop"], [/\\(?:x[\da-fA-F]{1,2}|u[\da-fA-F]{1,8}|[0-7]{1,3}|c.|.)/, "escape"], [/[^'\\]+/, "string"]],
  },
});
