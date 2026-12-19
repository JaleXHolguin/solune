import { defineLanguage, type Rule } from "../define/index.ts";

/** $x, ${x}, $env:PATH, $true. Lo usan el código y los strings con comillas dobles. */
const variables: Rule[] = [
  [/(\$)(true|false|null)\b/, ["constant", "language-variable"]],
  [/\$(?:PS\w+|(?:_|this|args|input|Matches|LASTEXITCODE|MyInvocation|Host|HOME|PID|PWD|PROFILE|ErrorActionPreference)\b|[$?^])/, "constant-variable"],
  [/(\$)(script|global|local|private|using|env|function|variable)(:)(\w+)/, ["variable", "storage", "variable", "variable"]],
  [/\$\{[^}]*\}?/, "variable"],
  [/\$\w+/, "variable"],
];
const VERBS = "Add|Clear|Close|Compare|Connect|Convert|ConvertFrom|ConvertTo|Copy|Disable|Disconnect|Enable|Enter|Exit|Expand|Export|Find|ForEach|Format|Get|Group|Import|Install|Invoke|Join|Measure|Move|New|Out|Pop|Push|Read|Receive|Register|Remove|Rename|Reset|Resolve|Restart|Resume|Save|Select|Send|Set|Show|Sort|Split|Start|Stop|Suspend|Tee|Test|Trace|Unblock|Uninstall|Unregister|Update|Use|Wait|Where|Write";

export default defineLanguage({
  name: "powershell",
  aliases: ["ps1", "ps", "pwsh"],
  ignoreCase: true,
  words: {
    keywords: ["if", "else", "elseif", "foreach", "for", "while", "do", "until", "switch", "return", "break", "continue", "exit",
      "try", "catch", "finally", "throw", "trap", "in", "param", "begin", "process", "end", "dynamicparam", "default", "data", "where", "using"],
    storage: ["function", "filter", "class", "enum", "workflow", "configuration", "hidden", "static"],
  },
  states: {
    root: [
      [/<#/, "comment", "@comment"],
      // #Requires -Version 7 -Modules Az
      [/^(#)(requires)\b/, ["keyword", "keyword"], "@requires"],
      [/#.*/, "comment"],
      { include: "@strings" },
      [/(function|filter|workflow)(\s+)((?:script:|global:)?[\w:-]+)/, ["storage", "", "function"]],
      [/(class|enum)(\s+)(\w+)/, ["storage", "", "function"]],
      [/\[(?=(?:Parameter|CmdletBinding|Alias|Validate\w+|AllowNull|AllowEmpty\w+|OutputType|Diagnostics\.\w+|SuppressMessage\w*|DllImport|ArgumentCompleter|Supports\w+)\s*\()/, "punctuation", "@attribute"],
      // [tipo]
      [/(\[)([A-Za-z_][\w.]*)(?=[\]\[,(])(?<!\$\w+\[[\w.]*)/, ["punctuation", "storage"]],
      ...variables,
      [/(?<=[\w)\]}])(?<!(?:^|\s)-?[A-Za-z][\w.]*)(\.)([A-Za-z_][\w.]*)/, ["member", "member"]],
      [/(::)([A-Za-z_]\w*)/, ["punctuation", ""]],
      [/(@)([A-Za-z_]\w*)/, ["variable", "variable"]],
      [/@(?=[({])/, "storage"],
      [/\$(?=\()/, "storage"],
      // Claves de una tabla: @{ Nombre = 1 }
      [/(?<=(?:^|[{;])\s{0,20})[A-Za-z_]\w*(?=\s*=)/, "variable"],
      [/-(?:c|i)?(?:eq|ne|gt|ge|lt|le|like|notlike|match|notmatch|contains|notcontains|in|notin|replace|split|join|is|isnot|as|and|or|not|xor|band|bor|bnot|bxor|shl|shr|f)(?![\w-])/, "operator"],
      [new RegExp(`(?:${VERBS})-\\w+`), "builtin-function"],
      [/(?<![\w-])0x[\da-f]+|(?<![\w-])(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?(?:[kmgtp]b|[ld])?\b/, "number"],
      [/[A-Za-z_]\w*(?:-\w+)+/, ""],
      // "-in" y "archivo.default" no son palabras clave
      [/(?<![\w.-])[A-Za-z_]\w*/, { cases: { "@keywords": "keyword", "@storage": "storage", "@default": "" } }],
      [/\w+/, ""],
      [/`./, "escape"],
      [/\.{2}|[|&,<>]+|\d?>(?:&\d)?/, "type-operator"],
      [/[-+*/%=!]+/, "operator"],
      [/[()[\]{};:.]/, "punctuation"],
    ],
    requires: [[/$/, "", "@pop"], [/-\w+/, "storage"], [/[^\s,]+/, "parameter"], [/,/, "punctuation"]],
    comment: [
      [/#>/, "comment", "@pop"],
      [/^(\s*\.)(\w+)/, ["comment", "operator"]],
      [/[^#]+|#/, "comment"],
    ],
    attribute: [
      [/\]/, "punctuation", "@pop"],
      [/([\w.]+)(\s*)(\()/, ["builtin-function", "", "punctuation"], "@attributeArgs"],
      [/(?=.)|$/, "", "@pop"],
    ],
    attributeArgs: [
      [/\)/, "punctuation", "@pop"],
      [/[A-Za-z_]\w*(?=\s*[=,)])/, "parameter"],
      { include: "@root" },
    ],

    strings: [
      [/@"$/, "string", "@hereDouble"],
      [/@'$/, "string", "@hereSingle"],
      [/["“”]/, "string-punctuation", "@double"],
      [/['‘’]/, "string-punctuation", "@single"],
    ],
    double: [
      [/""|`./, "escape"],
      [/["“”]/, "string-punctuation", "@pop"],
      { include: "@embedded" },
      [/[^"“”`$]+|[$`]/, "string"],
    ],
    single: [[/''/, "escape"], [/['‘’]/, "string-punctuation", "@pop"], [/[^'‘’]+/, "string"]],
    hereDouble: [[/^"@/, "string", "@pop"], [/`./, "escape"], { include: "@embedded" }, [/[^"`$]+|["$`]/, "string"]],
    hereSingle: [[/^'@/, "string", "@pop"], [/.+/, "string"]],
    embedded: [[/(\$)(\()/, ["storage", "interpolation"], "@interpolated"], ...variables],
    interpolated: [
      [/\)/, "interpolation", "@pop"],
      [/\(/, "punctuation", "@group"],
      { include: "@root" },
    ],
    group: [[/\)/, "punctuation", "@pop"], [/\(/, "punctuation", "@group"], { include: "@root" }],
  },
});
