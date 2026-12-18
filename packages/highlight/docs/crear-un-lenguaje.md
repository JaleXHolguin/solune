# Crear un lenguaje

Un lenguaje de Solune es un archivo con reglas cortas. Esta guía va de cero a un lenguaje medido contra Shiki. Los ejemplos usan Lua.

## 1. Generar los archivos

Los comandos de esta guía se ejecutan en `packages/highlight`.

```
pnpm new-lang lua
```

Usa el nombre que le da Shiki, porque la comparación busca ese nombre. Opciones:

- `--ext=.lua,.rockspec`: extensiones de sus archivos, si no coinciden con el nombre.
- `--extends=javascript`: parte de otro lenguaje y solo escribe las diferencias.

El comando crea tres archivos y registra el lenguaje en `compare/`:

| Archivo | Para qué sirve |
|---|---|
| `src/langs/lua.ts` | Las reglas |
| `tests/annotated/lua/basico.txt` | El test: código con los tokens esperados |
| `samples/lua.txt` | La muestra que abre el playground y que mide `pnpm compare` |

Las reglas generadas ya funcionan para un lenguaje parecido a C. Cámbialas por las del tuyo.

## 2. Poner código real en la muestra

Reemplaza `samples/lua.txt` por 50 a 100 líneas de código real. Incluye lo que más confunde a un resaltador: todos los tipos de comentario y de string, números raros, interpolaciones y llamadas sin paréntesis.

## 3. Escribir las reglas en el playground

```
pnpm playground
```

Elige el lenguaje y activa **Comparar con Shiki**. El subrayado ondulado marca lo que no coincide. Pasa el cursor por el resultado para ver qué regla lo pintó, o haz clic para ir a ella.

Hay dos formas de trabajar:

- Editar `src/langs/lua.ts` en tu editor: la página se recarga al guardar.
- Editar las reglas en la propia página. **No se guardan en el archivo**: al terminar, usa **Copiar** y pégalas en él.

### Cómo se leen las reglas

El motor empieza en el estado `root`. En cada posición prueba las reglas del estado actual **en orden** y usa la primera que coincide, aunque otra coincida con más texto. Si ninguna coincide, avanza un carácter como texto normal.

```ts
root: [
  [/--.*/, "comment"],                          // un token
  [/(function)(\s+)(\w+)/, ["storage", "", "function"]], // uno por grupo
  [/"/, "string-punctuation", "@dstring"],      // además entra a otro estado
  [/\w+/, { cases: { "@keywords": "keyword", "@default": "variable" } }], // según una lista de words
  { include: "@values" },                       // inserta las reglas de otro estado
],
dstring: [
  [/\\./, "escape"],
  [/"/, "string-punctuation", "@pop"],          // vuelve al estado anterior
  [/[^"\\]+/, "string"],
  [/$/, "", "@pop"],                            // sin cerrar: termina con la línea
],
```

- El motor lee **línea por línea**: una regex nunca ve el salto de línea. Lo que ocupa varias líneas necesita un estado.
- `""` es texto normal.
- Con un token por grupo, los grupos deben cubrir todo el texto, sin huecos ni grupos anidados. Para agrupar sin capturar usa `(?:...)`.
- Para cambiar un estado por otro: `["@pop", "@otro"]`.

### Cierres que dependen de la apertura

Lua abre un string con `[==[` y lo cierra con `]==]`, con el mismo número de `=`. El estado guarda el texto capturado, y una regla **escrita como string** lo usa con `$1`:

```ts
[/\[(=*)\[/, "string-punctuation", "@long.$1"],
// ...
long: [["\\]$1\\]", "string-punctuation", "@pop"], [/[^\]]+|\]/, "string"]],
```

### Piezas ya escritas

`src/langs/shared.ts` tiene `quoted` (contenido de un string), `slashComments` y `comment` (`//` y `/* */`) y `NUMBER`. Si tu lenguaje tiene otra sintaxis, escribe sus reglas; no fuerces las piezas.

`quoted("'")` es el contenido de un estado: hace falta otra regla que entre a él. Recibe opciones:

- `multiline: true`, si el string ocupa varias líneas.
- `escapes`, si los escapes tienen más de una letra: `/\\(?:x[\da-fA-F]{2}|.)/`.
- `extra`, con las reglas de interpolación, que van primero.

### Elegir tokens

Los nombres están en `src/themes/tokens.ts`. Si escribes uno que no existe, el error lo dice. Los más usados:

| Token | Para |
|---|---|
| `comment`, `string`, `string-punctuation`, `escape`, `number` | Lo básico. La comilla va aparte del contenido |
| `keyword` | Control: `if`, `return`, `for` |
| `storage` | Declaraciones: `const`, `function`, `class` |
| `constant`, `language-variable` | `true` y `null`; `this` y `self` |
| `function`, `builtin-function` | Funciones propias y del lenguaje |
| `type`, `builtin` | Tipos propios y del lenguaje |
| `variable`, `parameter`, `property`, `object` | Nombres |
| `operator`, `punctuation`, `accessor` | Signos. `accessor` es el punto de `a.b` |

Shiki no siempre sigue esta lógica. Cuando un token no da el color esperado, `pnpm compare lua --losses=20` sugiere el que más se acerca en todos los temas principales.

Si ninguno sirve, mira "Agregar un token" en la sección 5.

## 4. Escribir los tests

Cada línea de código lleva debajo sus anotaciones:

```
local x = 10
// <- storage
//        ^^ number
```

- `^^` apunta a la línea de código anterior, en la misma columna.
- `// <-` apunta a la primera columna. La segunda columna no se puede anotar.
- `texto` es texto normal.
- Las anotaciones empiezan siempre con `//`, use lo que use el lenguaje para comentar.

Edita `basico.txt` con lo común y agrega `invalido.txt` con código a medias: un string sin cerrar, un bloque sin cerrar. Lo que sigue debajo se tiene que ver bien.

```
pnpm test
pnpm test:fuzz
```

El fuzzing pasa texto aleatorio por todas las reglas. Si una tarda demasiado, revisa la sección 6.

## 5. Medir contra Shiki

```
pnpm compare lua --losses=20
```

La meta es **95 %** en los cinco temas principales. Cada línea de `--losses` dice qué porcentaje se pierde, qué token salió, de qué regla, y cuál se acercaría más:

```
1.20 % 5 temas  variable (lua.root.9)  ←  ... support.function.lua  [mejor: builtin-function]
```

Cuando la diferencia está en uno o dos temas, la línea dice cuáles en vez de cuántos. Empieza por las primeras. El comando también escribe un reporte con Solune y Shiki lado a lado.

Si `mejor` es el mismo token que ya usas, ninguno acierta en todos los temas. Puedes aceptar la diferencia, elegir el token que salva el tema más bajo o agregar uno.

La muestra la elegiste tú, así que el resultado es optimista. Para una medida seria, agrega dos repos públicos a `ONLY`, en `compare/corpus.ts`, y descárgalos:

```ts
"dueño/repo": ["lua"],
```

```
pnpm corpus dueño/repo
pnpm compare lua --losses=20
```

Al terminar, mide con archivos que no hayas mirado. Si baja mucho, hay reglas ajustadas solo a lo que viste. La variable de entorno `SOLUNE_HOLDOUT=1` elige otros archivos:

```powershell
$env:SOLUNE_HOLDOUT=1; pnpm compare lua; $env:SOLUNE_HOLDOUT=$null
```

```bash
SOLUNE_HOLDOUT=1 pnpm compare lua
```

### Agregar un token

Cambia la API pública y todos los temas, así que es el último recurso: solo si el lenguaje no llega a la meta sin él. Se agrega en `src/themes/tokens.ts`:

```ts
"library-method": { inherits: "function", scopes: "source.lua support.function.any-method.lua", only: [".lua"] },
```

- `inherits`: el token del que toma el color si un tema no lo define.
- `scopes`: lo que muestra `--losses` a la derecha de `←`. De ahí sale su color en cada tema.
- `only`: evita que se sugiera para otros lenguajes.

Después ejecuta `pnpm themes:build`.

### Cuándo parar

No hace falta copiar a Shiki en todo. Si acercarse exige una regla ilegible, deja la simple.

## 6. Reglas que evitan problemas

- **Contagio:** todo string de una línea se cierra con `[/$/, "", "@pop"]`.
- **Interpolación:** `${...}` entra a un estado que cuenta sus propias llaves. Nunca entres a `@root` desde dentro de un string.
- **Regex lentas:** no repitas un grupo que ya repite por dentro, como `(a+)+`.
- **Lookahead y lookbehind con máximo:** `(?=\s{0,20}\()` y no `(?=\s*\()`. Sin máximo, una línea enorme cuesta tiempo cuadrático.
- **Palabras completas:** las regex no miran hacia atrás por sí solas. Si una regla puede empezar a mitad de un nombre, agrega `(?<!\w)`.
- **Sin `\p{L}` ni otras clases Unicode:** cada una obliga al navegador a compilar tablas enormes y la primera llamada tarda 4 veces más. Para letras con acento o de otros alfabetos, usa `[\w\xC0-\u{10FFFF}]`.
- **Sin flags:** solo se admite `u`. Para un lenguaje sin mayúsculas, usa `ignoreCase: true`.

## 7. Lista final

- [ ] `pnpm typecheck`, `pnpm test` y `pnpm test:fuzz` pasan
- [ ] `pnpm compare <lenguaje>` muestra ✓
- [ ] `pnpm size`: el lenguaje pesa menos de 6 KB; lo normal son 2 KB
- [ ] Revisaste a ojo el resultado en el playground, con un tema claro y uno oscuro
- [ ] Los alias habituales están en `aliases` (`py`, `rs`...)
