// Datos que se leen al compilar: no los importa ninguna isla.
// La versión en español: la tabla de parecido se lee de su sección "Parecido con Shiki"
import readme from "../../../packages/highlight/README.es.md?raw";
import bench from "../../../packages/highlight/bench/results.json" with { type: "json" };
import { type Env, ENVS, type Lib } from "./libs.ts";

export { bench };
/** La primera llamada en cada entorno, para la carrera en cámara lenta. */
export const firstCall = Object.fromEntries(ENVS.map(([env]) => [env, bench.results[env].first])) as Record<Env, Record<Lib, number>>;

/** La tabla de parecido vive en el README; aquí solo se lee. */
const rows = readme.split("## Parecido con Shiki")[1].split(/\r?\n/).filter((l) => l.startsWith("|")).map((l) => l.split("|").slice(1, -1).map((c) => c.trim()));
export const similarity = { themes: rows[0].slice(1), rows: rows.slice(2) };
export const langs = similarity.rows.map(([name]) => name);
