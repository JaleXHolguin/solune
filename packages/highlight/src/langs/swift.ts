import { defineLanguage, type Rule } from "../define/index.ts";
import { NUMBER } from "./shared.ts";

const IDENT = String.raw`[a-zA-Z_\xC0-\u{10FFFF}][\w\xC0-\u{10FFFF}]*`;
const WORD = new RegExp(IDENT, "u");

/** Escapes de un string, con la interpolación \( ... ) */
const escapes: Rule[] = [
  [/\\\(/, "interpolation", "@interpolated"],
  [/\\(?:u\{[\da-fA-F]{1,8}\}|[0\\tnr"'])/, "escape"],
];

/** Métodos que Shiki marca como de la biblioteca estándar, tras un punto. */
const METHODS = "sort|sorted|split|contains|index|partition|filter|first|forEach|flatMap|compactMap|min|max|map|reduce|" +
  "append|insert|remove|removeAll|removeFirst|removeLast|removeValue|joined|reversed|enumerated|dropFirst|dropLast|" +
  "prefix|suffix|starts|hasPrefix|hasSuffix|lowercased|uppercased|replacingOccurrences|components|trimmingCharacters|" +
  "lazy|zip|elementsEqual|lexicographicallyPrecedes|makeIterator|next|encode|decode|withUnsafeBytes|withUnsafeMutableBytes";
/** Propiedades que Shiki marca como de la biblioteca estándar, tras un punto. */
const PROPERTIES = (
  "count isEmpty first last startIndex endIndex indices rawValue description debugDescription hashValue capacity " +
  "min max keys values utf8 utf16 unicodeScalars characters lowercaseString uppercaseString byteSize bitPattern " +
  "bigEndian littleEndian size url start end none some text view error bool int float double color image range up " +
  "down pointee elements base buffer lazy optional point "
).trim().split(" ").join("|");

const words = {
  keywords: ["if", "else", "guard", "switch", "case", "default", "for", "in", "while", "repeat", "return", "throw",
    "break", "continue", "fallthrough", "do", "catch", "try", "await", "defer", "where", "is", "as", "import"],
  storage: ["let", "var", "func", "class", "struct", "enum", "protocol", "extension", "init", "deinit", "subscript",
    "typealias", "associatedtype", "actor", "macro", "operator", "precedencegroup", "public", "private", "fileprivate",
    "internal", "open", "package", "static", "final", "override", "mutating", "nonmutating", "lazy", "weak", "unowned",
    "required", "convenience", "optional", "dynamic", "indirect", "inout", "some", "any", "async", "throws", "rethrows",
    "nonisolated", "isolated", "consuming", "borrowing", "get", "set", "willSet", "didSet", "prefix", "postfix", "infix"],
  languageVars: ["self", "Self", "super"],
  globals: ["print", "debugPrint", "dump", "fatalError", "precondition", "preconditionFailure", "assert",
    "assertionFailure", "abs", "zip", "stride", "swap", "type", "repeatElement", "sequence", "withExtendedLifetime",
    "withUnsafePointer", "withUnsafeMutablePointer", "withUnsafeBytes", "isKnownUniquelyReferenced", "numericCast",
    "unsafeBitCast", "readLine", "min", "max"],
  constants: ["true", "false", "nil"],
  builtins: ["Int", "Int8", "Int16", "Int32", "Int64", "UInt", "UInt8", "UInt16", "UInt32", "UInt64", "Float", "Double",
    "Bool", "String", "Character", "Substring", "Array", "Dictionary", "Set", "Optional", "Result", "Error", "Never",
    "Void", "Any", "AnyObject", "AnyClass", "Equatable", "Hashable", "Comparable", "Codable", "Encodable", "Decodable",
    "Sendable", "Identifiable", "CustomStringConvertible", "Sequence", "Collection", "IteratorProtocol", "Range",
    "ClosedRange", "Data", "Date", "URL", "UUID", "Task", "MainActor", "Encoder", "Decoder", "KeyPath", "Unicode",
    "StaticString", "Element", "Index", "Indices", "Iterator", "SubSequence", "Slice", "ArraySlice", "ContiguousArray",
    "AnyHashable", "AnySequence", "AnyIterator", "AnyCollection", "Mirror", "ObjectIdentifier", "UnsafePointer",
    "UnsafeMutablePointer", "UnsafeRawPointer", "UnsafeMutableRawPointer", "UnsafeBufferPointer", "OptionSet",
    "RawRepresentable", "CaseIterable", "Numeric", "BinaryInteger", "FixedWidthInteger", "FloatingPoint", "StringProtocol",
    "CustomDebugStringConvertible", "LosslessStringConvertible", "ExpressibleByStringLiteral",
    "ExpressibleByStringInterpolation", "ExpressibleByIntegerLiteral", "ExpressibleByArrayLiteral",
    "ExpressibleByDictionaryLiteral", "ExpressibleByNilLiteral", "ExpressibleByBooleanLiteral", "ExpressibleByFloatLiteral",
    "RandomAccessCollection", "BidirectionalCollection", "MutableCollection", "RangeReplaceableCollection",
    "SetAlgebra", "Strideable", "AdditiveArithmetic", "SignedNumeric", "SignedInteger", "UnsignedInteger"],
};

const pick = (fallback: "" | "call-argument" | "swift-method") => ({
  cases: {
    "@keywords": "flow-keyword", "@storage": "other-keyword", "@languageVars": "swift-self", "@constants": "constant",
    "@builtins": "library-class", "@globals": "library-function", "@default": fallback,
  },
}) as const;

export default defineLanguage({
  name: "swift",
  words,
  states: {
    root: [
      [/\/\/\/.*/, "plain-comment"],
      [/\/\/.*/, "comment"],
      [/\/\*/, "plain-comment", "@comment"],
      [/^#!.*/, "plain-comment"],
      // #if DEBUG   #endif   #available(iOS 15, *)
      [/(#)(if|elseif|else|endif|sourceLocation|warning|error)\b/, ["", "flow-keyword"]],
      [/#(?:available|unavailable|selector|keyPath|file\w*|line|column|function|dsohandle|colorLiteral|imageLiteral|externalMacro)\b/, "library-function", "@call"],
      // macro nombre   #externalMacro(module: "M")
      [/(macro)(\s+)(\w+)/, ["storage", "", "function-name"], "@funcHead"],
      [/#\w+(?=\s{0,20}\()/, "function-name", "@call"],
      [/#\w+/, "function-name"],
      [/(import)(\s+)(?:(class|struct|enum|protocol|func|var|let|typealias)(\s+))?([\w.]+)/, ["flow-keyword", "", "storage", "", "plain-type"]],
      [/((?:class|struct|enum|protocol|actor|extension)\s+)(\w+)/, ["storage", "plain-type"], "@typeHead"],
      [/(typealias|associatedtype)(\s+)(\w+)/, ["storage", "", "plain-type"]],
      [/(case)(\s+)(?=\w+\s*(?:[(,=]|$))/, ["storage", ""], "@enumCases"],
      [/(func)(\s+)([^\s(<]+)/, ["storage", "", "function-name"], "@funcHead"],
      [/(init|subscript)([?!]?)(?=\s*[(<])/, ["storage", "operator"], "@funcHead"],
      { include: "@expression" },
    ],
    expression: [
      [/#{1,3}"""/, "string-punctuation", "@rawBlock"],
      [/"""/, "string-punctuation", "@block"],
      [/(#{1,3})(")/, "string-punctuation", "@raw"],
      [/"/, "string-punctuation", "@string"],
      // Regex: #/a/b/#   /(?<año>\d+)/ tras = ( , : o return, si se cierra en la misma línea
      [/#{1,3}\/[^\n]{0,400}?\/#{1,3}/, "regex"],
      [/(?<=(?:^|[=(,:[{!&|?]|\breturn)\s{0,20})\/(?=[^\s/*](?:\\.|[^\\/\n]){0,400}\/)/, "regex", "@regex"],
      // consume x   copy x
      [/\beach(?=\s+[A-Z])/, "flow-keyword"],
      [/\b(consume|copy)(?=\s+[\w$])(?!\s+(?:in|as|is)\b)/, "flow-keyword"],
      [/\$\d+|\$\w+/, "language-variable"],
      // @MainActor   @escaping
      [/@\w+/, "modifier"],
      [NUMBER, "number"],
      // .self   T.Type
      [/(\.)(self|Type|Protocol)\b/, ["", "flow-keyword"]],
      [/(\.)(init)(?=\s*\()/, ["", "storage"], "@call"],
      // Métodos y propiedades de la biblioteca estándar: .map { }   .count
      [new RegExp(`(?<=\\.)(?:${METHODS})(?=\\s{0,20}[({])`, "u"), "library-function", "@call"],
      [new RegExp(`(?<=\\.)(?:${PROPERTIES})(?![\\w(])`, "u"), "swift-property"],
      // Llamada con etiquetas: foo(label: x)
      [new RegExp(`${IDENT}(?=\\s{0,20}\\()`, "u"), pick("swift-method"), "@call"],
      // Llamada con solo un cierre: items.forEach { }
      // ...salvo en la cabecera de un for, if o while: for x in a.b {
      [new RegExp(`(?<=\\w\\.)(?<!^\\s{0,40}(?:for|if|while|guard|switch|else if)\\b.{0,200})${IDENT}(?=\\s{0,20}\\{)`, "u"), "swift-method"],
      // Vista de SwiftUI con solo un cierre: HStack {   GeometryReader { geo in
      [/^(\s*)([A-Z]\w*)(?=\s{0,20}\{)/, ["", "library-function"]],
      [new RegExp(`(?<=\\.)${IDENT}`, "u"), "plain-variable"],
      [WORD, pick("")],
      [/->/, "type-operator"],
      [/[{}()[\]]/, "sign"],
      [/[,;.:]/, ""],
      [/[-+*/%=<>!&|^~?]+/, "type-operator"],
    ],
    call: [[/\(/, "sign", ["@pop", "@args"]], [/(?=.)|$/, "", "@pop"]],
    args: [
      [/\)/, "sign", "@pop"],
      [/\(/, "sign", "@args"],
      // Etiqueta de argumento
      [new RegExp(`(${IDENT})(\\s*)(:)(?!:)`, "u"), ["swift-method", "", "sign"]],
      // Un nombre suelto como argumento
      [new RegExp(`(?<![\\w.$@#])(?=[a-z_])${IDENT}(?!\\w|\\s{0,20}[({"])`, "u"), pick("call-argument")],
      { include: "@expression" },
    ],
    typeHead: [
      [/</, "", "@generics"],
      [/:/, "", ["@pop", "@inherits"]],
      [/(?=.)|$/, "", "@pop"],
    ],
    inherits: [
      [/\{/, "sign", "@pop"],
      [/(?=where\b)/, "", "@pop"],
      [new RegExp(IDENT, "u"), { cases: { "@builtins": "library-class", "@default": "plain-type" } }],
      [/[\s,.&<>]+/, ""],
      [/(?=.)|$/, "", "@pop"],
    ],
    generics: [
      [/>/, "", "@pop"],
      [/(\w+)(\s*)(:)/, ["language-variable", "", ""]],
      // Paquete de parámetros: <each T>
      [/each(?=\s+\w)/, "flow-keyword"],
      [new RegExp(IDENT, "u"), { cases: { "@builtins": "library-class", "@default": "plain-type" } }],
      [/[\s,.&]+/, ""],
      [/(?=.)|$/, "", "@pop"],
    ],
    funcHead: [
      [/</, "", "@generics"],
      [/\(/, "sign", ["@pop", "@params"]],
      [/(?=.)|$/, "", "@pop"],
    ],
    params: [
      [/\)/, "sign", "@pop"],
      // _ nombre: Tipo   etiqueta nombre: Tipo   nombre: Tipo
      [/(\w+)(\s+)(\w+)(?=\s*:)/, ["function-name", "", "swift-parameter"], "@paramType"],
      [/(\w+)(?=\s*:)/, "swift-parameter-label", "@paramType"],
      [/@\w+/, "modifier"],
      [/[\s,]+/, ""],
      // Los parámetros pueden seguir en la línea siguiente
      [/(?=.)/, "", "@pop"],
    ],
    paramType: [
      [/(?=[,)])/, "", "@pop"],
      [/\(/, "sign", "@args"],
      { include: "@expression" },
    ],
    enumCases: [
      [/\w+/, "enum-member"],
      [/\(/, "sign", "@args"],
      [/[\s,]+/, ""],
      [/(?=.)|$/, "", "@pop"],
    ],
    interpolated: [
      [/\)/, "interpolation", "@pop"],
      [/\(/, "", "@parens"],
      // Nombres sueltos, puntos y espacios: sin color propio, salvo en GitHub
      [/(?<![.\w])[a-z_]\w*(?![\w(:])/, { cases: { "@languageVars": "swift-self", "@keywords": "flow-keyword", "@storage": "storage", "@constants": "constant", "@default": "swift-embedded" } }],
      [/[\s.,]+/, "swift-embedded"],
      { include: "@expression" },
    ],
    parens: [[/\)/, "", "@pop"], [/\(/, "", "@parens"], { include: "@expression" }],
    regex: [
      [/\//, "regex", "@pop"],
      [/\[(?:\\.|[^\]\\\n])*\]|\\[dDsSwWbB]/, "number"],
      [/(\(\?<)(\w+)(>)/, ["flow-keyword", "plain-variable", "flow-keyword"]],
      [/\\./, "escape"],
      [/\|/, "type-operator"],
      [/[^\\/[|]+/, "regex"],
    ],
    string: [...escapes, [/"/, "string-punctuation", "@pop"], [/$/, "", "@pop"], [/[^"\\]+|\\/, "string"]],
    block: [...escapes, [/"""/, "string-punctuation", "@pop"], [/[^"\\]+|["\\]/, "string"]],
    raw: [[/"#{1,3}/, "string-punctuation", "@pop"], [/$/, "", "@pop"], [/[^"]+|"/, "string"]],
    rawBlock: [[/"""#{1,3}/, "string-punctuation", "@pop"], [/[^"]+|"/, "string"]],
    // Los comentarios de bloque se anidan
    comment: [[/\*\//, "plain-comment", "@pop"], [/\/\*/, "plain-comment", "@comment"], [/[^*/]+|[*/]/, "plain-comment"]],
  },
});
