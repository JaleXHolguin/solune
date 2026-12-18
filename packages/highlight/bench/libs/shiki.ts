// La configuración más rápida de Shiki sin await: motor de regex en JavaScript
// y solo los lenguajes y el tema que se usan.
import { createHighlighterCoreSync } from "shiki/core";
import { createJavaScriptRegexEngine } from "shiki/engine/javascript";
import bash from "shiki/langs/bash.mjs";
import css from "shiki/langs/css.mjs";
import html from "shiki/langs/html.mjs";
import json from "shiki/langs/json.mjs";
import tsx from "shiki/langs/tsx.mjs";
import typescript from "shiki/langs/typescript.mjs";
import theme from "shiki/themes/one-dark-pro.mjs";
import { expose } from "../shared.ts";

const all = { bash, css, html, json, tsx, typescript };
expose((langs) => {
  const hl = createHighlighterCoreSync({ themes: [theme], langs: langs.map((l) => all[l]), engine: createJavaScriptRegexEngine() });
  return (code, lang) => hl.codeToHtml(code, { lang, theme: "one-dark-pro" });
});
