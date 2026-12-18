import type { BundledTheme, Highlighter as Shiki } from "shiki";
import { currentTheme, setTheme } from "../app/theme.ts";
import { findTheme, themes } from "../app/themes.ts";
import { renderHtml } from "../../../packages/highlight/src/core/render.ts";
import { decimal, langOf, ui } from "../app/i18n.ts";
import type { Request, Response, RuleInfo } from "./worker.ts";

// El idioma de la página: /playground/ o /en/playground/
const locale = langOf(document.documentElement.lang);
const T = {
  es: {
    failed: "No se pudo ejecutar el resaltador",
    timeout: (s: number) => `El resaltado tardó más de ${s} s. Revisa el tamaño del código y las reglas del lenguaje.`,
    unsaved: " (con cambios sin guardar)", loading: "Cargando…", unavailable: "Lenguaje no disponible", match: "Coincidencia", text: "texto",
    noRule: { none: "ninguna regla coincide", plain: "lenguaje no registrado", until: "cierre de un lenguaje embebido", limit: "límite de seguridad del motor" },
    discard: "¿Descartar los cambios de las reglas y volver al archivo del repo?",
  },
  en: {
    failed: "The highlighter couldn't run",
    timeout: (s: number) => `Highlighting took longer than ${s} s. Check the size of the code and the language rules.`,
    unsaved: " (unsaved changes)", loading: "Loading…", unavailable: "Language not available", match: "Match", text: "text",
    noRule: { none: "no rule matches", plain: "language not registered", until: "end of an embedded language", limit: "engine safety limit" },
    discard: "Discard your rule changes and go back to the file in the repo?",
  },
}[locale];

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const langSelect = $<HTMLSelectElement>("lang");
const themeSelect = $<HTMLSelectElement>("theme-name");
const compare = $<HTMLInputElement>("shiki");
const rules = $<HTMLTextAreaElement>("rules");
const code = $<HTMLTextAreaElement>("code");
const solune = $("solune");
const shikiView = $("shiki-view");
const error = $("error");
const info = $("info");
const lineNumbers = $<HTMLInputElement>("line-numbers");
const copyHtml = $<HTMLButtonElement>("copy-html");
const resetCode = $<HTMLButtonElement>("reset-code");
const codeTab = $<HTMLButtonElement>("code-tab");
const rulesTab = $<HTMLButtonElement>("rules-tab");
const canEditRules = import.meta.env.DEV;

const byName = <T>(files: Record<string, T>, name: (path: string) => string) =>
  Object.fromEntries(Object.entries(files).map(([path, value]) => [name(path), value]));
const fileName = (path: string) => path.split("/").pop()!.replace(/\.\w+$/, "");
const sources = byName(import.meta.glob<string>("../../../packages/highlight/src/langs/*.ts", { query: "?raw", import: "default", eager: true }), fileName);
const samples = byName(import.meta.glob<string>("../../../packages/highlight/samples/*.txt", { query: "?raw", import: "default", eager: true }), fileName);
const annotated = byName(import.meta.glob<string>("../../../packages/highlight/tests/annotated/*/basico.txt", { query: "?raw", import: "default", eager: true }), (p) => p.split("/").at(-2)!);
const themeNames = themes.map((t) => t.name).sort();

const langs = Object.keys(sources).filter((n) => /^export default defineLanguage/m.test(sources[n]));
const sampleOf = (lang: string) =>
  samples[lang] ?? (annotated[lang] ?? "").split("\n").filter((l) => !/^\/\/(?: <-|( *)(\^+)) ([\w-]+)\r?$/.test(l)).join("\n");

// ---- Cambios sin guardar: se conservan al recargar mientras el original no cambie ----
const key = (kind: string) => `solune:${kind}:${langSelect.value}`;
function restore(kind: string, original: string): string {
  const saved = JSON.parse(sessionStorage.getItem(key(kind)) ?? "null") as { original: string; text: string } | null;
  return saved?.original === original ? saved.text : original;
}
function keep(kind: string, original: string, text: string) {
  if (text === original) sessionStorage.removeItem(key(kind));
  else sessionStorage.setItem(key(kind), JSON.stringify({ original, text }));
}
// Un textarea normaliza los saltos de línea
const original = () => sources[langSelect.value].replaceAll("\r\n", "\n");
const sample = () => sampleOf(langSelect.value).replaceAll("\r\n", "\n");

// ---- Worker ----
const TIMEOUT = 2000;
let worker: Worker;
let ready: Promise<void>;
let lastId = 0;
const pending = new Map<number, (response: Response) => void>();

function failPending(message: string) {
  for (const [id, finish] of pending) finish({ id, error: message });
}

function startWorker() {
  worker = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
  ready = new Promise((resolve, reject) => {
    worker.onerror = (e) => {
      const message = e.message || T.failed;
      reject(new Error(message));
      failPending(message);
    };
    worker.onmessage = ({ data }: MessageEvent<Response>) => {
      if ("ready" in data) resolve();
      else if (data.id === -1 && "error" in data) reject(new Error(data.error));
      else pending.get(data.id)?.(data);
    };
  });
  ready.catch(() => {});
}

async function tokenize(request: Omit<Request, "id">): Promise<Response> {
  await ready;
  const id = ++lastId;
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      worker.terminate();
      startWorker();
      failPending(T.timeout(TIMEOUT / 1000));
    }, TIMEOUT);
    pending.set(id, (r) => {
      clearTimeout(timer);
      pending.delete(id);
      resolve(r);
    });
    worker.postMessage({ id, ...request });
  });
}

// ---- Resultado ----
let ruleInfo: Record<string, RuleInfo> = {};
let runs = 0;
let lastLines: import("../../../packages/highlight/src/core/index.ts").Token[][] = [];

function paint() {
  solune.innerHTML = renderHtml(lastLines, { lineNumbers: lineNumbers.checked });
}

async function update() {
  const run = ++runs;
  const changed = canEditRules && rules.value !== original();
  const lang = langSelect.value;
  const input = code.value;
  copyHtml.disabled = true;
  resetCode.disabled = input === sample();
  $("shiki-panel").hidden = !compare.checked;
  $("score").textContent = "";
  $("reset").toggleAttribute("disabled", !changed);
  $("file").textContent = `packages/highlight/src/langs/${langSelect.value}.ts${changed ? T.unsaved : ""}`;
  try {
    let source: string | null = null;
    if (changed) {
      const res = await fetch("/playground/strip", { method: "POST", body: rules.value });
      source = await res.text();
      if (!res.ok) throw new Error(source);
    }
    if (run !== runs) return;
    const result = await tokenize({ lang, code: input, rules: source });
    if (run !== runs || "ready" in result) return;
    if ("error" in result) throw new Error(result.error);
    ruleInfo = result.rules;
    lastLines = result.lines;
    paint();
    copyHtml.disabled = false;
    $("time").textContent = `${decimal(locale, result.ms, 1)} ms`;
    error.hidden = true;
    await updateShiki(run);
  } catch (e) {
    if (run !== runs) return;
    // Se deja el último resultado válido a la vista
    error.textContent = (e as Error).message;
    error.hidden = false;
  }
}

let shiki: Promise<Shiki> | null = null;
async function updateShiki(run: number) {
  if (!compare.checked) return;
  const lang = langSelect.value;
  const theme = themeSelect.value as BundledTheme;
  const input = code.value;
  $("shiki-note").textContent = T.loading;
  const { bundledLanguages, createHighlighter } = await import("shiki");
  if (run !== runs) return;
  if (!(lang in bundledLanguages)) {
    shikiView.textContent = "";
    $("shiki-note").textContent = T.unavailable;
    return;
  }
  const hl = await (shiki ??= createHighlighter({ themes: [], langs: [] }));
  await hl.loadLanguage(lang as keyof typeof bundledLanguages);
  await hl.loadTheme(theme);
  if (run !== runs) return;
  // Igual que en Solune: solo los tokens, sin contar la carga ni el HTML
  const start = performance.now();
  hl.codeToTokensBase(input, { lang: lang as keyof typeof bundledLanguages, theme });
  $("shiki-note").textContent = `${decimal(locale, performance.now() - start, 1)} ms`;
  shikiView.innerHTML = hl.codeToHtml(input, { lang, theme });
  markDifferences();
}

/** Estilo visible de cada carácter, sin contar espacios. */
function styles(view: HTMLElement): { el: HTMLElement; style: string }[] {
  const out: { el: HTMLElement; style: string }[] = [];
  const walker = document.createTreeWalker(view, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const el = walker.currentNode.parentElement!;
    const { color, fontStyle, fontWeight } = getComputedStyle(el);
    const style = `${color} ${fontStyle} ${fontWeight}`;
    for (const char of walker.currentNode.textContent!) if (char.trim()) out.push({ el, style });
  }
  return out;
}

function markDifferences() {
  const a = styles(solune);
  const b = styles(shikiView);
  let same = 0;
  a.forEach(({ el, style }, i) => {
    if (style === b[i]?.style) same++;
    else if (el.tagName === "SPAN") el.classList.add("diff");
  });
  $("score").textContent = a.length ? `${T.match}: ${decimal(locale, (100 * same) / a.length, 1)}${locale === "es" ? " %" : "%"}` : "";
}

// ---- Qué regla pintó cada parte ----
const spanOf = (e: Event) => (e.target as HTMLElement).closest<HTMLElement>("[data-rule]");
function showEditor(mode: "code" | "rules") {
  const editingRules = mode === "rules";
  for (const [tab, selected] of [[codeTab, !editingRules], [rulesTab, editingRules]] as const) {
    tab.setAttribute("aria-selected", String(selected));
    tab.tabIndex = selected ? 0 : -1;
    $(tab.getAttribute("aria-controls")!).hidden = !selected;
  }
}
const NO_RULE: Record<string, string> = T.noRule;
solune.addEventListener("mouseover", (e) => {
  const span = spanOf(e);
  if (!span) return;
  const id = span.dataset.rule!;
  const rule = ruleInfo[id];
  info.textContent = `${span.className.replace(/sol-| ?diff/g, "") || T.text}  ·  ${id}  ·  ${rule ? `/${rule.pattern}/ ${rule.tokens}` : (NO_RULE[id] ?? "")}`;
});
solune.addEventListener("click", (e) => {
  if (!canEditRules) return;
  const pattern = ruleInfo[spanOf(e)?.dataset.rule ?? ""]?.pattern;
  const at = pattern ? rules.value.indexOf(pattern) : -1;
  if (at < 0) return;
  showEditor("rules");
  rules.focus();
  rules.setSelectionRange(at, at + pattern!.length);
  const line = rules.value.slice(0, at).split("\n").length;
  rules.scrollTop = (line - 5) * parseFloat(getComputedStyle(rules).lineHeight);
});

// Los dos resultados se desplazan juntos
for (const [from, to] of [[solune, shikiView], [shikiView, solune]]) {
  from.addEventListener("scroll", () => {
    if (!from.matches(":hover")) return;
    to.scrollTop = from.scrollTop;
    to.scrollLeft = from.scrollLeft;
  });
}

// ---- Controles ----
let timer = 0;
const later = () => {
  runs++;
  copyHtml.disabled = true;
  clearTimeout(timer);
  timer = window.setTimeout(update, 200);
};
function showLang() {
  clearTimeout(timer);
  if (canEditRules) rules.value = restore("rules", original());
  code.value = restore("code", sample());
  rules.scrollTop = code.scrollTop = 0;
  saveHash();
  void update();
}
function showTheme(animate = true) {
  saveHash();
  const theme = findTheme(themeSelect.value);
  return theme && setTheme(theme, animate);
}
const saveHash = () => history.replaceState(null, "", `#${langSelect.value}/${themeSelect.value}${compare.checked ? "/shiki" : ""}`);

const fill = (select: HTMLSelectElement, names: string[]) => select.append(...names.map((n) => new Option(n)));
fill(langSelect, langs);
fill(themeSelect, themeNames);
const [lang, theme, withShiki] = location.hash.slice(1).split("/");
langSelect.value = langs.includes(lang) ? lang : "typescript";
themeSelect.value = themeNames.includes(theme) ? theme : currentTheme().name;
compare.checked = withShiki === "shiki";

langSelect.addEventListener("change", showLang);
themeSelect.addEventListener("change", async () => {
  await showTheme();
  void update();
});
compare.addEventListener("change", () => {
  saveHash();
  void update();
});
rules.addEventListener("input", () => {
  keep("rules", original(), rules.value);
  later();
});
code.addEventListener("input", () => {
  keep("code", sample(), code.value);
  later();
});
function copy(button: HTMLElement, content: () => string) {
  const label = button.textContent;
  let timer: number;
  button.addEventListener("click", async () => {
    let message: string = ui[locale].copied;
    try {
      await navigator.clipboard.writeText(content());
    } catch {
      message = ui[locale].copyFailed;
    }
    button.textContent = $("play-status").textContent = message;
    clearTimeout(timer);
    timer = window.setTimeout(() => { button.textContent = label; }, 1500);
  });
}
copy($("copy"), () => rules.value);
copy(copyHtml, () => renderHtml(lastLines.map((line) => line.map(({ text, token }) => ({ text, token }))), { lineNumbers: lineNumbers.checked }));
resetCode.addEventListener("click", () => {
  code.value = sample();
  keep("code", sample(), code.value);
  clearTimeout(timer);
  void update();
});
lineNumbers.addEventListener("change", () => {
  paint();
  if (compare.checked && $("score").textContent) markDifferences();
});
$("reset").addEventListener("click", () => {
  if (!confirm(T.discard)) return;
  rules.value = original();
  keep("rules", original(), rules.value);
  void update();
});

if (canEditRules) {
  rulesTab.hidden = info.hidden = false;
  $("contenido").dataset.ruleEditor = "";
  codeTab.addEventListener("click", () => showEditor("code"));
  rulesTab.addEventListener("click", () => showEditor("rules"));
  codeTab.parentElement!.addEventListener("keydown", (event) => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const next = event.key === "Home" || (event.key !== "End" && event.target === rulesTab) ? codeTab : rulesTab;
    next.click();
    next.focus();
  });
} else {
  codeTab.parentElement!.hidden = true;
}

startWorker();
void showTheme(false);
showLang();
