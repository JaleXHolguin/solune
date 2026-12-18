// Isla "Repítelo aquí": mide las cuatro librerías en este navegador, cada una en su worker.
import { useState } from "react";
import { Bars } from "./bars.tsx";
import type { Lang } from "./i18n.ts";
import { LIBS, type Lib } from "./libs.ts";

type Measure = { first: number; hot: number };
const measure = (lib: Lib, code: string, failed: string) => new Promise<Measure>((resolve, reject) => {
  const worker = new Worker(new URL("./live.worker.ts", import.meta.url), { type: "module" });
  const finish = (act: () => void) => { worker.terminate(); act(); };
  worker.onerror = (e) => finish(() => reject(new Error(e.message || failed)));
  worker.onmessage = ({ data }: MessageEvent<Measure | { error: string }>) => finish(() => ("error" in data ? reject(new Error(data.error)) : resolve(data)));
  worker.postMessage({ lib, code });
});

/** `code` es el archivo que se pinta: llega como prop para no meterlo en el JavaScript. */
const TEXT = {
  es: { start: "Medir en este navegador", running: "Midiendo", stopped: "La prueba se detuvo", retry: "Recarga la página e inténtalo otra vez.", failed: "No se pudo cargar", first: "Primera llamada", hot: "Siguientes llamadas" },
  en: { start: "Measure in this browser", running: "Measuring", stopped: "The test stopped", retry: "Reload the page and try again.", failed: "Couldn't load", first: "First call", hot: "Next calls" },
};

export function Live({ code, lang }: { code: string; lang: Lang }) {
  const t = TEXT[lang];
  const [results, setResults] = useState<Partial<Record<Lib, Measure>>>({});
  const [running, setRunning] = useState<string | null>(null);
  const [error, setError] = useState("");
  const start = async () => {
    setResults({});
    setError("");
    try {
      // De una en una, para que no compitan por el procesador
      for (const [id, name] of LIBS) {
        setRunning(name);
        const result = await measure(id, code, t.failed);
        setResults((all) => ({ ...all, [id]: result }));
      }
    } catch (e) {
      setError(`${t.stopped}: ${(e as Error).message}. ${t.retry}`);
    }
    setRunning(null);
  };
  const pick = (key: keyof Measure) => Object.fromEntries(Object.entries(results).map(([id, r]) => [id, r[key]]));
  return (
    <div className="live">
      <button type="button" className="button" disabled={running !== null} onClick={() => void start()}>{running ? `${t.running} ${running}…` : t.start}</button>
      {error && <p className="warn" role="alert">{error}</p>}
      {Object.keys(results).length > 0 && <>
        <h3>{t.first}</h3><Bars values={pick("first")} lang={lang} />
        <h3>{t.hot}</h3><Bars values={pick("hot")} lang={lang} />
      </>}
    </div>
  );
}
