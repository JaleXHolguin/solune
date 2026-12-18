// Evalúa las reglas fuera de la página: si una regex se traba, main.ts cierra este worker.
import type { Highlighter, Token } from "../../../packages/highlight/src/core/index.ts";
import type { Language } from "../../../packages/highlight/src/define/types.ts";

export interface Request { id: number; lang: string; code: string; /** Reglas ya sin tipos, o null para usar las del repo. */ rules: string | null }
export interface RuleInfo { pattern: string; tokens: string }
export type Response =
  | { ready: true }
  | { id: number; error: string }
  | { id: number; lines: Token[][]; ms: number; rules: Record<string, RuleInfo> };

// defineLanguage solo valida si sabe que está en desarrollo
(globalThis as { process?: unknown }).process ??= { env: {} };

const send = (message: Response) => postMessage(message);
const modules = Promise.all([import("../../../packages/highlight/src/core/index.ts"), import("../../../packages/highlight/compare/langs.ts")]);
modules.then(() => send({ ready: true }), (e: Error) => send({ id: -1, error: e.message }));

/** Carpeta de los lenguajes en el servidor de desarrollo; la define vite.config.ts. */
declare const LANGS_URL: string;

/** Los import relativos se leen como si el texto estuviera en esa carpeta. */
async function load(source: string): Promise<Language> {
  const base = new URL(LANGS_URL, location.origin);
  const code = source.replace(/(\bfrom\s*|\bimport\s*)(["'])(\.[^"']+)\2/g, (_, keyword: string, quote: string, path: string) =>
    `${keyword}${quote}${new URL(path, base).href}${quote}`);
  const url = URL.createObjectURL(new Blob([code], { type: "text/javascript" }));
  try {
    const { default: lang } = (await import(/* @vite-ignore */ url)) as { default?: Language };
    if (!lang?.states) throw new Error("Falta `export default defineLanguage({ ... })`");
    return lang;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function describe(hl: { langs: Map<string, Language> }, lines: Token[][]): Record<string, RuleInfo> {
  const out: Record<string, RuleInfo> = {};
  for (const { rule } of lines.flat()) {
    if (!rule || out[rule]) continue;
    const [lang, state, index] = rule.split(".");
    const found = hl.langs.get(lang)?.states[state]?.[Number(index)];
    if (!found || "include" in found) continue;
    const [pattern, tokens] = found;
    out[rule] = { pattern: typeof pattern === "string" ? pattern : pattern.source, tokens: JSON.stringify(tokens) };
  }
  return out;
}

/** Se reutiliza mientras no cambien las reglas, como en una página real. */
let current: { rules: string | null; hl: Highlighter; langs: Map<string, Language>; draft: string | null } | null = null;

addEventListener("message", async ({ data }: MessageEvent<Request>) => {
  const { id, lang, code, rules } = data;
  try {
    const [core, { SOLUNE_LANGS }] = await modules;
    if (!current || current.rules !== rules) {
      const langs = new Map(SOLUNE_LANGS.map((l) => [l.name, l]));
      const hl: Highlighter = core.createHighlighter({ langs: SOLUNE_LANGS });
      const draft = rules === null ? null : await load(rules);
      if (draft) {
        hl.addLang(draft);
        langs.set(draft.name, draft);
      }
      current = { rules, hl, langs, draft: draft?.name ?? null };
    }
    const { hl, langs } = current;
    const name = current.draft ?? lang;
    const start = performance.now();
    const lines = hl.tokens(code, { lang: name, debugRules: true });
    send({ id, lines, ms: performance.now() - start, rules: describe({ langs }, lines) });
  } catch (e) {
    send({ id, error: (e as Error).message });
  }
});
