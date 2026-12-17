// Utilidades para unir varias regex en una sola.

/** Un escape, una clase entera o un grupo de captura. */
const PARTS = /\\(?:[1-9]\d*|[^])|\[(?:\\[^]|[^\]\\])*\]|\((?:(?!\?)|\?<(?![=!]))/g;

export function countGroups(source: string): number {
  let n = 0;
  for (const part of source.match(PARTS) ?? []) if (part[0] === "(") n++;
  return n;
}

/** Suma `offset` a las referencias `\1`, `\2`... */
export const shiftBackrefs = (source: string, offset: number): string =>
  /\\[1-9]/.test(source) ? source.replace(PARTS, (part) => (/^\\[1-9]/.test(part) ? `\\${Number(part.slice(1)) + offset}` : part)) : source;

export const escapeRegex = (text: string) => text.replace(/[\\^$.*+?()[\]{}|/]/g, "\\$&");

/** Sustituye `$1`, `$2`... por los textos capturados. */
export const fill = (template: string, groups: ArrayLike<string | undefined>, map = (s: string) => s) =>
  template.replace(/\$(\d)/g, (_, n) => map(groups[n] ?? ""));
