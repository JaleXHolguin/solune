// Los 64 temas con su CSS. Pesa: solo lo importan el carrete, el creador de temas y el playground.
import files from "virtual:solune/themes";
import { type Colors, colorsOf, isDark } from "./theme-colors.ts";

export { label } from "./theme-colors.ts";

export interface Theme { name: string; css: string; dark: boolean; colors: Colors }

const channel = (hex: string, i: number) => parseInt(hex.length < 7 ? hex[1 + i].repeat(2) : hex.slice(1 + i * 2, 3 + i * 2), 16);
const light = (hex: string) => 0.299 * channel(hex, 0) + 0.587 * channel(hex, 1) + 0.114 * channel(hex, 2);

/** De claro a oscuro y de vuelta, para que el carrete gire sin saltos de brillo. */
export const themes: Theme[] = (() => {
  const all = Object.entries(files).map(([name, css]): Theme => ({ name, css, dark: isDark(css), colors: colorsOf(css) }));
  all.sort((a, b) => light(b.colors.bg) - light(a.colors.bg));
  return [...all.filter((_, i) => i % 2 === 0), ...all.filter((_, i) => i % 2).reverse()];
})();

export const findTheme = (name: string | null | undefined) => themes.find((t) => t.name === name);
