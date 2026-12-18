// Sugiere tokens nuevos: de forma voraz, la pila de scopes cuyo color, usado
// como token, más sube el techo (todos los lenguajes pesan igual).
import { MAIN_THEMES, type Style, type ThemeColors } from "../scripts/theme-colors.ts";
import { scopeUsage } from "./ceiling.ts";

const key = (s: Style) => `${s.color}|${s.italic}|${s.bold}`;

export function suggest(langs: string[], themes: ThemeColors[], steps: number): void {
  const weight: number[] = themes.map((t) => (MAIN_THEMES.includes(t.name) ? 10 : 1));
  const rows: { scopes: string; example: string; share: number; styles: string[]; best: number }[] = [];
  const seen = new Map<string, string[]>();
  const stylesOf = (scopes: string) => {
    let s = seen.get(scopes);
    if (!s) seen.set(scopes, (s = themes.map((t) => key(t.resolve(scopes)))));
    return s;
  };
  const tokens = Object.keys(themes[0].tokens).map((n) => themes.map((t) => key(t.tokens[n])));
  const score = (a: string[], b: string[]) => a.reduce((sum, s, i) => (s === b[i] ? sum + weight[i] : sum), 0);

  for (const lang of langs) {
    const { chars, stacks } = scopeUsage(lang);
    for (const [scopes, s] of stacks) {
      const styles = stylesOf(scopes);
      rows.push({ scopes, example: s.example, share: s.chars / chars, styles, best: Math.max(...tokens.map((t) => score(t, styles))) });
    }
  }
  // Candidatos: un representante (el más usado) por cada combinación distinta de colores.
  const byStyle = new Map<string, { row: (typeof rows)[0]; share: number }>();
  for (const row of rows) {
    const k = row.styles.join(",");
    const c = byStyle.get(k);
    if (!c) byStyle.set(k, { row, share: row.share });
    else {
      c.share += row.share;
      if (row.share > c.row.share) c.row = row;
    }
  }
  const candidates = [...byStyle.values()].sort((a, b) => b.share - a.share).slice(0, 500).map((c) => c.row);
  const total = weight.reduce((a, b) => a + b) * langs.length;
  for (let i = 1; i <= steps; i++) {
    let top = candidates[0];
    let topGain = 0;
    for (const c of candidates) {
      let gain = 0;
      for (const r of rows) {
        const s = r.share * (score(c.styles, r.styles) - r.best);
        if (s > 0) gain += s;
      }
      if (gain > topGain) [topGain, top] = [gain, c];
    }
    for (const r of rows) r.best = Math.max(r.best, score(top.styles, r.styles));
    console.log(`${String(i).padStart(2)}. +${((100 * topGain) / total).toFixed(2)}  ${JSON.stringify(top.example)}  ${top.scopes}`);
  }
}
