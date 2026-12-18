// Un worker por librería: así la primera llamada parte de cero, con el código ya descargado.
import type { Lib } from "./libs.ts";

const create: Record<Lib, () => Promise<() => (code: string) => string>> = {
  solune: async () => {
    const [{ createHighlighter }, { default: tsx }] = await Promise.all([import("../../../packages/highlight/src/core/index.ts"), import("../../../packages/highlight/src/langs/tsx.ts")]);
    return () => {
      const hl = createHighlighter({ langs: [tsx] });
      return (code) => hl.html(code, { lang: "tsx" });
    };
  },
  shiki: async () => {
    const [{ createHighlighterCoreSync }, { createJavaScriptRegexEngine }, { default: tsx }, { default: theme }] = await Promise.all([
      import("shiki/core"), import("shiki/engine/javascript"), import("shiki/langs/tsx.mjs"), import("shiki/themes/one-dark-pro.mjs"),
    ]);
    return () => {
      const hl = createHighlighterCoreSync({ themes: [theme], langs: [tsx], engine: createJavaScriptRegexEngine() });
      return (code) => hl.codeToHtml(code, { lang: "tsx", theme: "one-dark-pro" });
    };
  },
  highlightjs: async () => {
    const [{ default: hljs }, { default: typescript }, { default: xml }] = await Promise.all([
      import("highlight.js/lib/core"), import("highlight.js/lib/languages/typescript"), import("highlight.js/lib/languages/xml"),
    ]);
    return () => {
      const hl = hljs.newInstance();
      hl.registerLanguage("typescript", typescript);
      hl.registerLanguage("xml", xml);
      return (code) => hl.highlight(code, { language: "typescript" }).value;
    };
  },
  prism: async () => {
    (globalThis as { Prism?: unknown }).Prism = { manual: true, disableWorkerMessageHandler: true };
    const { default: Prism } = await import("prismjs");
    await import("prismjs/components/prism-typescript.js");
    await import("prismjs/components/prism-jsx.js");
    await import("prismjs/components/prism-tsx.js");
    return () => (code) => Prism.highlight(code, Prism.languages.tsx, "tsx");
  },
};

onmessage = async ({ data }: MessageEvent<{ lib: Lib; code: string }>) => {
  try {
    const make = await create[data.lib]();
    let chars = 0;
    let start = performance.now();
    const highlight = make();
    chars += highlight(data.code).length;
    const first = performance.now() - start;
    for (const end = performance.now() + 400; performance.now() < end; ) chars += highlight(data.code).length;
    start = performance.now();
    let rounds = 0;
    while (performance.now() - start < 400) {
      chars += highlight(data.code).length;
      rounds++;
    }
    postMessage({ first, hot: (performance.now() - start) / rounds, chars });
  } catch (error) {
    postMessage({ error: (error as Error).message });
  }
};
