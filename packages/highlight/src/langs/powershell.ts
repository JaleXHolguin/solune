import { defineLanguage, type Rule } from "../define/index.ts";

/** $x, ${x}, $env:PATH, $true. Lo usan el código y los strings con comillas dobles. */
const variables: Rule[] = [
  [/(\$)(true|false|null)\b/, ["constant", "language-constant"]],
  [/\$(?:PS\w+|(?:_|this|args|input|Matches|LASTEXITCODE|MyInvocation|Host|HOME|PID|PWD|PROFILE|ErrorActionPreference)\b|[$?^])/, "constant-variable"],
  [/(\$)(script|global|local|private|using|env|function|variable)(:)(\w+)/, ["plain-variable", "storage", "plain-variable", "plain-variable"]],
  [/\$\{[^}]*\}?/, "plain-variable"],
  [/\$\w+/, "plain-variable"],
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
      [/<#/, "plain-comment", "@comment"],
      // #Requires -Version 7 -Modules Az
      [/^(#)(requires)\b/, ["flow-keyword", "flow-keyword"], "@requires"],
      [/#.*/, "plain-comment"],
      { include: "@strings" },
      [/(function|filter|workflow)(\s+)((?:script:|global:)?[\w:-]+)/, ["storage", "", "function"]],
      [/(class|enum)(\s+)(\w+)/, ["storage", "", "function"]],
      [/\[(?=(?:Parameter|CmdletBinding|Alias|Validate\w+|AllowNull|AllowEmpty\w+|OutputType|Diagnostics\.\w+|SuppressMessage\w*|DllImport|ArgumentCompleter|Supports\w+)\s*\()/, "sign", "@attribute"],
      // [tipo]
      [/(\[)([A-Za-z_][\w.]*)(?=[\]\[,(])(?<!\$\w+\[[\w.]*)/, ["sign", "storage-type"]],
      ...variables,
      [/(?<=[\w)\]}])(?<!(?:^|\s)-?[A-Za-z][\w.]*)(\.)([A-Za-z_][\w.]*)/, ["member", "member"]],
      [/(::)([A-Za-z_]\w*)/, ["sign", ""]],
      [/(@)([A-Za-z_]\w*)/, ["plain-variable", "plain-variable"]],
      [/@(?=[({])/, "storage"],
      [/\$(?=\()/, "storage"],
      // Claves de una tabla: @{ Nombre = 1 }
      [/(?<=(?:^|[{;])\s{0,20})[A-Za-z_]\w*(?=\s*=)/, "plain-variable"],
      [/-(?:c|i)?(?:eq|ne|gt|ge|lt|le|like|notlike|match|notmatch|contains|notcontains|in|notin|replace|split|join|is|isnot|as|and|or|not|xor|band|bor|bnot|bxor|shl|shr|f)(?![\w-])/, "operator"],
      [new RegExp(`(?:${VERBS})-\\w+`), "builtin-function"],
      [/(?<![\w-])0x[\da-f]+|(?<![\w-])(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?(?:[kmgtp]b|[ld])?\b/, "number"],
      [/[A-Za-z_]\w*(?:-\w+)+/, ""],
      // "-in" y "archivo.default" no son palabras clave
      [/(?<![\w.-])[A-Za-z_]\w*/, { cases: { "@keywords": "flow-keyword", "@storage": "storage", "@default": "" } }],
      [/\w+/, ""],
      [/`./, "escape"],
      [/\.{2}|[|&,<>]+|\d?>(?:&\d)?/, "type-operator"],
      [/[-+*/%=!]+/, "operator"],
      [/[()[\]{};:.]/, "sign"],
    ],
    requires: [[/$/, "", "@pop"], [/-\w+/, "storage"], [/[^\s,]+/, "parameter"], [/,/, "sign"]],
    comment: [
      [/#>/, "plain-comment", "@pop"],
      [/^(\s*\.)(\w+)/, ["plain-comment", "operator"]],
      [/[^#]+|#/, "plain-comment"],
    ],
    attribute: [
      [/\]/, "sign", "@pop"],
      [/([\w.]+)(\s*)(\()/, ["builtin-function", "", "sign"], "@attributeArgs"],
      [/(?=.)|$/, "", "@pop"],
    ],
    attributeArgs: [
      [/\)/, "sign", "@pop"],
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
      [/[^"“”`$]+|[$`]/, "quoted-string"],
    ],
    single: [[/''/, "escape"], [/['‘’]/, "string-punctuation", "@pop"], [/[^'‘’]+/, "quoted-string"]],
    hereDouble: [[/^"@/, "string", "@pop"], [/`./, "escape"], { include: "@embedded" }, [/[^"`$]+|["$`]/, "quoted-string"]],
    hereSingle: [[/^'@/, "string", "@pop"], [/.+/, "quoted-string"]],
    embedded: [[/(\$)(\()/, ["storage", "interpolation"], "@interpolated"], ...variables],
    interpolated: [
      [/\)/, "interpolation", "@pop"],
      [/\(/, "sign", "@group"],
      { include: "@root" },
    ],
    group: [[/\)/, "sign", "@pop"], [/\(/, "sign", "@group"], { include: "@root" }],
  },
});
