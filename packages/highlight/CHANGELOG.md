# Cambios

Este proyecto sigue [SemVer](https://semver.org/lang/es/). La API, los nombres de tokens (`--sol-*`, `.sol-*`) y los nombres de temas y lenguajes son públicos.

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
