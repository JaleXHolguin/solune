import type { Lang } from "./i18n.ts";
import { LIBS, type Lib, ms } from "./libs.ts";

/** Barras ordenadas de menor a mayor. Fijas en la página de benchmarks y dentro de la isla del benchmark en vivo. */
export function Bars({ values, lang }: { values: Partial<Record<Lib, number>>; lang: Lang }) {
  const max = Math.max(...Object.values(values));
  return (
    <ol className="lanes">
      {LIBS.filter(([id]) => id in values).sort(([a], [b]) => values[a]! - values[b]!).map(([id, name]) => (
        <li key={id} data-lib={id}>
          <span className="lane-name">{name}</span>
          <span className="lane-track"><i style={{ transform: `scaleX(${values[id]! / max})` }} /></span>
          <span className="lane-time" data-done="">{ms(values[id]!, lang)}</span>
        </li>
      ))}
    </ol>
  );
}
