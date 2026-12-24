<p align="center">
  <a href="https://solune-highlight.vercel.app/en/">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset=".github/assets/solune-dark.svg">
      <img src=".github/assets/solune-light.svg" alt="Solune" width="560">
    </picture>
  </a>
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/@solune/highlight"><img src="https://img.shields.io/npm/v/@solune/highlight?color=d73a49&label=%40solune%2Fhighlight" alt="npm version"></a>
  <img src="https://img.shields.io/badge/engine-2.8%20KB%20gzip-6f42c1" alt="Engine size: 2.8 KB gzip">
  <img src="https://img.shields.io/badge/dependencies-0-22863a" alt="Zero dependencies">
  <a href="LICENSE"><img src="https://img.shields.io/npm/l/@solune/highlight?color=005cc5" alt="MIT license"></a>
</p>

<p align="center">
  <a href="https://solune-highlight.vercel.app/en/guide/"><b>Guide</b></a> ·
  <a href="https://solune-highlight.vercel.app/en/playground/"><b>Playground</b></a> ·
  <a href="https://solune-highlight.vercel.app/en/themes/"><b>Themes</b></a> ·
  <a href="https://solune-highlight.vercel.app/en/benchmarks/"><b>Benchmarks</b></a> ·
  <a href="https://solune-highlight.vercel.app/"><b>Español</b></a>
</p>

---

Solune is a family of small libraries for the web. They ship no runtime dependencies and are styled with plain CSS variables.

## Packages

| Package | What it does | |
|---|---|---|
| [`@solune/highlight`](packages/highlight) | Syntax highlighter with the Shiki themes as CSS variables. 48 languages, 64 themes, no `await`. | [README](packages/highlight/README.md) · [npm](https://www.npmjs.com/package/@solune/highlight) |

## `@solune/highlight` at a glance

```bash
npm install @solune/highlight
```

```ts
import { createHighlighter } from "@solune/highlight";
import tsx from "@solune/highlight/langs/tsx";
import "@solune/highlight/base.css";
import "@solune/highlight/themes/pairs/github.css";

const hl = createHighlighter({ langs: [tsx] });

hl.html('const greet = (name: string) => `Hi, ${name}`;', { lang: "tsx" });
```

- **No `await`.** No WASM either: it runs on the server, in the browser, in React Server Components and on the Edge.
- **Light.** A 2.8 KB engine, and languages of 1.7 KB on average (gzip). You load only the ones you use.
- **Shiki's look.** With the same theme, at least 95 % of the characters get the same color in the main themes.
- **Fast.** The first call is 14 to 130 times faster than Shiki's; [see the benchmarks](https://solune-highlight.vercel.app/en/benchmarks/).
- **Themes in CSS.** 64 themes and 17 light/dark pairs. Change a color with one line, or build your own pair in the [theme maker](https://solune-highlight.vercel.app/en/themes/).

## Repository

| Path | Contents |
|---|---|
| [`packages/highlight`](packages/highlight) | The highlighter: engine, languages, themes, tests and the Shiki comparison |
| [`apps/docs`](apps/docs) | The docs site and playground, built with Astro |

## Development

Requires Node 20 or later and pnpm.

```bash
pnpm install
pnpm dev         # docs site at http://127.0.0.1:5199/
pnpm test        # unit and annotated tests
pnpm typecheck
pnpm build       # package and docs site
```

The package has its own commands for fuzzing, the Shiki comparison, sizes and benchmarks: see [its README](packages/highlight/README.md). To add a language, follow [the guide](packages/highlight/docs/create-a-language.md) ([en español](packages/highlight/docs/crear-un-lenguaje.md)).

## License

[MIT](LICENSE). The themes keep their authors' licenses; see [`NOTICE`](packages/highlight/NOTICE).
