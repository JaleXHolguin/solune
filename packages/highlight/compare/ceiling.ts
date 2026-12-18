// Techo teórico: coincidencia con Shiki si las reglas fueran perfectas.
// Cada pila de scopes recibe el token que más coincide en el conjunto de temas;
// la elección no depende del tema, igual que en las reglas reales.
import { MAIN_THEMES, sameStyle, type ThemeColors } from "../scripts/theme-colors.ts";
import { TOKENS } from "../src/themes/tokens.ts";
import { loadCorpus } from "./corpus.ts";
import { scopeTokens } from "./shiki.ts";

export interface Loss { scopes: string; token: string; chars: number; themes: string[]; example: string }
export interface Ceiling { lang: string; chars: number; byTheme: Map<string, number>; losses: Loss[] }

const MAIN_WEIGHT = 10;

export const allowed = (token: string, scopes: string) => {
  const only = TOKENS[token]?.only;
  return !only || only.some((s) => scopes.includes(s));
};

export interface ScopeUsage { chars: number; stacks: Map<string, { chars: number; example: string }> }

/** Caracteres visibles del corpus agrupados por pila de scopes. */
export function scopeUsage(lang: string): ScopeUsage {
  const stacks: ScopeUsage["stacks"] = new Map();
  let chars = 0;
  for (const { code } of loadCorpus(lang)) {
    for (const t of scopeTokens(code, lang).flat()) {
      const n = t.text.replace(/\s/g, "").length;
      if (!n) continue;
      chars += n;
      const s = stacks.get(t.scopes);
      if (s) s.chars += n;
      else stacks.set(t.scopes, { chars: n, example: t.text.trim().slice(0, 30) });
    }
  }
  return { chars, stacks };
}

export function ceiling(lang: string, themes: ThemeColors[]): Ceiling {
  const { chars, stacks } = scopeUsage(lang);
  const names = Object.keys(themes[0].tokens);
  const hits = new Map(themes.map((t) => [t.name, 0]));
  const losses: Loss[] = [];
  for (const [scopes, { chars: n, example }] of stacks) {
    const styles = themes.map((t) => t.resolve(scopes));
    let token = "fg";
    let best = -1;
    for (const name of names) {
      if (!allowed(name, scopes)) continue;
      let score = 0;
      themes.forEach((t, i) => {
        if (sameStyle(t.tokens[name], styles[i])) score += MAIN_THEMES.includes(t.name) ? MAIN_WEIGHT : 1;
      });
      if (score > best) [best, token] = [score, name];
    }
    const missed: string[] = [];
    themes.forEach((t, i) => {
      if (sameStyle(t.tokens[token], styles[i])) hits.set(t.name, hits.get(t.name)! + n);
      else missed.push(t.name);
    });
    if (missed.length) losses.push({ scopes, token, chars: n, themes: missed, example });
  }
  const cost = (l: Loss) => l.chars * l.themes.length;
  losses.sort((a, b) => cost(b) - cost(a));
  return { lang, chars, byTheme: new Map([...hits].map(([k, v]) => [k, (100 * v) / chars])), losses };
}
