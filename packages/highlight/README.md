# Solune Highlight

**English** · [Español](https://github.com/JaleXHolguin/solune/blob/main/packages/highlight/README.es.md)

A **light, synchronous** syntax highlighter that uses the Shiki themes as CSS variables.

- **Synchronous:** no `await` and no WASM. It works on the server, in the browser and in React Server Components.
- **Light:** a 2.8 KB engine and languages of 1.7 KB on average (gzip). You load only the ones you use.
- **Close to Shiki:** with the same theme, at least 95 % of the characters get the same color in the main themes, with [a few exceptions](#similarity-to-shiki).
- **Themes in CSS:** change a color with one line, without JavaScript.
- **No dependencies.**

## Installation

```bash
npm install @solune/highlight
```

It is an ESM package and needs Node 20 or later. In the browser its regexes use lookbehind: Safari 16.4 or later.

## Docs and playground

The docs are at [solune-highlight.vercel.app](https://solune-highlight.vercel.app/en/). The guide is at `/en/guide/`. At `/en/themes/` you build a light and dark theme pair and copy its CSS, with `.light` and `.dark` classes or with `data-theme`, as plain CSS or for Tailwind v4. The measurements, with a live test, are at `/en/benchmarks/`. At `/en/playground/` you try your code with any language and theme and compare it with Shiki.

To work on the site, run `pnpm dev` at the root of the repository (`http://127.0.0.1:5199/`). It is built with Astro: `pnpm --filter docs build` writes to `apps/docs/dist/` pages that already contain the text and the highlighted code, and work without JavaScript. Only the interactive parts (the theme reel, the tabs, the theme maker, the benchmarks and the copy buttons) hydrate as React islands.

## Usage

```ts
import { createHighlighter } from "@solune/highlight";
import tsx from "@solune/highlight/langs/tsx";
import bash from "@solune/highlight/langs/bash";
import "@solune/highlight/base.css";
import "@solune/highlight/themes/github-dark.css";

const hl = createHighlighter({ langs: [tsx, bash] });

const html = hl.html("const x = 1", { lang: "tsx" });
```

Create the highlighter once and reuse it: the first call prepares the rules and the next ones are much faster.

| Method | Returns |
|---|---|
| `hl.html(code, options)` | A string with `<pre class="sol"><code>...` and the escaped code |
| `hl.hast(code, options)` | A HAST tree, for rehype and MDX |
| `hl.tokens(code, options)` | `{ text, token }[][]`, one list per line |
| `hl.addLang(language)` | Nothing: it adds a language |

| Option | What it does |
|---|---|
| `lang` | Name or alias of the language. If it isn't loaded, the code comes out without colors |
| `lineNumbers` | Shows line numbers |
| `highlightLines` | Lines to highlight, from 1: `[2, 5]` |
| `maxLineLength` | Longer lines come out without colors. Default: 20,000 |
| `debugRules` | Adds to each part the rule that painted it |

### In React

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

React creates each element and escapes the text: there is no need for `dangerouslySetInnerHTML`. It works the same in a Server Component: the browser only gets HTML and CSS. The guide has the same component for Next.js, Vue, Svelte, Astro and Vite.

### Markdown

`markdown` and `mdx` highlight code blocks with the languages you have loaded. They bring none, so your bundle doesn't grow:

```ts
const hl = createHighlighter({ langs: [markdown, tsx, bash] });
```

`html`, `vue`, `svelte` and `astro` do bring CSS and JavaScript or TypeScript, because they always need them.

## Themes

Always load `base.css` and a theme:

```css
@import "@solune/highlight/base.css";
@import "@solune/highlight/themes/one-dark-pro.css";
```

**Automatic light and dark.** A pair follows the system preference. The `light` and `dark` classes on a container force one:

```css
@import "@solune/highlight/themes/pairs/github.css";
```

**Change colors.** Each theme is a block of variables:

```css
.sol {
  --sol-keyword: #ffb224;
  --sol-comment-style: normal;
  --sol-font-size: 13px;
}
```

**Your own theme.** Eight variables are enough; the rest inherit from them:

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
<summary>The 64 themes and 17 pairs</summary>

**Themes:** andromeeda, ayu-dark, ayu-light, ayu-mirage, catppuccin-frappe, catppuccin-latte, catppuccin-macchiato, catppuccin-mocha, dark-plus, dracula, dracula-soft, everforest-dark, everforest-light, github-dark, github-dark-default, github-dark-dimmed, github-dark-high-contrast, github-light, github-light-default, github-light-high-contrast, gruvbox-dark-hard, gruvbox-dark-medium, gruvbox-dark-soft, gruvbox-light-hard, gruvbox-light-medium, gruvbox-light-soft, horizon, horizon-bright, houston, kanagawa-dragon, kanagawa-lotus, kanagawa-wave, laserwave, light-plus, material-theme, material-theme-darker, material-theme-lighter, material-theme-ocean, material-theme-palenight, min-dark, min-light, monokai, night-owl, night-owl-light, nord, one-dark-pro, one-light, plastic, poimandres, red, rose-pine, rose-pine-dawn, rose-pine-moon, slack-dark, slack-ochin, snazzy-light, solarized-dark, solarized-light, synthwave-84, tokyo-night, vesper, vitesse-black, vitesse-dark, vitesse-light.

**Pairs** (`themes/pairs/<name>.css`): ayu, catppuccin, everforest, github, github-default, github-high-contrast, gruvbox, kanagawa, material-theme, min, night-owl, one, plus, rose-pine, slack, solarized, vitesse.

</details>

The Shiki themes with a non-permissive license (`aurora-x`) are left out. The license notices of the others are in `dist/css/NOTICE`.

## Languages

`astro`, `bash`, `c`, `cpp`, `csharp`, `css`, `dart`, `diff`, `dockerfile`, `elixir`, `go`, `graphql`, `haskell`, `hcl`, `html`, `ini`, `java`, `javascript`, `json`, `jsonc`, `jsx`, `kotlin`, `lua`, `makefile`, `markdown`, `mdx`, `nginx`, `php`, `powershell`, `prisma`, `proto`, `python`, `r`, `ruby`, `rust`, `scala`, `scss`, `solidity`, `sql`, `svelte`, `swift`, `toml`, `tsx`, `typescript`, `vue`, `xml`, `yaml`, `zig`.

Import them by name: `@solune/highlight/langs/rust`. Each one knows its usual aliases (`ts`, `py`, `sh`, `yml`...). `css` and `scss` understand the Tailwind directives.

### Write your own

A language is a list of short rules: a regex, the token it gets and, when needed, the state it moves to.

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

The full guide is in [docs/create-a-language.md](https://github.com/JaleXHolguin/solune/blob/main/packages/highlight/docs/create-a-language.md).

## Performance

Shiki is measured in its fastest setup without `await`: the JavaScript regex engine and only the languages and theme it needs. Every measurement uses the same real code, and each one runs in a new process or page.

**First call, tsx** (200 lines, in ms)

| Environment | Solune | Shiki | highlight.js | Prism | vs. Shiki |
|---|---|---|---|---|---|
| node 24.21.0 | 6.8 | 208 | 18 | 8.2 | 31× |
| chrome 159.0.8154.108 | 5.9 | 126 | 12 | 4.5 | 21× |
| firefox 159.0 | 12 | 166 | 19 | 7.7 | 14× |
| webkit 27.2 | 6.0 | 785 | 13 | 4.0 | 131× |

**Warm, tsx** (200 lines, in ms)

| Environment | Solune | Shiki | highlight.js | Prism | vs. Shiki |
|---|---|---|---|---|---|
| node 24.21.0 | 0.5 | 2.5 | 1.5 | 0.6 | 5.3× |
| chrome 159.0.8154.108 | 0.3 | 2.1 | 1.1 | 0.6 | 6.1× |
| firefox 159.0 | 0.6 | 2.7 | 1.6 | 0.7 | 4.6× |
| webkit 27.2 | 0.5 | 2.4 | 1.5 | 0.7 | 4.7× |

**Docs page, 20 blocks** (1,170 lines, in ms)

| Environment | Solune | Shiki | highlight.js | Prism | vs. Shiki |
|---|---|---|---|---|---|
| node 24.21.0 | 19 | 546 | 36 | 29 | 29× |
| chrome 159.0.8154.108 | 15 | 381 | 32 | 16 | 25× |
| firefox 159.0 | 34 | 537 | 42 | 30 | 16× |
| webkit 27.2 | 15 | 1596 | 31 | 14 | 106× |

Median of 9 runs.

Against Prism: on the first call, Prism wins in the browsers and Solune in Node; once running, Solune is a bit faster. Neither of them, nor highlight.js, uses the Shiki themes.

To repeat it: `pnpm corpus && pnpm build && pnpm bench`.

## Similarity to Shiki

Percentage of characters with the same color and style, not counting whitespace, on real code from public repositories:

| Language | github-light | one-dark-pro | dark-plus | catppuccin-mocha |
|---|---|---|---|---|
| astro | 98.4 | 98.7 | 99.3 | 98.0 |
| bash | 98.6 | 97.6 | 98.7 | 95.5 |
| c | 99.6 | 97.3 | 96.8 | 99.1 |
| cpp | 98.6 | 96.7 | 98.1 | 97.3 |
| csharp | 99.3 | 98.8 | 97.6 | 98.3 |
| css | 98.5 | 98.1 | 99.1 | 97.4 |
| dart | 99.2 | 99.5 | 99.6 | 99.1 |
| diff | 100.0 | 100.0 | 100.0 | 98.3 |
| dockerfile | 100.0 | 97.3 | 99.9 | 99.9 |
| elixir | 99.4 | 99.2 | 99.7 | 99.4 |
| go | 98.5 | 97.9 | 97.2 | 99.4 |
| graphql | 96.4 | 96.8 | 96.4 | 90.6 |
| haskell | 99.9 | 99.9 | 99.8 | 98.6 |
| hcl | 100.0 | 99.8 | 99.8 | 99.1 |
| html | 99.8 | 99.6 | 99.8 | 97.4 |
| ini | 100.0 | 100.0 | 100.0 | 96.4 |
| java | 98.2 | 98.8 | 98.7 | 97.8 |
| javascript | 99.4 | 99.2 | 99.2 | 97.2 |
| json | 100.0 | 100.0 | 100.0 | 100.0 |
| jsonc | 100.0 | 100.0 | 100.0 | 100.0 |
| jsx | 98.1 | 99.6 | 99.7 | 98.8 |
| kotlin | 97.7 | 97.9 | 98.1 | 97.9 |
| lua | 99.0 | 96.3 | 98.8 | 96.5 |
| makefile | 99.9 | 99.8 | 99.9 | 99.4 |
| markdown | 97.9 | 97.3 | 98.5 | 97.1 |
| mdx | 81.8 | 75.4 | 82.2 | 77.1 |
| nginx | 99.5 | 99.5 | 99.5 | 98.9 |
| php | 98.3 | 98.3 | 98.6 | 96.2 |
| powershell | 99.0 | 96.7 | 97.9 | 98.0 |
| prisma | 99.7 | 99.7 | 99.6 | 99.7 |
| proto | 99.6 | 99.7 | 99.7 | 99.7 |
| python | 99.6 | 98.9 | 99.4 | 95.8 |
| r | 100.0 | 99.9 | 100.0 | 99.2 |
| ruby | 97.9 | 95.8 | 98.1 | 97.5 |
| rust | 99.9 | 99.7 | 99.8 | 97.3 |
| scala | 100.0 | 99.3 | 100.0 | 99.2 |
| scss | 97.0 | 97.2 | 96.4 | 95.1 |
| solidity | 99.6 | 98.7 | 99.7 | 98.3 |
| sql | 96.9 | 96.6 | 97.0 | 96.7 |
| svelte | 98.7 | 98.5 | 99.0 | 96.8 |
| swift | 98.4 | 97.5 | 97.7 | 98.0 |
| toml | 100.0 | 100.0 | 100.0 | 99.9 |
| tsx | 99.2 | 99.5 | 99.0 | 94.2 |
| typescript | 99.4 | 98.7 | 98.9 | 95.1 |
| vue | 98.3 | 98.6 | 98.5 | 96.9 |
| xml | 99.9 | 99.9 | 99.9 | 99.9 |
| yaml | 99.9 | 99.9 | 99.9 | 99.9 |
| zig | 100.0 | 100.0 | 99.9 | 99.0 |

- **Exceptions:** in `catppuccin-mocha`, seven languages (javascript, typescript, jsx, tsx, bash, graphql and scss) have a 90 % target. That theme uses shades that depend on the context.
- **`mdx`:** the difference is on purpose. In `.mdx`, Shiki paints bold and italic as plain text, and links as strings. Solune highlights that text the same as in `.md`.
- **`sql`:** also on purpose. Shiki leaves `true`, `false` and what goes inside `ARRAY[...]` without color, and Solune highlights them.
- **On files that were not used to write the rules** the result is similar for almost all of them. The lowest are `scss` in `catppuccin-mocha` (90 to 92 %) and `sql` (94 to 95 %).
- **Other themes:** without counting `mdx`, 97 % of the language and theme combinations reach 90 %. The least faithful are `night-owl`, `night-owl-light`, `everforest-*`, `synthwave-84`, `poimandres` and `tokyo-night`, which drop much lower in some languages.

## License

MIT. The themes keep their authors' licenses.
