// pnpm new-lang <nombre> [--ext=.lua,.rockspec] [--extends=javascript]
// Crea las reglas, un test anotado y una muestra, y registra el lenguaje. La guía está en docs/crear-un-lenguaje.md.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { bundledLanguages } from "shiki";

const ROOT = join(import.meta.dirname, "..");
const fail = (message: string): never => {
  console.error(message);
  process.exit(1);
};

const args = process.argv.slice(2);
const option = (name: string) => args.find((a) => a.startsWith(`--${name}=`))?.split("=")[1];
const name = args.find((a) => !a.startsWith("--")) ?? fail("Uso: pnpm new-lang <nombre> [--ext=.lua,.rockspec] [--extends=javascript]");
if (!/^[a-z][a-z0-9-]*$/.test(name)) fail(`"${name}" no sirve: usa minúsculas, números y guiones, como "lua" u "objective-c"`);
const id = name.replace(/-(\w)/g, (_, c: string) => c.toUpperCase());
if (["shared", "jsx-states"].includes(name)) fail(`"${name}" ya es un archivo auxiliar de src/langs`);
// Se usa como identificador en `import <id> from ...`
try {
  new Function(`"use strict"; let ${id};`);
} catch {
  fail(`"${name}" es una palabra reservada de JavaScript: usa otro nombre y deja "${name}" en aliases`);
}

const extensions = (option("ext") ?? `.${name}`).split(",").filter(Boolean);
const parent = option("extends");
const parentId = parent?.replace(/-(\w)/g, (_, c: string) => c.toUpperCase());
const langFile = (lang: string) => `src/langs/${lang}.ts`;
if (parent && !existsSync(join(ROOT, langFile(parent)))) fail(`No existe el lenguaje "${parent}"`);

const rules = parent
  ? `import { defineLanguage } from "../define/index.ts";
import ${parentId} from "./${parent}.ts";

export default defineLanguage({
  name: "${name}",
  extends: ${parentId},
  states: {
    // Un estado con el mismo nombre reemplaza al heredado; "@super" inserta ahí sus reglas
    root: [
      { include: "@super" },
    ],
  },
});
`
  : `import { defineLanguage } from "../define/index.ts";
import { comment, NUMBER, quoted, slashComments } from "./shared.ts";

export default defineLanguage({
  name: "${name}",
  words: {
    keywords: ["if", "else", "for", "while", "return"],
    constants: ["true", "false", "null"],
  },
  states: {
    // Gana la primera regla que coincide: lo específico va antes que lo general
    root: [
      ...slashComments,
      [/"/, "string-punctuation", "@dstring"],
      [NUMBER, "number"],
      // Las listas de palabras se consultan antes de marcar algo como función
      [/[a-zA-Z_\\xC0-\\u{10FFFF}]\\w*(?=\\s{0,20}\\()/u, { cases: { "@keywords": "keyword", "@default": "function" } }],
      [/[a-zA-Z_\\xC0-\\u{10FFFF}]\\w*/u, { cases: { "@keywords": "keyword", "@constants": "constant", "@default": "variable" } }],
      [/[{}()[\\];,.]/, "punctuation"],
      [/[-+*/%<>=!&|^~?:]+/, "operator"],
    ],
    comment,
    dstring: quoted('"'),
  },
});
`;

// Lo heredado se tiene que seguir viendo igual: se parte del test del padre
const parentTest = parent ? `tests/annotated/${parent}/basico.txt` : "";
if (parentTest && !existsSync(join(ROOT, parentTest))) fail(`Falta ${parentTest}: sirve de base para el test de "${name}"`);
const test = parentTest
  ? readFileSync(join(ROOT, parentTest), "utf8")
  : `// comentario
// <- comment
if foo(10) { return "hola\\n" }
// <- keyword
// ^^^ function
//     ^^ number
//           ^^^^^^ keyword
//                   ^^^^ string
//                       ^^ escape
texto = "sin cerrar
// <- variable
//       ^^^^^^^^^^ string
return true
// <- keyword
//     ^^^^ constant
`;

const created: [string, string][] = [
  [langFile(name), rules],
  [`tests/annotated/${name}/basico.txt`, test],
  [`samples/${name}.txt`, parent ? test.replace(/^\/\/(?: <-| *\^+) [\w-]+\r?\n/gm, "") : `// Reemplaza esto por código real\nif foo(10) { return "hola\\n" }\n`],
];
for (const [file] of created) if (existsSync(join(ROOT, file))) fail(`Ya existe ${file}`);

/** Cambia un archivo, o falla si no tiene la forma esperada. */
function edit(file: string, change: (text: string) => string): () => void {
  const path = join(ROOT, file);
  const before = readFileSync(path, "utf8");
  const after = change(before);
  if (after === before) fail(`No se pudo registrar el lenguaje en ${file}: agrégalo a mano`);
  return () => writeFileSync(path, after);
}
const key = id === name ? name : `"${name}"`;
const edits = [
  edit("compare/langs.ts", (t) => {
    const line = `import ${id} from "../src/langs/${name}.ts";`;
    const imports = t.split("\n").filter((l) => l.startsWith("import ") && l.includes("/src/langs/"));
    const next = imports.find((l) => l > line);
    const withImport = next ? t.replace(next, `${line}\n${next}`) : t.replace(imports.at(-1)!, `${imports.at(-1)}\n${line}`);
    return withImport.replace(/,\n\];\n$/, `,\n  ${id},\n];\n`);
  }),
  // Las extensiones pueden estar ya, si se preparó el corpus antes de crear el lenguaje
  ...(readFileSync(join(ROOT, "compare/corpus.ts"), "utf8").includes(`\n  ${key}: [`) ? [] : [
    edit("compare/corpus.ts", (t) =>
      t.replace(/(EXTENSIONS: Record<string, string\[\]> = \{[^}]*)\};/, `$1  ${key}: [${extensions.map((e) => `"${e}"`).join(", ")}],\n};`)),
  ]),
];

// Todo está comprobado: a partir de aquí se escribe
for (const [file, text] of created) {
  mkdirSync(dirname(join(ROOT, file)), { recursive: true });
  writeFileSync(join(ROOT, file), text);
}
for (const write of edits) write();

console.log(`Creado:
${created.map(([file]) => `  ${file}`).join("\n")}
Registrado en compare/langs.ts y compare/corpus.ts (extensiones: ${extensions.join(", ")})
${name in bundledLanguages ? "" : `\nShiki no tiene "${name}": pnpm compare no podrá medirlo. Si usa otro nombre, crea el lenguaje con ese.\n`}
Siguiente:
  1. Pon código real en samples/${name}.txt
  2. pnpm playground, y elige ${name}
  3. pnpm test && pnpm compare ${name} --losses=20
Guía: docs/crear-un-lenguaje.md`);
