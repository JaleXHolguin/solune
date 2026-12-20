import { defineLanguage, type Rule } from "../define/index.ts";

/** Nombres con comilla al final: foldl', x'' */
const LOWER = "[a-z_][\\w']*";
const UPPER = "[A-Z][\\w']*";
/** Operador simbólico: <$>, >>=, .|. */
const SYMBOL = "[!#$%&*+./<=>?@\\\\^|~:-]+";

const TYPE = "haskell-type";
const CONSTRUCTOR = "haskell-constructor";
const TYPE_VAR = "haskell-type-variable";
const NAMESPACE = "haskell-namespace";

/** Comentarios, strings, caracteres y números: valen en todos los estados. */
const basics: Rule[] = [
  [/^#.*/, "macro-text"],
  [/\{-#/, "haskell-preprocessor", "@pragma"],
  [/\{-/, "plain-comment", "@blockComment"],
  [new RegExp(`--+(?![!#$%&*+./<=>?@\\\\^|~:]).*`), "plain-comment"],
  [/"/, "quoted-string", "@string"],
  [/(?<![\w'])(')(\\(?:[^\s']{1,10}|'))(')/, ["string-punctuation", "escape", "string-punctuation"]],
  [/(?<![\w'])(')([^'\\\n])(')/, ["string-punctuation", "string", "string-punctuation"]],
  [/0[xX][\da-fA-F_]+|0[oO][0-7_]+|0[bB][01_]+|\d[\d_]*(?:\.\d[\d_]*)?(?:[eE][+-]?\d+)?/, "number"],
];

/** Lo que va después de "::": tipos, variables de tipo y flechas. */
const types: Rule[] = [
  ...basics,
  [/\bforall\b/, "other-keyword"],
  [new RegExp(`(?:${UPPER}\\.)+(?=[A-Za-z_])`), NAMESPACE],
  [new RegExp(UPPER), TYPE],
  [new RegExp(`(?<![\\w'])${LOWER}`), TYPE_VAR],
  [/\(\)|\[\]/, "constant"],
  [/[()[\],{}]/, "punctuation"],
  [new RegExp(SYMBOL), "type-operator"],
];

export default defineLanguage({
  name: "haskell",
  aliases: ["hs"],
  words: {
    keywords: ["do", "mdo", "case", "of", "if", "then", "else", "rec", "proc"],
    storage: ["module", "import", "qualified", "as", "hiding", "data", "newtype", "type", "class", "instance", "deriving",
      "where", "let", "in", "infix", "infixl", "infixr", "default", "foreign"],
  },
  states: {
    root: [
      ...basics,
      [/^(module)\b/, "other-keyword", "@moduleHead"],
      [/^(import)\b/, "other-keyword", "@importHead"],
      [/^(\s*)(data|newtype)(\s+)(?:(instance|family)\b)?/, ["", "other-keyword", "", "other-keyword"], "@dataHead"],
      [/^(\s*)(type)(\s+)(?:(family|instance)\b)?/, ["", "other-keyword", "", "other-keyword"], "@typeHead"],
      [/^(\s*)(class|instance)\b/, ["", "other-keyword"], "@typeHead"],
      [/^(\s*)(deriving)\b/, ["", "other-keyword"], "@typeHead"],
      // Sinónimo de patrón: pattern Vacio = []
      [/^(\s*)(pattern)(?=\s+[A-Z(])/, ["", "other-keyword"]],
      // Firma: nombre :: Tipo   (<+>) :: Tipo   a, b :: Tipo
      [new RegExp(`^(\\s*)(${LOWER}(?:\\s*,\\s*${LOWER}){0,10})(\\s*)(::)(?!${SYMBOL})`), ["", "function", "", "haskell-double-colon"], "@signature"],
      [new RegExp(`^(\\s*)(\\()(${SYMBOL})(\\))(\\s*)(::)(?!${SYMBOL})`), ["", "punctuation", "function", "punctuation", "", "haskell-double-colon"], "@signature"],
      // Continuación de una firma en otra línea: "    -> IO ()"
      [/^(\s+)(->|=>)(?=\s)/, ["", "type-operator"], "@signature"],
      // Constructor de un GADT: "  MkT :: a -> T a"
      [new RegExp(`^(\\s+)(${UPPER})(\\s*)(::)(?!${SYMBOL})`), ["", CONSTRUCTOR, "", "type-operator"], "@signature"],
      [/::(?![!#$%&*+./<=>?@\\^|~:-])/, "type-operator", "@signature"],
      // Aplicación de tipo: read @Int
      [new RegExp(`(?<=\\s)(@)(${UPPER})`), ["type-operator", TYPE]],
      [/(\{)(\.\.)(\})/, ["punctuation", "variable", "punctuation"]],
      [/\{/, "punctuation", "@braces"],
      [new RegExp(`(?:${UPPER}\\.)+(?=[A-Za-z_(]|${SYMBOL})`), NAMESPACE],
      [new RegExp(UPPER), CONSTRUCTOR],
      [/(`)([\w'.]+)(`)/, "type-operator"],
      [new RegExp(`(?<![\\w'])${LOWER}`), { cases: { "@keywords": "flow-keyword", "@storage": "other-keyword", "@default": "" } }],
      [/\(\)|\[\]/, "constant"],
      [/[()[\],;{}]/, "punctuation"],
      [new RegExp(SYMBOL), "type-operator"],
    ],
    // Campos al construir o actualizar un registro: r { campo = 1 }
    braces: [
      [/\}/, "punctuation", "@pop"],
      [new RegExp(`(?<![\\w'.])${LOWER}(?=\\s*=(?![>=]))`), "haskell-field"],
      { include: "@root" },
    ],
    signature: [
      // Termina al cerrar el paréntesis o la llave que la contiene, en "=" o al final de la línea
      [/$/, "", "@pop"],
      [/(?=[)},]|=(?![>=])|<-)/, "", "@pop"],
      [/\(\)/, "constant"],
      [/\(/, "punctuation", "@typeParens"],
      ...types,
    ],
    typeParens: [[/\)/, "punctuation", "@pop"], [/\(\)/, "constant"], [/\(/, "punctuation", "@typeParens"], ...types],

    // data T a = A Int | B { campo :: Tipo } deriving Show
    dataHead: [
      [/^(?=\S)/, "", "@pop"],
      [/^(\s+)(deriving)\b/, ["", "other-keyword"]],
      [/\bwhere\b/, "other-keyword", ["@pop", "@gadt"]],
      [new RegExp(`(?<=[=|]\\s{0,20})${UPPER}`), CONSTRUCTOR],
      [/\{/, "punctuation", "@record"],
      [/\b(?:deriving|stock|anyclass|newtype|via)\b/, "other-keyword"],
      [/=(?![>=])|\|/, "type-operator"],
      ...types,
    ],
    record: [
      [/\}/, "punctuation", "@pop"],
      [new RegExp(`(${LOWER})(?=\\s*(?:,|::))`), "haskell-field"],
      [/::/, "type-operator", "@signature"],
      ...types,
    ],
    // data T where
    //   MkT :: a -> T a
    gadt: [[/^(?=\S)/, "", "@pop"], { include: "@root" }],

    // class (Eq a) => Ord a where   instance Show T where   type F a = ...
    typeHead: [
      [/$/, "", "@pop"],
      [/\bwhere\b/, "other-keyword", "@pop"],
      [/=(?![>=])/, "type-operator", ["@pop", "@signature"]],
      [/\(\)/, "constant"],
      [/\(/, "punctuation", "@typeParens"],
      ...types,
    ],

    // module X (exports) where   import qualified X as Y (lista)
    moduleHead: [
      [/\bwhere\b/, "other-keyword", "@pop"],
      [/\(/, "punctuation", "@exports"],
      [/[A-Z][\w'.]*/, NAMESPACE],
      ...basics,
      [/^(?=\S)/, "", "@pop"],
    ],
    importHead: [
      [/$/, "", "@pop"],
      [/\b(?:qualified|as|hiding)\b/, "other-keyword"],
      [/\(/, "punctuation", ["@pop", "@exports"]],
      [/[A-Z][\w'.]*/, NAMESPACE],
      ...basics,
    ],
    exports: [
      [/\)/, "punctuation", "@pop"],
      [/(\()(\.\.)(\))/, ["punctuation", "variable", "punctuation"]],
      [new RegExp(`(\\()(${SYMBOL})(\\))`), ["punctuation", "function", "punctuation"]],
      [/\(/, "punctuation", "@exports"],
      [/\b(?:module|type|pattern)\b/, "other-keyword"],
      ...basics,
      [new RegExp(UPPER), TYPE],
      [new RegExp(LOWER), "function"],
      [/,/, "punctuation"],
    ],

    // {-# LANGUAGE A, B #-}: las extensiones son palabras clave; en {-# INLINE f #-} el resto no se pinta.
    // Un pragma sin cerrar termina en la primera línea que no está sangrada.
    pragma: [
      [/(LANGUAGE)\b/, "haskell-pragma", ["@pop", "@pragmaWords"]],
      [/\w+/, "haskell-pragma", ["@pop", "@pragmaBody"]],
      [/#-\}/, "punctuation", "@pop"],
      [/\s+/, "punctuation"],
    ],
    pragmaWords: [[/^(?=[^\s#])/, "", "@pop"], [/#-\}/, "haskell-preprocessor", "@pop"], [/\w+/, "haskell-extension"], [/[^\w#]+|#/, "haskell-preprocessor"]],
    pragmaBody: [[/^(?=[^\s#])/, "", "@pop"], [/#-\}/, "haskell-preprocessor", "@pop"], [/[^#]+|#/, "haskell-preprocessor"]],
    blockComment: [[/\{-/, "plain-comment", "@blockComment"], [/-\}/, "plain-comment", "@pop"], [/[^{-]+|[{-]/, "plain-comment"]],
    gap: [[/^\s*\\/, "escape", "@pop"], [/^/, "", "@pop"]],
    string: [
      [/"/, "quoted-string", "@pop"],
      [/\\(?:[abfnrtv\\"'&]|x[\da-fA-F]+|o[0-7]+|\d+|\^[A-Z@[\\\]^_]|NUL|SOH|STX|ETX|EOT|ENQ|ACK|BEL|BS|HT|LF|VT|FF|CR|SO|SI|DLE|DC[1-4]|NAK|SYN|ETB|CAN|EM|SUB|ESC|FS|GS|RS|US|SP|DEL)/, "escape"],
      // Hueco de string: una barra al final de la línea y otra al empezar la siguiente
      [/\\\s*$/, "escape", "@gap"],
      [/$/, "", "@pop"],
      [/[^"\\]+|\\/, "quoted-string"],
    ],
  },
});
