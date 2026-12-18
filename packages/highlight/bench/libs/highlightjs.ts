import hljs from "highlight.js/lib/core";
import bash from "highlight.js/lib/languages/bash";
import css from "highlight.js/lib/languages/css";
import javascript from "highlight.js/lib/languages/javascript";
import json from "highlight.js/lib/languages/json";
import typescript from "highlight.js/lib/languages/typescript";
import xml from "highlight.js/lib/languages/xml";
import { expose } from "../shared.ts";

// tsx va dentro de typescript; html se llama xml y usa css y javascript
const all = { bash: { bash }, css: { css }, html: { xml, css, javascript }, json: { json }, tsx: { typescript, xml }, typescript: { typescript } };
const names: Record<string, string> = { html: "xml", tsx: "typescript" };
expose((langs) => {
  const hl = hljs.newInstance();
  for (const lang of langs) for (const [name, rules] of Object.entries(all[lang])) hl.registerLanguage(name, rules);
  return (code, lang) => hl.highlight(code, { language: names[lang] ?? lang }).value;
});
