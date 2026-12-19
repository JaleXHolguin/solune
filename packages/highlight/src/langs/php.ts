import { defineLanguage } from "../define/index.ts";
import { comment, NUMBER } from "./shared.ts";

const TYPES = "string|int|float|bool|array|object|mixed|void|never|null|callable|iterable|false|true|self|static|parent";

export default defineLanguage({
  name: "php",
  words: {
    keywords: ["if", "else", "elseif", "for", "foreach", "while", "do", "switch", "case", "default", "return", "break", "continue",
      "try", "catch", "finally", "throw", "match", "declare", "endif", "endforeach", "endwhile", "endfor", "endswitch", "yield", "from", "goto",
      "require", "require_once", "include", "include_once"],
    storage: ["function", "fn", "class", "interface", "trait", "enum", "extends", "implements", "namespace", "use", "public", "private",
      "protected", "static", "final", "abstract", "readonly", "const", "var", "new", "clone", "global", "insteadof"],
    types: ["self", "parent", "string", "int", "float", "bool", "object", "mixed", "void", "never", "callable", "iterable", "array"],
    operators: ["as", "and", "or", "xor"],
    constants: ["null", "true", "false", "NULL", "TRUE", "FALSE"],
    // Las funciones nativas más usadas. Las familias con prefijo (array_, str_, preg_...) van en una regla.
    functions: ["echo", "print", "isset", "unset", "empty", "list", "die", "exit", "eval", "strlen", "strpos", "substr", "strtolower", "strtoupper",
      "ucfirst", "ucwords", "lcfirst", "trim", "ltrim", "rtrim", "explode", "implode", "join", "sprintf", "printf", "strtr", "strrpos", "stripos", "strcasecmp",
      "strcmp", "strncmp", "nl2br", "htmlspecialchars", "htmlentities", "number_format", "md5", "sha1", "hash", "crc32", "urlencode", "urldecode", "rawurlencode",
      "rawurldecode", "http_build_query", "parse_url", "parse_str", "count", "in_array", "sort", "ksort", "usort", "uasort", "range", "compact", "extract", "reset",
      "end", "current", "key", "next", "intval", "strval", "boolval", "floatval", "gettype", "settype", "var_dump", "var_export", "print_r", "serialize", "unserialize",
      "file", "fopen", "fclose", "fread", "fwrite", "fgets", "feof", "fseek", "ftell", "rewind", "fstat", "unlink", "mkdir", "rmdir", "dirname", "basename", "realpath",
      "tempnam", "date", "time", "microtime", "strtotime", "mktime", "usleep", "sleep", "max", "min", "abs", "round", "floor", "ceil", "rand", "mt_rand", "random_int",
      "random_bytes", "pow", "sqrt", "define", "defined", "constant", "header", "headers_sent", "setcookie", "trigger_error", "set_error_handler", "restore_error_handler",
      "error_reporting", "error_log", "extension_loaded", "phpversion", "php_sapi_name", "version_compare", "getenv", "putenv", "uniqid", "bin2hex", "gzencode", "gzdecode",
      "chr", "ord", "wordwrap", "addslashes", "stripslashes", "strip_tags", "strstr", "strrev", "str_replace", "spl_autoload_register", "spl_object_hash"],
  },
  states: {
    root: [
      [/(<\?)(php\b|=)?/, ["operator", ""]],
      [/\?>/, "operator", { embed: "html", until: /(<\?)(php\b|=)?/, untilToken: "operator" }],
      { include: "@comments" },
      [/#\[/, "", "@attribute"],
      [/(namespace)(\s+)(?=[\w\\])/, ["storage", ""], "@namespace"],
      [/^(use)(\s+)(function\s+|const\s+)?/, ["storage", "", "storage"], "@imports"],
      [/(class|interface|trait|enum)(\s+)(?!(?:extends|implements)\b)(\w+)/, ["storage", "", "type"], "@typeHead"],
      [/(function)(\s+)(&?)(__\w+)/, ["storage", "", "storage", "builtin-function"]],
      [/(function)(\s+)(&?)(\w+)/, ["storage", "", "storage", "function"]],
      [/(const)(\s+)(?:(string|int|bool|array|float)(\s+))?(\w+)/, ["storage", "", "storage", "", ""]],
      // Casos de un enum: case Activo = 'activo';
      [/(case)(\s+)(\w+)(?=\s*[=;])/, ["keyword", "", "enum-case"]],
      [/\((?<=\bfunction\s{1,9}&?\w{1,80}\()/, "punctuation", "@parameters"],
      { include: "@expression" },
    ],
    parameters: [
      [/\)/, "punctuation", "@pop"],
      [/(?=[;{}])/, "", "@pop"],
      [/\$(?!this\b)\w+/, "variable"],
      [/\(/, "punctuation", "@parameters"],
      [/\[/, "punctuation", "@group"],
      [/#\[/, "", "@attribute"],
      { include: "@expression" },
    ],
    comments: [
      [/\/\*\*(?!\/)/, "comment", "@doc"],
      [/(?:\/\/|#(?!\[))(?:(?!\?>).)*/, "comment"],
      [/\/\*/, "comment", "@comment"],
    ],
    doc: [
      [/\*\//, "comment", "@pop"],
      [/(@(?:param|return|var|throws|property(?:-read|-write)?|method|extends|implements))(\s+)(?=[\w\\?|(])/, ["doc-tag", ""], "@docType"],
      [/@\w[\w-]*/, "doc-tag"],
      [/[^*@]+|[*@]/, "comment"],
    ],
    docType: [
      [/(?:list|callable|iterable)\b/, "doc-class"],
      [new RegExp(`(?:${TYPES}|integer|boolean|resource)\\b`), "native-type"],
      [/\\?[A-Z][\w\\]*/, "doc-class"],
      // array<string, int>   array{nombre: string}   (A|B)
      [/[<{]/, "punctuation", "@docGroup"],
      [/\(/, "punctuation", "@docGroupAll"],
      [/[|&?]|\[\]/, "punctuation"],
      [/(?=.)|$/, "", "@pop"],
    ],
    docGroup: [
      // Como en Shiki, el tipo termina en la primera coma: lo demás es comentario.
      // Dentro de callable(A, B) la coma no lo termina.
      [/,(?:(?!\*\/).)*/, "comment"],
      { include: "@docGroupAll" },
    ],
    docGroupAll: [
      [/[>})]/, "punctuation", "@pop"],
      [/[<{(]/, "punctuation", "@docGroupAll"],
      [/(?=\*\/)|$/, "", "@pop"],
      [/(?:list|callable|iterable)\b/, "doc-class"],
      [new RegExp(`(?:${TYPES}|integer|boolean|resource)\\b`), "native-type"],
      [/[\w\\]+/, "doc-class"],
      [/[^\w\\<>{}()*]+|\*/, "punctuation"],
    ],

    expression: [
      { include: "@comments" },
      { include: "@strings" },
      [NUMBER, "number"],
      [/\$this\b/, "language-variable"],
      [/\$+[a-zA-Z_\xC0-\u{10FFFF}]\w*/u, "variable"],
      [/(\??->)(\w+)(?=\s*\()/, ["type-operator", "function"]],
      [/(\??->)(\w+)/, ["type-operator", "variable"]],
      [/(::)(class)\b/, ["type-operator", "storage"]],
      [/(::)(\w+)(?=\s*\()/, ["type-operator", "function"]],
      [/(::)(\w+)/, ["type-operator", "constant"]],
      [/::/, "type-operator"],
      [/\((?:int|string|bool|float|array|object)\)/, "storage"],
      [/instanceof\b/, "operator"],
      [/stdClass\b/, "library-class"],
            [/(?:self|static|parent)(?=\s*\()(?<=\bnew\s{1,20}\w+)/, "storage"],
      // new Clase( ya no es una llamada a función
      [/(?<=\bnew\s{1,20}[\w\\]*)[A-Z\xC0-\xDE]\w*/u, "library-class"],
      [/(?:array|base64|call_user|class|ctype|curl|fi?le|func|function|get|ini|interface|is|iterator|json|mb|method|ob|preg|property|str|stream|sys_get)_\w+(?=\s*\()/, "builtin-function"],
      [/\w+(?=\s*\()/, { cases: {
        "@keywords": "keyword", "@storage": "storage", "@functions": "builtin-function", "@constants": "constant", "@operators": "type-operator", "@default": "function",
      } }],
      [/\w+(?=\\)/, ""],
      [/[A-Z\xC0-\xDE][A-Z\xC0-\xDE\d_]+(?![\w:])/u, { cases: { "@constants": "constant", "@default": "constant" } }],
      [/(?!(?:require|include)_once\b)[a-z]\w*_\w*/, ""],
      [/[a-zA-Z_\xC0-\u{10FFFF}]\w*/u, { cases: {
        "@keywords": "keyword", "@storage": "storage", "@types": "native-type", "@functions": "builtin-function", "@operators": "type-operator", "@constants": "constant", "@default": "library-class",
      } }],
      // fn($x) => $x * 2
      [/(?<=\bfn\s{0,5}\([^()]{0,200}\)(?:\s{0,5}:\s{0,5}\??[\w\\|]{1,60})?\s{0,20})=>/, "storage"],
      [/=>|\.{3}|\.=?|\?\??=?|(?<=\)\s{0,20}):|&(?=\$)|\+\+|--/, "type-operator"],
      [/[=<>!&|+\-*/%^~@]+/, "operator"],
      [/[()[\]{},;:\\]/, "punctuation"],
    ],
    attribute: [
      [/\]/, "", "@pop"],
      [/\[/, "punctuation", "@group"],
      // #[Route('/u', methods: ['GET'])]
      [/(\w+)(\s*)(:)(?!:)/, ["attribute", "", "punctuation"]],
      [/\w+(?=\s*[(\],\\])/, "library-type"],
      { include: "@expression" },
    ],
    group: [[/\]/, "punctuation", "@pop"], [/\[/, "punctuation", "@group"], { include: "@expression" }],
    namespace: [[/(?=[;{])|$/, "", "@pop"], [/[\w\\]+/, "type"]],
    imports: [
      [/;/, "punctuation", "@pop"],
      [/^(?=\s*(?:class|final|function|namespace)\b)/, "", "@pop"],
      [/as\b/, "storage"],
      [/\w+(?=\\)/, ""],
      [/\w+/, "library-class"],
      [/[\\{},]/, "punctuation"],
    ],
    typeHead: [
      [/(?=[{;])/, "", "@pop"],
      { include: "@comments" },
      [/(?:extends|implements)\b/, "storage"],
      [new RegExp(`(?:${TYPES})\\b`), "storage"],
      [/\w+(?=\\)/, ""],
      [/\w+/, "type"],
      [/[\\,:]/, "punctuation"],
    ],

    strings: [
      [/(<<<\s*)(["']?)(\w+)(\2)$/, ["string-punctuation", "string-punctuation", "system-operator", "string-punctuation"], "@heredoc.$3"],
      [/"/, "string-punctuation", "@double"],
      // Los patrones de preg_* van entre comillas simples: '/a+/i'
      [/'([/~#])(?:[^'\\]|\\.)+\1[imsxuADU]*'/, "regex"],
      [/'/, "string-punctuation", "@single"],
    ],
    // Los strings de PHP pueden ocupar varias líneas
    single: [[/\\[\\']/, "escape"], [/'/, "string-punctuation", "@pop"], [/[^'\\]+|\\/, "string"]],
    double: [
      [/\\(?:[nrtvef\\$"0-7]|x[\da-fA-F]{1,2}|u\{[^}]*\})/, "escape"],
      [/"/, "string-punctuation", "@pop"],
      { include: "@embedded" },
      [/[^"\\${]+|[\\${]/, "string"],
    ],
    heredoc: [["^\\s*$1\\b", "system-operator", "@pop"], { include: "@embedded" }, [/[^${]+|[${]/, "string"]],
    embedded: [
      [/\{(?=\$)/, "string", "@interpolation"],
      [/(\$\w+)(->)(\w+)/, ["variable", "type-operator", "variable"]],
      [/\$[a-zA-Z_\xC0-\u{10FFFF}]\w*/u, "variable"],
    ],
    interpolation: [[/\}/, "string", "@pop"], [/(?=")/, "", "@pop"], { include: "@expression" }],
    comment,
  },
});
