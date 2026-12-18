// El sitio entero usa las variables del tema elegido: cambiarlo no vuelve a resaltar nada.
// Este módulo solo guarda el tema actual; la lista completa está en themes.ts.
import { useSyncExternalStore } from "react";
import defaultCss from "virtual:solune/theme/github-light";
import { type Colors, colorsOf, isDark } from "./theme-colors.ts";

export const DEFAULT_THEME = "github-light";
/** Nombre del tema elegido. */
const KEY = "solune:tema";
/** Su CSS: el script en línea del <head> lo aplica antes de pintar, para que no haya un destello. */
const CSS_KEY = "solune:css";

export interface CurrentTheme { name: string; dark: boolean; colors: Colors }

/** El CSS de un tema aplicado a toda la página. */
export const pageCss = (css: string) => css.replace(/^\.sol(?=\{)/, ":root:root");
export const DEFAULT_PAGE_CSS = pageCss(defaultCss);

const describe = (name: string, css: string): CurrentTheme => ({ name, dark: isDark(css), colors: colorsOf(css) });
const fallback = describe(DEFAULT_THEME, defaultCss);

function initial(): CurrentTheme {
  if (typeof document === "undefined") return fallback;
  try {
    const name = localStorage.getItem(KEY);
    const css = document.getElementById("theme")?.textContent;
    if (name && css) return describe(name, css);
  } catch { /* almacenamiento bloqueado */ }
  return fallback;
}

let current = initial();
let wanted = current.name;
const listeners = new Set<() => void>();

function apply(name: string, css: string) {
  let style = document.getElementById("theme");
  if (!style) document.head.append((style = Object.assign(document.createElement("style"), { id: "theme" })));
  const page = pageCss(css);
  if (style.textContent !== page) style.textContent = page;
  try {
    localStorage.setItem(CSS_KEY, page);
    localStorage.setItem(KEY, name);
  } catch { /* almacenamiento bloqueado */ }
  current = describe(name, css);
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", current.colors.bg);
  for (const notify of listeners) notify();
}

/** Se cumple cuando los colores nuevos ya están puestos. */
export async function setTheme(theme: { name: string; css: string }, animate = true): Promise<void> {
  if (theme.name === wanted) return;
  wanted = theme.name;
  const change = () => apply(theme.name, theme.css);
  // Un solo fundido de toda la página. Animar cada color por separado deja texto claro sobre fondo claro a mitad de camino
  if (!animate || document.hidden || !document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) return change();
  const fade = document.startViewTransition(() => {
    change();
    return new Promise<void>((done) => setTimeout(done));
  });
  // Si llega otro tema antes de acabar, el navegador descarta este fundido y lo avisa como error
  fade.ready.catch(() => {});
  await fade.updateCallbackDone;
}

export const currentTheme = () => current;
const subscribe = (notify: () => void) => (listeners.add(notify), () => listeners.delete(notify));
/** Al hidratar devuelve el tema por defecto, como en el HTML compilado, y después el elegido. */
export const useTheme = () => useSyncExternalStore(subscribe, () => current, () => fallback);
