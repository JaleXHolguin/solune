// Validación de reglas: solo en desarrollo.
import { TOKENS } from "../themes/tokens.ts";
import { countGroups } from "../core/regex.ts";
import type { Language, Move, TokenSpec } from "./types.ts";

export function validate(lang: Language): void {
  for (const [state, rules] of Object.entries(lang.states)) {
    rules.forEach((rule, i) => {
      const fail = (msg: string): never => {
        throw new Error(`[@solune/highlight] ${lang.name}, estado "${state}", regla ${i}: ${msg}`);
      };
      const checkMove = (move: Move) => {
        if (move === "@pop" || move === "@popall") return;
        const name = move.slice(1).split(".")[0];
        if (!lang.states[name]) fail(`el estado "@${name}" no existe`);
      };
      if ("include" in rule) return checkMove(rule.include);

      const [pattern, spec, next] = rule;
      const source = typeof pattern === "string" ? pattern.replace(/\$\d/g, "x") : pattern.source;
      if (typeof pattern !== "string" && pattern.flags.replace("u", "")) {
        fail(`flag no admitido en /${source}/${pattern.flags}; solo se permite "u"`);
      }
      let regex: RegExp;
      try {
        regex = new RegExp(source, "u");
      } catch (e) {
        return fail(`regex inválida en modo "u": ${(e as Error).message}`);
      }
      const checkSpec = (s: TokenSpec): void => {
        if (Array.isArray(s)) return s.forEach(checkSpec);
        if (typeof s === "string") {
          if (s && !(s in TOKENS)) fail(`token desconocido "${s}"`);
          return;
        }
        for (const [list, token] of Object.entries(s.cases)) {
          if (list !== "@default" && !lang.words[list.slice(1)]) fail(`la lista "${list}" no existe`);
          checkSpec(token);
        }
      };
      checkSpec(spec);
      if (Array.isArray(spec) && spec.length !== countGroups(source)) {
        fail(`${spec.length} tokens para ${countGroups(source)} grupos de captura`);
      }
      if (!next && regex.exec("")?.[0] === "") fail(`/${source}/ puede no consumir texto y no cambia de estado`);
      if (Array.isArray(next)) next.forEach(checkMove);
      else if (typeof next === "string") checkMove(next);
      else if (next?.untilToken !== undefined) checkSpec(next.untilToken);
    });
  }
}
