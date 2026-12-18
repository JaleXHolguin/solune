// Lo que calcula la portada en los dos idiomas: las tres salidas de una línea y el código de "Cambia un color".
import { hl } from "./hl.ts";
import type { Lang } from "./i18n.ts";

const TEXT = {
  es: {
    line: "const pasos = girar(64);", call: "girar(64)",
    html: "Un string con el código escapado. Para servidores, plantillas y generadores de sitios.",
    tokens: "Una lista de partes por línea. Tu framework crea los elementos y escapa el texto.",
    hast: "Un árbol HAST, el formato que entienden rehype y MDX.",
    picked: `export function saludar(nombre) {
  if (!nombre) return 'Hola';
  return \`Hola, \${nombre.trim()}\`;
}`,
  },
  en: {
    line: "const steps = spin(64);", call: "spin(64)",
    html: "A string with the code escaped. For servers, templates and site generators.",
    tokens: "A list of parts per line. Your framework creates the elements and escapes the text.",
    hast: "A HAST tree, the format rehype and MDX understand.",
    picked: `export function greet(name) {
  if (!name) return 'Hello';
  return \`Hello, \${name.trim()}\`;
}`,
  },
};

export function home(lang: Lang) {
  const t = TEXT[lang];
  const opts = { lang: "typescript" };
  const outputs = [
    { id: "html", label: "hl.html()", note: t.html, lang: "html", code: hl.html(t.line, opts).replaceAll("<span", "\n  <span").replace("</code>", "\n</code>") },
    { id: "tokens", label: "hl.tokens()", note: t.tokens, lang: "json", code: `[[\n${hl.tokens(t.line, opts)[0].map((x) => `  ${JSON.stringify(x).replace('{"', '{ "').replace("}", " }").replaceAll('":"', '": "').replace('","token', '", "token')}`).join(",\n")}\n]]` },
    { id: "hast", label: "hl.hast()", note: t.hast, lang: "json", code: JSON.stringify(hl.hast(t.call, opts), null, 2) },
  ];
  return { line: t.line, outputs, picked: t.picked };
}
