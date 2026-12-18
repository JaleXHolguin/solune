import { tween, useInViewOnce, useReducedMotion } from "./motion.ts";
import { useEffect, useRef, useState } from "react";
import type { Lang } from "./i18n.ts";
import { ENVS, type Env, kb, type Lib, LIBS, ms, type Task, times } from "./libs.ts";

const SECONDS = 4;
const TEXT = {
  es: {
    env: "Entorno", again: "Repetir", slow: (x: number, runs: number) => `Cámara lenta, ${x} veces más despacio que en la realidad. Mediana de ${runs} corridas.`,
    lib: "Librería", size: "Peso", vs: "Solune frente a Shiki", vsShort: "Frente a Shiki", faster: " más rápido", smaller: " menos",
    columns: [["first", "Primera llamada", "Primera"], ["hot", "Siguientes", "Siguientes"], ["docs", "Página de docs", "Docs"]] as [Task, string, string][],
  },
  en: {
    env: "Environment", again: "Replay", slow: (x: number, runs: number) => `Slow motion, ${x} times slower than real life. Median of ${runs} runs.`,
    lib: "Library", size: "Size", vs: "Solune vs Shiki", vsShort: "Vs Shiki", faster: " faster", smaller: " smaller",
    columns: [["first", "First call", "First"], ["hot", "Next calls", "Next"], ["docs", "Docs page", "Docs"]] as [Task, string, string][],
  },
};

export interface Summary { results: Record<Env, Record<Task, Record<Lib, number>>>; size: Record<Lib, number> }

/**
 * Las cuatro barras corren a la vez y a la misma escala: lo único que cambia es la cámara lenta.
 * Con `summary`, debajo va la tabla del mismo entorno.
 */
export function Race({ results, runs, summary, lang }: { results: Record<Env, Record<Lib, number>>; runs: number; summary?: Summary; lang: Lang }) {
  const t = TEXT[lang];
  const [env, setEnv] = useState<Env>("chrome");
  const [run, setRun] = useState(0);
  const ref = useRef<HTMLDivElement>(null);
  const seen = useInViewOnce(ref, 0.5);
  const reduced = useReducedMotion();
  const values = results[env];
  const total = Math.max(...Object.values(values));
  const [clock, setClock] = useState(0);
  useEffect(() => {
    if (!seen) return;
    if (reduced) return setClock(total);
    const film = tween(total, SECONDS, setClock);
    return () => film.stop();
  }, [seen, total, run, reduced]);
  const lanes = [...LIBS].sort(([a], [b]) => values[a] - values[b]);
  return (
    <div className="race" ref={ref}>
      <div className="race-bar">
        <div className="segmented" role="group" aria-label={t.env}>
          {ENVS.map(([id, name]) => <button key={id} type="button" aria-pressed={env === id} onClick={() => { setClock(0); setEnv(id); }}>{name.split(" ")[0]}</button>)}
        </div>
        <button type="button" className="text-button" onClick={() => setRun((n) => n + 1)}>{t.again}</button>
      </div>
      <ol className="lanes">
        {lanes.map(([id, name]) => {
          const done = clock >= values[id];
          return (
            <li key={id} data-lib={id}>
              <span className="lane-name">{name}</span>
              <span className="lane-track"><i style={{ transform: `scaleX(${Math.min(clock, values[id]) / total})` }} /></span>
              <span className="lane-time" data-done={done || undefined}>{ms(done ? values[id] : clock, lang)}</span>
            </li>
          );
        })}
      </ol>
      <p className="note">{t.slow(Math.round((SECONDS * 1000) / total), runs)}</p>
      {summary && <Table env={env} lang={lang} {...summary} />}
    </div>
  );
}

function Table({ env, lang, results, size }: Summary & { env: Env; lang: Lang }) {
  const t = TEXT[lang];
  const COLUMNS = t.columns;
  const row = results[env];
  const best = (task: Task) => Math.min(...Object.values(row[task]));
  const lightest = Math.min(...Object.values(size));
  return (
    <div className="table">
      <table className="num">
        <thead><tr><th scope="col">{t.lib}</th>{COLUMNS.map(([, name, short]) => <th key={name} scope="col"><span className="wide">{name}</span><span className="narrow">{short}</span></th>)}<th scope="col">{t.size}</th></tr></thead>
        <tbody>
          {LIBS.map(([id, name]) => (
            <tr key={id} data-lib={id}>
              <th scope="row">{name}</th>
              {COLUMNS.map(([task]) => <td key={task} className={row[task][id] === best(task) ? "best" : undefined}>{ms(row[task][id], lang)}</td>)}
              <td className={size[id] === lightest ? "best" : undefined}>{kb(size[id], lang)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row"><span className="wide">{t.vs}</span><span className="narrow">{t.vsShort}</span></th>
            {COLUMNS.map(([task]) => <td key={task}>{times(row[task].shiki / row[task].solune, lang)}<span className="wide">{t.faster}</span></td>)}
            <td>{times(size.shiki / size.solune, lang)}<span className="wide">{t.smaller}</span></td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
