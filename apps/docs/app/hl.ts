// El resaltador que se usa al compilar la web. No llega al navegador.
import { createHighlighter } from "../../../packages/highlight/src/core/index.ts";
import astro from "../../../packages/highlight/src/langs/astro.ts";
import bash from "../../../packages/highlight/src/langs/bash.ts";
import css from "../../../packages/highlight/src/langs/css.ts";
import html from "../../../packages/highlight/src/langs/html.ts";
import json from "../../../packages/highlight/src/langs/json.ts";
import python from "../../../packages/highlight/src/langs/python.ts";
import rust from "../../../packages/highlight/src/langs/rust.ts";
import sql from "../../../packages/highlight/src/langs/sql.ts";
import svelte from "../../../packages/highlight/src/langs/svelte.ts";
import tsx from "../../../packages/highlight/src/langs/tsx.ts";
import typescript from "../../../packages/highlight/src/langs/typescript.ts";
import vue from "../../../packages/highlight/src/langs/vue.ts";

export const hl = createHighlighter({ langs: [typescript, tsx, vue, svelte, astro, css, bash, json, html, python, rust, sql] });
