# Cambios

Este proyecto sigue [SemVer](https://semver.org/lang/es/). La API, los nombres de tokens (`--sol-*`, `.sol-*`) y los nombres de temas y lenguajes son públicos.

## Sin publicar

### Lenguajes nuevos

- `hcl` (Terraform), `makefile`, `nginx`, `prisma`, `proto` (Protocol Buffers), `scala`, `r` y `solidity`. Ya son 48.

Coincidencia con Shiki en los temas principales (github-light / one-dark-pro / dark-plus / catppuccin-mocha):

| Lenguaje | Coincidencia |
|---|---|
| HCL | 100 / 99,8 / 99,8 / 99,1 |
| Makefile | 99,9 / 99,8 / 99,9 / 99,4 |
| Nginx | 99,5 / 99,5 / 99,5 / 98,9 |
| Prisma | 99,6 / 99,6 / 99,6 / 99,7 |
| Proto | 99,6 / 99,7 / 99,7 / 99,7 |
| R | 100 / 99,9 / 100 / 99,2 |
| Scala | 100 / 99,3 / 100 / 99,2 |
| Solidity | 99,6 / 98,7 / 99,7 / 98,3 |

### Corregido

- JSON: un trozo sin llaves (`"home": "https://a.dev"`) salía sin color, y desde `//` se pintaba como comentario. Ahora se colorea como dentro de un objeto. También afectaba a la 0.2.0.
- CSS y SCSS: las declaraciones sin selector (`color: red;`) usan los colores de propiedad y valor, no los de etiqueta.
- GraphQL: los campos sin su `type` (`id: ID!`) usan el color de campo.
- Diff: la línea `@@ -1,7 +1,8 @@` usa el color que le da el tema (`diff-range`).

### Más parecido a Shiki en todos los temas

Se revisaron los 48 lenguajes con los 64 temas. Sin contar los 5 temas principales ni `mdx`, las combinaciones de lenguaje y tema que no llegan al 90 % pasaron de 422 a 94 (de 2773). La mayoría de las que quedan depende de matices del tema que ningún token puede imitar. Cuando el parecido exacto rompía la armonía, ganó la armonía: los signos que abren y cierran (`()`, `[]`, `{}`) usan el mismo token.

Coincidencia en los temas principales (github-light / one-dark-pro / dark-plus / catppuccin-mocha), antes y después, donde más cambió:

| Lenguaje | Antes | Ahora |
|---|---|---|
| Swift | 97,5 / 94,5 / 97,1 / 97,0 | 98,4 / 97,5 / 97,7 / 98,0 |
| Dart | 99,1 / 98,0 / 99,6 / 96,2 | 99,2 / 99,5 / 99,6 / 99,1 |
| Elixir | 99,1 / 97,7 / 98,9 / 98,2 | 99,4 / 99,2 / 99,7 / 99,4 |
| Haskell | 99,8 / 99,9 / 99,0 / 96,2 | 99,9 / 99,9 / 99,8 / 98,6 |
| SQL | 96,8 / 96,5 / 92,9 / 92,6 | 96,9 / 96,6 / 97,0 / 96,7 |
| Java | 98,0 / 97,4 / 97,9 / 96,9 | 98,2 / 98,8 / 98,7 / 97,8 |
| PHP | 96,8 / 98,6 / 98,6 / 96,2 | 98,3 / 98,3 / 98,6 / 96,2 |
| TypeScript | 99,4 / 97,1 / 98,9 / 94,6 | 99,4 / 98,7 / 98,9 / 95,1 |

### Tokens nuevos

Los tokens base salen de los scopes de TypeScript, y muchos temas pintan distinto los scopes genéricos de otros lenguajes. Cada token nuevo hereda de uno que ya existía, así que un tema propio que no los defina sigue funcionando.

Muchos fragmentos cambian de clase: por ejemplo, un `if` pasa de `sol-keyword` a `sol-flow-keyword`. Con las variables `--sol-*` casi nunca hay que hacer nada: las nuevas heredan de las que ya usabas. Si tu CSS usa las clases directamente (`.sol-keyword { … }`), añade las nuevas.

- Comentarios: `plain-comment` (bloques, documentación y comentarios con `#`).
- Palabras clave: `flow-keyword` (`if`, `return`…), `other-keyword`, `declaration` (`def`, `val`, `class`…), `modifier` (`public`, `static`…) y `storage-type`.
- Nombres: `plain-variable`, `embedded-variable`, `base-variable`, `shell-variable`, `shell-string-variable` (variables dentro de un string de bash), `java-object`, `import-alias`, `call-argument`, `makefile-name`, `scss-variable`, `enum-member`, `plain-constant` y `support-name`.
- Funciones: `function-name` (al declararla), `library-function`, `go-function`, `csharp-function` y `swift-method`.
- Tipos: `plain-type`, `dart-class` y `scala-class`.
- Strings: `plain-string`, `quoted-string`, `interpolated-string`, `xml-string` y `docstring`.
- Constantes: `language-constant` (`true`, `false`, `null`).
- Etiquetas y claves: `plain-tag`, `jsx-component`, `yaml-key`, `toml-key` y `hcl-key`.
- Signos y texto: `sign`, `terminator` y `plain-text`.
- Swift: `swift-parameter` y `swift-parameter-label` (parámetros de funciones), `swift-property` (`.count`), `swift-self` y `swift-embedded` (código dentro de `\( … )`).
- Dart: `dart-annotation` (`@override`), `dart-doc-reference` (`[Clase]`) y `dart-doc-code` (código en los comentarios `///`).
- Elixir: `atom-punctuation` (los dos puntos de `:ok` y de `clave:`).
- Haskell: `haskell-field` (campos de registro), `haskell-double-colon` (`::` de las firmas), `haskell-preprocessor`, `haskell-pragma` y `haskell-extension` (`{-# LANGUAGE X #-}`).
- Prisma: `prisma-constant`, `prisma-relation` (tipos de otros modelos) y `prisma-punctuation`.
- Makefile: `makefile-text` (texto de las recetas), `makefile-prerequisite` y `makefile-punctuation` (`$(` y `)` de las referencias).
- R: `r-roxygen-code` (código entre comillas invertidas en roxygen) y `r-keyword`.

Algunos tokens de 0.2.0 heredan ahora de otro más parecido (por ejemplo, `python-caps` de `rust-constant`). Solo se nota en un tema propio que no los defina.

### Lenguajes

- Swift: literales regex (`/(?<año>\d+)/` y `#/…/#`), `consume` y `copy`, `macro nombre`, `<each T>`, las etiquetas en las llamadas a macros (`#externalMacro(module:)`) y las vistas de SwiftUI con solo un cierre (`HStack {`).
- Elixir: las plantillas `~H"""` de Phoenix se resaltan como HTML; variables fijadas (`^valor`) y funciones al final de una tubería sin paréntesis (`|> to_string`).
- Dart: `extension type`, y el `>` de los argumentos de tipo con palabras reservadas (`drain<void>()`) ya no se toma por un operador.
- Haskell: `()` en las firmas de tipo es una constante, como en las expresiones.
- GraphQL: una descripción `"""` dentro de un `enum` ya no se corta en la primera línea.
- SQL: los tipos (`INTEGER`, `TEXT`) y las restricciones (`PRIMARY KEY`, `REFERENCES`) se distinguen del resto de las palabras clave.
- Python: los argumentos sueltos de una llamada y los docstrings tienen su propio token.

## 0.2.0 (2026-12-19)

### Lenguajes nuevos

- `swift`, `dart`, `zig`, `elixir` y `haskell`. Ya son 40.

### Tokens nuevos

Cada uno tiene su variable `--sol-*` en todos los temas.

- `atom` y `atom-key`: los átomos y las claves `clave:` de Elixir.
- `enum-case`: los casos de un `enum` de PHP.
- `haskell-type`, `haskell-type-variable`, `haskell-constructor` y `haskell-namespace`: tipos, variables de tipo, constructores y módulos de Haskell.

### Mejoras en los lenguajes de 0.1.0

- `sql`: T-SQL (`TRY`/`CATCH`, `THROW`, niveles de aislamiento, pistas de tabla, tipos y funciones como `DATEADD`, `SCOPE_IDENTITY` o `TRY_CAST`), algunas palabras de MySQL y SQLite, y nombres entre comillas invertidas en `CREATE TABLE`.
- `css` y `scss`: anidamiento con `&` y `@supports selector(...)`.
- `cpp`: módulos de C++20 (`import`, `module`), atributos `[[...]]`, `sizeof` y `decltype`, y plantillas con corchetes.
- `bash`: strings `$'...'` con escapes, índices de arrays, valores por defecto como `${x:-a/b}` y números con base.
- `php`: casos de `enum`, funciones flecha `fn() =>`, atributos en varias líneas y heredoc.
- `powershell`: `#Requires`, `$this` y tipos como `[System.Net.WebException]`.
- `typescript`: `satisfies`, `as const` y `asserts x is T`.
- `javascript`: dentro de las regex se distinguen anclas, escapes, nombres de grupo y banderas.
- `ruby`: listas de símbolos `%i[...]` y `def self.nombre`.
- `go`: `any` y `comparable` se pintan como tipos.
- `java`: patrones de tipo en `case` (`case Integer i ->`).

Algunos fragmentos cambian de token para parecerse más a Shiki: el `&` de los selectores de CSS y SCSS pasa de `operator` a `css-tag`; `sizeof`, `alignof`, `decltype` y `typeid` de C++, de `operator` a `storage`; `self` en `def self.nombre` de Ruby, de `language-variable` a `function`, y las regex de JavaScript ya no son un solo token `regex`.

## 0.1.0 (2026-12-17)

Primera versión.

- Motor síncrono con salida en HTML, tokens y HAST.
- 35 lenguajes, con soporte de las directivas de Tailwind en CSS y SCSS.
- 64 temas de Shiki como variables CSS y 17 parejas claro/oscuro.
- `@solune/highlight/define` para crear lenguajes propios.
