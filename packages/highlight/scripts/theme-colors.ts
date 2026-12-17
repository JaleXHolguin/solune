// Resuelve el estilo que un tema de Shiki da a una pila de scopes, con el mismo
// algoritmo que Shiki (la clase Theme de vscode-textmate).
import { Theme } from "@shikijs/vscode-textmate";
import { bundledThemes, normalizeTheme } from "shiki";
import { TOKENS } from "../src/themes/tokens.ts";

export interface Style { color: string; italic: boolean; bold: boolean }
export interface ThemeColors {
  name: string;
  type: string;
  bg: string;
  fg: string;
  /** Colores de la interfaz del editor (selección, números de línea...). */
  ui: Record<string, string>;
  resolve(scopes: string): Style;
  /** Estilo de cada token de Solune, más `fg` (texto normal). */
  tokens: Record<string, Style>;
}

/** Temas de Shiki que no se distribuyen: su licencia GPL no encaja con un paquete MIT. */
export const EXCLUDED_THEMES = ["aurora-x"];
export const THEME_NAMES = Object.keys(bundledThemes).filter((t) => !EXCLUDED_THEMES.includes(t));
export const MAIN_THEMES = ["github-light", "github-dark", "one-dark-pro", "dark-plus", "catppuccin-mocha"];

export const sameStyle = (a: Style, b: Style) =>
  a.color === b.color && a.italic === b.italic && a.bold === b.bold;

type ScopePath = { parent: ScopePath; scopeName: string } | null;

export async function loadTheme(name: string): Promise<ThemeColors> {
  const raw = normalizeTheme((await bundledThemes[name as keyof typeof bundledThemes]()).default);
  const theme = Theme.createFromRawTheme(raw as never);
  const colorMap = theme.getColorMap();
  const defaults = theme.getDefaults();
  const cache = new Map<string, Style>();

  const resolve = (scopes: string): Style => {
    let style = cache.get(scopes);
    if (style) return style;
    let color = defaults.foregroundId;
    let font: number = defaults.fontStyle;
    let path: ScopePath = null;
    for (const scopeName of scopes.split(" ")) {
      path = { parent: path, scopeName };
      const match = theme.match(path as never);
      if (!match) continue;
      if (match.foregroundId !== 0) color = match.foregroundId;
      if (match.fontStyle !== -1) font = match.fontStyle;
    }
    // Shiki permite sustituir colores (temas basados en variables CSS).
    const hex = colorMap[color];
    const replaced = raw.colorReplacements?.[hex.toLowerCase()] ?? hex;
    style = { color: replaced.toLowerCase(), italic: (font & 1) > 0, bold: (font & 2) > 0 };
    cache.set(scopes, style);
    return style;
  };

  const tokens: Record<string, Style> = { fg: { color: raw.fg.toLowerCase(), italic: false, bold: false } };
  for (const [token, def] of Object.entries(TOKENS)) tokens[token] = resolve(def.scopes);
  return { name, type: raw.type, bg: raw.bg.toLowerCase(), fg: raw.fg.toLowerCase(), ui: raw.colors ?? {}, resolve, tokens };
}

export const loadThemes = (names: string[]) => Promise.all(names.map(loadTheme));
