import { decimal, type Lang } from "./i18n.ts";

// Lo que comparten las islas de los benchmarks. Las cifras llegan como props desde data.ts, que solo se usa al compilar.
export const LIBS = [["solune", "Solune"], ["shiki", "Shiki"], ["highlightjs", "highlight.js"], ["prism", "Prism"]] as const;
export type Lib = (typeof LIBS)[number][0];
export const ENVS = [["node", "Node"], ["chrome", "Chrome"], ["firefox", "Firefox"], ["webkit", "WebKit (motor de Safari)"]] as const;
export type Env = (typeof ENVS)[number][0];
export type Task = "first" | "hot" | "docs";
// Con coma decimal en español y punto en inglés
export const ms = (n: number, lang: Lang) => `${decimal(lang, n, n < 10 ? 1 : 0)} ms`;
export const times = (n: number, lang: Lang) => `${decimal(lang, n, n < 10 ? 1 : 0)}×`;
export const kb = (n: number, lang: Lang) => `${decimal(lang, n, n < 100 ? 1 : 0)} KB`;
