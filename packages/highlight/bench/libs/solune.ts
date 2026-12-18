import { createHighlighter } from "@solune/highlight";
import bash from "@solune/highlight/langs/bash";
import css from "@solune/highlight/langs/css";
import html from "@solune/highlight/langs/html";
import json from "@solune/highlight/langs/json";
import tsx from "@solune/highlight/langs/tsx";
import typescript from "@solune/highlight/langs/typescript";
import { expose } from "../shared.ts";

const all = { bash, css, html, json, tsx, typescript };
expose((langs) => {
  const hl = createHighlighter({ langs: langs.map((l) => all[l]) });
  return (code, lang) => hl.html(code, { lang });
});
