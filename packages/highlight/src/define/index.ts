import type { Language, LanguageInput, Rule } from "./types.ts";
import { validate } from "./validate.ts";

export type * from "./types.ts";

declare const process: { env: Record<string, string | undefined> } | undefined;

/**
 * Define un lenguaje. Con `extends`, un estado con el mismo nombre reemplaza al
 * heredado; `{ include: "@super" }` inserta ahí las reglas del heredado.
 */
export function defineLanguage(input: LanguageInput): Language {
  const parent = input.extends;
  const states: Record<string, Rule[]> = { ...parent?.states };
  for (const [name, rules] of Object.entries(input.states)) {
    states[name] = rules.flatMap((r) => ("include" in r && r.include === "@super" ? (parent?.states[name] ?? []) : [r]));
  }
  const lang: Language = {
    name: input.name,
    aliases: input.aliases ?? [],
    ignoreCase: input.ignoreCase ?? parent?.ignoreCase ?? false,
    embeds: [...(parent?.embeds ?? []), ...(input.embeds ?? [])],
    states,
    words: { ...parent?.words, ...input.words },
  };
  if (typeof process !== "undefined" && process.env.NODE_ENV !== "production") validate(lang);
  return lang;
}

/** Une fragmentos en una regex: re`(${id})(?=\s*\()`. Los fragmentos se insertan tal cual. */
export function re(strings: TemplateStringsArray, ...parts: (string | RegExp)[]): RegExp {
  return new RegExp(
    String.raw(strings, ...parts.map((p) => (typeof p === "string" ? p : p.source))),
    "u",
  );
}
