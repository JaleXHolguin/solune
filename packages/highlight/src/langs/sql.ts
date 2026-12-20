import { defineLanguage } from "../define/index.ts";
import { comment } from "./shared.ts";

export default defineLanguage({
  name: "sql",
  aliases: ["postgres", "postgresql", "mysql", "sqlite", "plpgsql"],
  ignoreCase: true,
  words: {
    keywords: ["select", "from", "where", "and", "or", "not", "as", "in", "is", "null", "like", "ilike", "between", "exists",
      "order", "by", "group", "having", "limit", "offset", "distinct", "asc", "desc", "union", "all", "intersect", "except",
      "join", "inner", "left", "right", "full", "outer", "cross", "on", "using", "natural", "insert", "into", "values",
      "update", "set", "delete", "create", "or", "replace", "alter", "drop", "table", "view", "index", "function", "procedure",
      "trigger", "type", "schema", "database", "domain", "sequence", "rule", "role", "user", "language", "returns", "return", "begin",
      "end", "declare", "if", "then", "else", "case", "when", "loop", "while", "for", "foreach", "add", "rename", "to", "owner", "unique",
      "constraint", "check", "cascade", "restrict", "with",
      "recursive", "temporary", "commit", "rollback", "transaction", "truncate", "grant", "revoke", "execute",
      "exec", "conflict", "nothing", "over", "partition", "rows", "isolation",
      "each", "row", "before", "after", "instead", "of", "identity", "go", "top", "percent", "merge", "matched", "use",
      "name", "next", "array", "fetch", "without", "reset", "output", "get", "sql", "out", "call", "status", "value",
      "version", "local", "second", "range", "open", "close", "cursor", "option", "start", "state", "column", "data",
      "enum", "unsigned", "modulus", "remainder", "concurrently", "refresh", "only",
      "nulls", "collate", "temp", "generated", "always", "stored", "restart", "increment", "deferrable", "initially", "deferred", "immediate", "preceding", "following",
      "unbounded", "no", "minvalue", "maxvalue", "security", "definer", "invoker", "copy", "vacuum", "pragma", "duplicate", "autoincrement", "auto_increment", "immutable", "stable", "volatile", "returning", "materialized", "setof", "inherits", "any", "strict", "extension", "hash", "do", "exception", "perform", "raise", "lateral", "filter", "window",
      "explain", "analyze",
      // T-SQL: manejo de errores, transacciones y pistas de bloqueo
      "try", "catch", "throw", "save", "tran", "level", "read", "repeatable", "committed", "uncommitted", "serializable",
      "snapshot", "xact_abort", "nocount", "off", "updlock", "rowlock", "holdlock", "nolock", "tablock", "tablockx",
      "paglock", "readpast", "xlock", "waitfor", "delay", "print", "goto", "break", "continue", "proc", "nonclustered",
      "clustered", "include", "uniqueidentifier", "datetime2", "datetimeoffset", "varbinary", "sysname",
      // MySQL y SQLite: solo las que Shiki también pinta como palabra clave
      "ifnull", "date_format", "locate", "changes", "match"],
    types: ["int", "integer", "bigint", "smallint", "tinyint", "serial", "bigserial", "decimal", "numeric", "real", "double", "precision", "float", "money", "boolean", "bit", "char", "varchar",
      "character", "varying", "nvarchar", "text", "bytea", "date", "time", "timestamp", "timestamptz", "datetime", "json", "jsonb", "xml", "inet", "oid", "uuid", "blob", "clob", "nchar", "zone"],
    modifiers: ["default", "references", "primary", "key", "foreign"],
    constants: ["true", "false"],
    functions: ["count", "sum", "avg", "min", "max", "coalesce", "cast", "convert", "upper", "lower", "substring", "trim",
      "concat", "length", "len", "now", "getdate", "abs", "round", "floor", "ceiling", "power", "sqrt", "row_number", "rank",
      "dense_rank", "ntile", "lag", "lead", "nullif", "isnull", "replace", "left", "right", "current_timestamp",
      "current_date", "current_user", "generate_series", "string_agg", "array_agg", "stuff", "ltrim", "rtrim", "reverse", "year", "month", "day",
      // T-SQL
      "error_message", "error_number", "error_severity", "error_state", "error_procedure", "error_line", "xact_state",
      "sysutcdatetime", "sysdatetime", "sysdatetimeoffset", "getutcdate", "dateadd", "datediff", "datename", "datepart",
      "eomonth", "scope_identity", "ident_current", "object_id", "object_name", "db_name", "newid", "iif", "choose",
      "isjson", "json_value", "json_query", "format", "charindex", "patindex", "quotename", "replicate", "string_split",
      "try_cast", "try_convert", "try_parse", "parse"],
  },
  states: {
    root: [
      [/--.*/, "plain-comment"],
      [/\/\*/, "plain-comment", "@comment"],
      [/'/, "string-punctuation", "@sstring"],
      [/comment(?=\s+on\b)/, "other-keyword"],
      [/"[^"]*"?|`[^`]*`?/, "string"],
      // create function nombre
      [/^(\s*)(create(?:\s+or\s+replace)?|drop|alter)(\s+)(aggregate|conversion|database|domain|function|group|(?:unique\s+)?index|language|operator|rule|schema|sequence|table|tablespace|trigger|type|user|view)(\s+)(?!if\b)([\w$]+|`[^`\n]{1,100}`)/,
        ["", "other-keyword", "", "other-keyword", "", "function-name"]],
      // tabla.columna
      [/[a-z_][\w$]*(?=\.)|(?<=\.)[a-z_][\w$]*/, "plain-constant"],
      // Columnas que se llaman como una palabra clave: key text   status = 1   as schema
      [/(?:key|data|value|status|version|state|role|user|schema|language|domain|rule|output)(?=\s*=(?!>)|\s+(?:text|blob|(?:small|big)?int|integer|(?:var|n)?char|varchar|jsonb?|boolean|bool|uuid|timestamp)\b)(?<!\b(?:language|returns)\s{1,20}\w+)/, ""],
      [/(?:data|value|status|version|state|owner|role)(?=\s*(?:[,);<>]|=(?!>)|$)|\s+(?:asc|desc|is|in|and|or|not|like|between|from)\b)/, ""],
      [/(as)(\s+)(key|data|value|status|version|state|role|schema|domain|rule|name|type|column|output|owner)\b/, ["other-keyword", "", ""]],
      [/[a-z_][\w$]*(?=\s*\()/, { cases: { "@functions": "library-function", "@types": "storage-type", "@modifiers": "modifier", "@keywords": "other-keyword", "@default": "" } }],
      [/[a-z_][\w$]*/, { cases: { "@types": "storage-type", "@modifiers": "modifier", "@keywords": "other-keyword", "@constants": "constant", "@default": "" } }],
      [/\d+(?:\.\d+)?/, "number"],
      [/::/, ""],
      [/[$@:][a-z_$][\w$]*|\[[a-z_][\w $.-]*\]/, ""],
      [/\*|\|\|/, "type-operator"],
      [/[<>=!|]+|[-+/%]/, "operator"],
    ],
    comment,
    sstring: [[/''|\\./, "quoted-string"], [/'/, "string-punctuation", "@pop"], [/[^'\\]+/, "quoted-string"]],
  },
});
