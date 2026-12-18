// Prism registra sus lenguajes al importarlos, así que eso no entra en la medida.
import "./prism-manual.ts";
import Prism from "prismjs";
import "prismjs/components/prism-bash.js";
import "prismjs/components/prism-json.js";
import "prismjs/components/prism-typescript.js";
import "prismjs/components/prism-jsx.js";
import "prismjs/components/prism-tsx.js";
import { expose } from "../shared.ts";

expose(() => (code, lang) => Prism.highlight(code, Prism.languages[lang], lang));
