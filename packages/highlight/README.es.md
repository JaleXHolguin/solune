# Solune Highlight

[English](https://github.com/JaleXHolguin/solune/blob/main/packages/highlight/README.md) · **Español**

Resaltador de sintaxis **liviano y síncrono**, con los temas de Shiki convertidos a variables CSS.

- **Síncrono:** sin `await` y sin WASM. Sirve en el servidor, en el navegador y en React Server Components.
- **Liviano:** motor de 2,8 KB y lenguajes de 1,7 KB de media (gzip). Cargas solo los que usas.
- **Parecido a Shiki:** con el mismo tema, coincide el color de al menos el 95 % de los caracteres en los temas principales, con [unas pocas excepciones](#parecido-con-shiki).
- **Temas en CSS:** cambias un color con una línea, sin JavaScript.
- **Sin dependencias.**

## Instalación

```bash
npm install @solune/highlight
```

Es un paquete ESM y necesita Node 20 o posterior. En el navegador usa lookbehind en las regex: Safari 16.4 o posterior.

## Documentación y playground

La documentación está en [solune-highlight.vercel.app](https://solune-highlight.vercel.app/). La guía está en `/guia/` (en inglés, `/en/guide/`); en `/temas/` creas una pareja de temas clara y oscura y copias su CSS, con clases `.light` y `.dark` o con `data-theme`, en CSS normal o para Tailwind v4; y las medidas, con una prueba en vivo, en `/benchmarks/`. En `/playground/` pruebas tu código con cualquier lenguaje y tema, y lo comparas con Shiki.

Para trabajar en la web, ejecuta `pnpm dev` en la raíz del repositorio (`http://127.0.0.1:5199/`). Está hecha con Astro: `pnpm --filter docs build` genera en `apps/docs/dist/` páginas que ya traen el texto y el código resaltado, y funcionan sin JavaScript. Solo lo interactivo (el carrete de temas, las pestañas, el creador de temas, los benchmarks y los botones de copiar) se hidrata como isla de React.

## Uso

```ts
import { createHighlighter } from "@solune/highlight";
import tsx from "@solune/highlight/langs/tsx";
import bash from "@solune/highlight/langs/bash";
import "@solune/highlight/base.css";
import "@solune/highlight/themes/github-dark.css";

const hl = createHighlighter({ langs: [tsx, bash] });

const html = hl.html("const x = 1", { lang: "tsx" });
```

Crea el resaltador una sola vez y reutilízalo: la primera llamada prepara las reglas y las siguientes son mucho más rápidas.

| Método | Devuelve |
|---|---|
| `hl.html(code, opciones)` | Un string con `<pre class="sol"><code>...` y el código escapado |
| `hl.hast(code, opciones)` | Un árbol HAST, para rehype y MDX |
| `hl.tokens(code, opciones)` | `{ text, token }[][]`, una lista por línea |
| `hl.addLang(lenguaje)` | Nada: agrega un lenguaje |

| Opción | Para qué sirve |
|---|---|
| `lang` | Nombre o alias del lenguaje. Si no está cargado, el código sale sin colores |
| `lineNumbers` | Muestra los números de línea |
| `highlightLines` | Líneas a destacar, desde 1: `[2, 5]` |
| `maxLineLength` | Las líneas más largas salen sin colores. Por defecto, 20 000 |
| `debugRules` | Agrega a cada parte la regla que la pintó |

### En React

```tsx
import { Fragment } from "react";
import { createHighlighter } from "@solune/highlight";
import tsx from "@solune/highlight/langs/tsx";

const hl = createHighlighter({ langs: [tsx] });

export function CodeBlock({ code, lang }: { code: string; lang: string }) {
  return (
    <pre className="sol">
      <code>
        {hl.tokens(code, { lang }).map((line, i) => (
          <Fragment key={i}>
            {line.map(({ text, token }, j) => (
              <span key={j} className={token && `sol-${token}`}>{text}</span>
            ))}
            {"\n"}
          </Fragment>
        ))}
      </code>
    </pre>
  );
}
```

React crea cada elemento y escapa el texto: no hace falta `dangerouslySetInnerHTML`. Funciona igual en un Server Component: el navegador solo recibe HTML y CSS. La guía tiene el mismo componente para Next.js, Vue, Svelte, Astro y Vite.

### Markdown

`markdown` y `mdx` resaltan los bloques de código con los lenguajes que hayas cargado. No traen ninguno, para no hacer crecer tu bundle:

```ts
const hl = createHighlighter({ langs: [markdown, tsx, bash] });
```

`html`, `vue`, `svelte` y `astro` sí traen CSS y JavaScript o TypeScript, porque siempre los necesitan.

## Temas

Carga siempre `base.css` y un tema:

```css
@import "@solune/highlight/base.css";
@import "@solune/highlight/themes/one-dark-pro.css";
```

**Claro y oscuro automático.** Una pareja sigue la preferencia del sistema. Las clases `light` y `dark` en un contenedor fuerzan una:

```css
@import "@solune/highlight/themes/pairs/github.css";
```

**Cambiar colores.** Cada tema es un bloque de variables:

```css
.sol {
  --sol-keyword: #ffb224;
  --sol-comment-style: normal;
  --sol-font-size: 13px;
}
```

**Un tema propio.** Con ocho variables basta; las demás heredan de ellas:

```css
.sol {
  --sol-bg: #0a0a0b;
  --sol-fg: #ededed;
  --sol-comment: #8a8a8a;
  --sol-keyword: #ffb224;
  --sol-string: #a3e635;
  --sol-number: #f97316;
  --sol-function: #60a5fa;
  --sol-type: #c084fc;
}
```

<details>
<summary>Los 64 temas y las 17 parejas</summary>

**Temas:** andromeeda, ayu-dark, ayu-light, ayu-mirage, catppuccin-frappe, catppuccin-latte, catppuccin-macchiato, catppuccin-mocha, dark-plus, dracula, dracula-soft, everforest-dark, everforest-light, github-dark, github-dark-default, github-dark-dimmed, github-dark-high-contrast, github-light, github-light-default, github-light-high-contrast, gruvbox-dark-hard, gruvbox-dark-medium, gruvbox-dark-soft, gruvbox-light-hard, gruvbox-light-medium, gruvbox-light-soft, horizon, horizon-bright, houston, kanagawa-dragon, kanagawa-lotus, kanagawa-wave, laserwave, light-plus, material-theme, material-theme-darker, material-theme-lighter, material-theme-ocean, material-theme-palenight, min-dark, min-light, monokai, night-owl, night-owl-light, nord, one-dark-pro, one-light, plastic, poimandres, red, rose-pine, rose-pine-dawn, rose-pine-moon, slack-dark, slack-ochin, snazzy-light, solarized-dark, solarized-light, synthwave-84, tokyo-night, vesper, vitesse-black, vitesse-dark, vitesse-light.

**Parejas** (`themes/pairs/<nombre>.css`): ayu, catppuccin, everforest, github, github-default, github-high-contrast, gruvbox, kanagawa, material-theme, min, night-owl, one, plus, rose-pine, slack, solarized, vitesse.

</details>

Faltan los temas de Shiki con licencia no permisiva (`aurora-x`). Los avisos de licencia de los demás van en `dist/css/NOTICE`.

## Lenguajes

`astro`, `bash`, `c`, `cpp`, `csharp`, `css`, `dart`, `diff`, `dockerfile`, `elixir`, `go`, `graphql`, `haskell`, `hcl`, `html`, `ini`, `java`, `javascript`, `json`, `jsonc`, `jsx`, `kotlin`, `lua`, `makefile`, `markdown`, `mdx`, `nginx`, `php`, `powershell`, `prisma`, `proto`, `python`, `r`, `ruby`, `rust`, `scala`, `scss`, `solidity`, `sql`, `svelte`, `swift`, `toml`, `tsx`, `typescript`, `vue`, `xml`, `yaml`, `zig`.

Se importan por nombre: `@solune/highlight/langs/rust`. Cada uno reconoce sus alias habituales (`ts`, `py`, `sh`, `yml`...). `css` y `scss` entienden las directivas de Tailwind.

### Crear el tuyo

Un lenguaje es una lista de reglas cortas: una regex, el token que le toca y, si hace falta, el estado al que pasa.

```ts
import { defineLanguage } from "@solune/highlight/define";

export default defineLanguage({
  name: "mini",
  words: { keywords: ["if", "else", "return"] },
  states: {
    root: [
      [/\/\/.*/, "comment"],
      [/"/, "string-punctuation", "@string"],
      [/\d+/, "number"],
      [/\w+/, { cases: { "@keywords": "keyword", "@default": "variable" } }],
    ],
    string: [
      [/\\./, "escape"],
      [/"/, "string-punctuation", "@pop"],
      [/[^"\\]+/, "string"],
      [/$/, "", "@pop"],
    ],
  },
});
```

La guía completa está en [docs/crear-un-lenguaje.md](https://github.com/JaleXHolguin/solune/blob/main/packages/highlight/docs/crear-un-lenguaje.md).

## Rendimiento

Shiki se mide en su configuración más rápida sin `await`: motor de regex en JavaScript y solo los lenguajes y el tema necesarios. Todas las medidas usan el mismo código real, y cada una usa un proceso o una página nuevos.

**Primera llamada, tsx** (200 líneas, en ms)

| Entorno | Solune | Shiki | highlight.js | Prism | Frente a Shiki |
|---|---|---|---|---|---|
| node 24.21.0 | 6,8 | 208 | 18 | 8,2 | 31× |
| chrome 159.0.8154.108 | 5,9 | 126 | 12 | 4,5 | 21× |
| firefox 159.0 | 12 | 166 | 19 | 7,7 | 14× |
| webkit 27.2 | 6,0 | 785 | 13 | 4,0 | 131× |

**Caliente, tsx** (200 líneas, en ms)

| Entorno | Solune | Shiki | highlight.js | Prism | Frente a Shiki |
|---|---|---|---|---|---|
| node 24.21.0 | 0,5 | 2,5 | 1,5 | 0,6 | 5,3× |
| chrome 159.0.8154.108 | 0,3 | 2,1 | 1,1 | 0,6 | 6,1× |
| firefox 159.0 | 0,6 | 2,7 | 1,6 | 0,7 | 4,6× |
| webkit 27.2 | 0,5 | 2,4 | 1,5 | 0,7 | 4,7× |

**Página de docs, 20 bloques** (1170 líneas, en ms)

| Entorno | Solune | Shiki | highlight.js | Prism | Frente a Shiki |
|---|---|---|---|---|---|
| node 24.21.0 | 19 | 546 | 36 | 29 | 29× |
| chrome 159.0.8154.108 | 15 | 381 | 32 | 16 | 25× |
| firefox 159.0 | 34 | 537 | 42 | 30 | 16× |
| webkit 27.2 | 15 | 1596 | 31 | 14 | 106× |

Mediana de 9 corridas.

Frente a Prism: la primera vez, Prism gana en los navegadores y Solune en Node; una vez en marcha, Solune es algo más rápido. Ninguno de los dos, ni highlight.js, usa los temas de Shiki.

Para repetirlo: `pnpm corpus && pnpm build && pnpm bench`.

## Parecido con Shiki

Porcentaje de caracteres con el mismo color y estilo, sin contar espacios, en código real de repositorios públicos:

| Lenguaje | github-light | one-dark-pro | dark-plus | catppuccin-mocha |
|---|---|---|---|---|
| astro | 98,4 | 98,7 | 99,3 | 98,0 |
| bash | 98,6 | 97,6 | 98,7 | 95,5 |
| c | 99,6 | 97,3 | 96,8 | 99,1 |
| cpp | 98,6 | 96,7 | 98,1 | 97,3 |
| csharp | 99,3 | 98,8 | 97,6 | 98,3 |
| css | 98,5 | 98,1 | 99,1 | 97,4 |
| dart | 99,2 | 99,5 | 99,6 | 99,1 |
| diff | 100,0 | 100,0 | 100,0 | 98,3 |
| dockerfile | 100,0 | 97,3 | 99,9 | 99,9 |
| elixir | 99,4 | 99,2 | 99,7 | 99,4 |
| go | 98,5 | 97,9 | 97,2 | 99,4 |
| graphql | 96,4 | 96,8 | 96,4 | 90,6 |
| haskell | 99,9 | 99,9 | 99,8 | 98,6 |
| hcl | 100,0 | 99,8 | 99,8 | 99,1 |
| html | 99,8 | 99,6 | 99,8 | 97,4 |
| ini | 100,0 | 100,0 | 100,0 | 96,4 |
| java | 98,2 | 98,8 | 98,7 | 97,8 |
| javascript | 99,4 | 99,2 | 99,2 | 97,2 |
| json | 100,0 | 100,0 | 100,0 | 100,0 |
| jsonc | 100,0 | 100,0 | 100,0 | 100,0 |
| jsx | 98,1 | 99,6 | 99,7 | 98,8 |
| kotlin | 97,7 | 97,9 | 98,1 | 97,9 |
| lua | 99,0 | 96,3 | 98,8 | 96,5 |
| makefile | 99,9 | 99,8 | 99,9 | 99,4 |
| markdown | 97,9 | 97,3 | 98,5 | 97,1 |
| mdx | 81,8 | 75,4 | 82,2 | 77,1 |
| nginx | 99,5 | 99,5 | 99,5 | 98,9 |
| php | 98,3 | 98,3 | 98,6 | 96,2 |
| powershell | 99,0 | 96,7 | 97,9 | 98,0 |
| prisma | 99,7 | 99,7 | 99,6 | 99,7 |
| proto | 99,6 | 99,7 | 99,7 | 99,7 |
| python | 99,6 | 98,9 | 99,4 | 95,8 |
| r | 100,0 | 99,9 | 100,0 | 99,2 |
| ruby | 97,9 | 95,8 | 98,1 | 97,5 |
| rust | 99,9 | 99,7 | 99,8 | 97,3 |
| scala | 100,0 | 99,3 | 100,0 | 99,2 |
| scss | 97,0 | 97,2 | 96,4 | 95,1 |
| solidity | 99,6 | 98,7 | 99,7 | 98,3 |
| sql | 96,9 | 96,6 | 97,0 | 96,7 |
| svelte | 98,7 | 98,5 | 99,0 | 96,8 |
| swift | 98,4 | 97,5 | 97,7 | 98,0 |
| toml | 100,0 | 100,0 | 100,0 | 99,9 |
| tsx | 99,2 | 99,5 | 99,0 | 94,2 |
| typescript | 99,4 | 98,7 | 98,9 | 95,1 |
| vue | 98,3 | 98,6 | 98,5 | 96,9 |
| xml | 99,9 | 99,9 | 99,9 | 99,9 |
| yaml | 99,9 | 99,9 | 99,9 | 99,9 |
| zig | 100,0 | 100,0 | 99,9 | 99,0 |

- **Excepciones:** en `catppuccin-mocha`, siete lenguajes (javascript, typescript, jsx, tsx, bash, graphql y scss) tienen una meta de 90 %. Ese tema usa matices que dependen del contexto.
- **`mdx`:** la diferencia es intencional. En `.mdx`, Shiki pinta la negrita y la cursiva como texto normal, y los enlaces como strings. Solune resalta ese texto igual que en `.md`.
- **`sql`:** también es intencional. Shiki deja sin color `true`, `false` y lo que va dentro de `ARRAY[...]`, y Solune lo resalta.
- **Con archivos que no se usaron al escribir las reglas** el resultado es parecido en casi todos. Los más bajos son `scss` en `catppuccin-mocha` (90 a 92 %) y `sql` (94 a 95 %).
- **Otros temas:** sin contar `mdx`, el 97 % de las combinaciones de lenguaje y tema llega al 90 %. Los menos fieles son `night-owl`, `night-owl-light`, `everforest-*`, `synthwave-84`, `poimandres` y `tokyo-night`, que en algunos lenguajes bajan mucho más.

## Licencia

MIT. Los temas conservan la licencia de sus autores.
