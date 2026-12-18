import { readdirSync, readFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import { join } from "node:path";
import { unified } from "@astrojs/markdown-remark";
import react from "@astrojs/react";
import type { AstroIntegration } from "astro";
import type { Plugin } from "vite";
import { defineConfig } from "astro/config";
import rehypeSolune from "./app/rehype.ts";

/** Lo que necesita el playground solo en desarrollo: ninguna de las dos cosas llega a la web publicada. */
const playground: AstroIntegration = {
  name: "solune-playground",
  hooks: {
    // Carpeta de los lenguajes en este equipo, para que el editor de reglas importe sus archivos
    "astro:config:setup": ({ command, updateConfig }) => {
      const langs = `/@fs/${join(import.meta.dirname, "../../packages/highlight/src/langs").replaceAll("\\", "/")}/`;
      updateConfig({ vite: { define: { LANGS_URL: JSON.stringify(command === "dev" ? langs : "/") } } });
    },
    // El editor escribe TypeScript: esta ruta le quita los tipos. No ejecuta ni guarda nada
    "astro:server:setup": ({ server }) => {
      server.middlewares.use("/playground/strip", (req, res) => {
        let body = "";
        req.setEncoding("utf8");
        req.on("data", (chunk: string) => (body += chunk));
        req.on("end", () => {
          res.setHeader("content-type", "text/plain; charset=utf-8");
          try {
            res.end(stripTypeScriptTypes(body));
          } catch (e) {
            res.statusCode = 422;
            res.end((e as Error).message);
          }
        });
      });
    },
  },
};

/**
 * El CSS de los temas como texto, en módulos que no acaban en `.css`.
 * Con `import "x.css?raw"`, Vite apunta el `.css` como dependencia del módulo; el servidor de desarrollo de Astro
 * recorre esas dependencias y metía los 64 temas como hojas de estilo, cuyas reglas `.sol{…}` tapaban el tema elegido.
 * Por eso aquí no se usa `addWatchFile`: un cambio en los temas recarga la página.
 * - `virtual:solune/themes`: todos, `{ nombre: css }`
 * - `virtual:solune/theme/<nombre>`: uno
 * - `virtual:solune/theme-loaders`: `{ nombre: () => import(...) }`, para descargar solo el elegido
 */
function themeText(): Plugin {
  const dir = join(import.meta.dirname, "../../packages/highlight/css/themes");
  const PREFIX = "virtual:solune/";
  const names = () => readdirSync(dir).filter((f) => f.endsWith(".css")).map((f) => f.slice(0, -4)).sort();
  return {
    name: "solune-theme-text",
    configureServer(server) {
      server.watcher.add(dir);
      server.watcher.on("change", (file) => {
        if (!file.replaceAll("\\", "/").startsWith(dir.replaceAll("\\", "/")) || !file.endsWith(".css")) return;
        for (const env of Object.values(server.environments)) {
          for (const [id, mod] of env.moduleGraph.idToModuleMap) if (id.startsWith(`\0${PREFIX}`)) env.moduleGraph.invalidateModule(mod);
        }
        server.ws.send({ type: "full-reload" });
      });
    },
    resolveId: (id) => (id.startsWith(PREFIX) ? `\0${id}` : undefined),
    load(id) {
      if (!id.startsWith(`\0${PREFIX}`)) return;
      const what = id.slice(PREFIX.length + 1);
      const read = (name: string) => readFileSync(join(dir, `${name}.css`), "utf8");
      if (what === "themes") return `export default ${JSON.stringify(Object.fromEntries(names().map((n) => [n, read(n)])))};`;
      if (what === "theme-loaders") return `export default {${names().map((n) => `${JSON.stringify(n)}: () => import(${JSON.stringify(`${PREFIX}theme/${n}`)}).then((m) => m.default)`).join(",")}};`;
      if (what.startsWith("theme/")) return `export default ${JSON.stringify(read(what.slice(6)))};`;
    },
  };
}

export default defineConfig({
  srcDir: "./app",
  output: "static",
  // Español en la raíz y en inglés con /en/. Cada idioma tiene sus páginas en app/pages y app/pages/en
  i18n: { locales: ["es", "en"], defaultLocale: "es", routing: { prefixDefaultLocale: false } },
  integrations: [react(), playground],
  // Los bloques de Markdown los pinta Solune, no Shiki
  markdown: { syntaxHighlight: false, processor: unified({ rehypePlugins: [rehypeSolune], smartypants: false }) },
  server: { host: "127.0.0.1", port: 5199 },
  devToolbar: { enabled: false },
  vite: {
    plugins: [themeText()],
    server: { watch: { ignored: ["**/compare/report/**"] } },
    optimizeDeps: { include: ["shiki", "shiki/core", "shiki/engine/javascript", "shiki/langs/tsx.mjs", "shiki/themes/one-dark-pro.mjs", "highlight.js/lib/core", "highlight.js/lib/languages/typescript", "highlight.js/lib/languages/xml", "prismjs", "prismjs/components/prism-typescript.js", "prismjs/components/prism-jsx.js", "prismjs/components/prism-tsx.js"] },
    worker: { format: "es" },
  },
});
