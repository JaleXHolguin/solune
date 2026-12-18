// Lee los colores de un tema desde su CSS. Lo usan el carrete, el creador de temas y el estado del tema actual.

export type Colors = Record<"bg" | "fg" | "keyword" | "string" | "function" | "type" | "number" | "comment", string>;

export function colorsOf(css: string): Colors {
  const read = (name: string, fallback = "") => new RegExp(`--sol-${name}:(#[\\da-f]{3,8})`, "i").exec(css)?.[1] ?? fallback;
  const fg = read("fg", "#888888");
  const keyword = read("keyword", fg);
  return { bg: read("bg", "#ffffff"), fg, keyword, string: read("string", fg), function: read("function", fg), type: read("type", keyword), number: read("number", fg), comment: read("comment", fg) };
}

export const isDark = (css: string) => css.includes("color-scheme:dark");

/** "github-light" → "GitHub Light". */
export const label = (name: string) => name.split("-").map((w) => w[0].toUpperCase() + w.slice(1)).join(" ").replace("Github", "GitHub");
