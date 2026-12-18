import { useEffect, useRef, useState } from "react";
import { type Lang, ui } from "./i18n.ts";

/** Isla: el único JavaScript de un bloque de código. */
export function Copy({ text, lang }: { text: string; lang: Lang }) {
  const t = ui[lang];
  const [state, setState] = useState<string>(t.copy);
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <button type="button" className="copy" aria-live="polite" onClick={async () => {
      try {
        await navigator.clipboard.writeText(text);
        setState(t.copied);
      } catch {
        setState(t.copyFailed);
      }
      clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setState(t.copy), 1600);
    }}>{state}</button>
  );
}
