// Isla de pestañas. Cada panel llega ya pintado desde Astro, en los slots p0, p1, p2…
import { type KeyboardEvent, type ReactNode, useId, useLayoutEffect, useRef, useState } from "react";
import { useTheme } from "./theme.ts";

export interface TabItem {
  id: string;
  label: string;
  /** La etiqueta va en <code>. */
  code?: boolean;
  /** Texto debajo de la etiqueta. */
  note?: string;
  logo?: string;
  /** Logo para los temas oscuros. */
  logoDark?: string;
}

type Props = { items: TabItem[]; title: string; className?: string } & { [panel: `p${number}`]: ReactNode };

/** Pestañas con flechas del teclado. */
export function Tabs({ items, title, className = "", ...panels }: Props) {
  const [active, setActive] = useState(0);
  const id = useId();
  const list = useRef<HTMLDivElement>(null);
  const { dark } = useTheme();
  const item = items[active];
  // La línea de la pestaña activa se desliza desde la anterior (FLIP con la Web Animations API)
  const line = useRef<HTMLSpanElement>(null);
  const last = useRef<DOMRect | null>(null);
  useLayoutEffect(() => {
    const now = line.current!.getBoundingClientRect();
    const from = last.current;
    last.current = now;
    if (!from || matchMedia("(prefers-reduced-motion: reduce)").matches || !now.width || !now.height) return;
    line.current!.animate([
      { transformOrigin: "0 0", transform: `translate(${from.left - now.left}px, ${from.top - now.top}px) scale(${from.width / now.width}, ${from.height / now.height})` },
      { transformOrigin: "0 0", transform: "none" },
    ], { duration: 320, easing: "cubic-bezier(.2, .8, .2, 1)" });
  }, [active]);
  const move = (event: KeyboardEvent) => {
    const to = { ArrowRight: active + 1, ArrowDown: active + 1, ArrowLeft: active - 1, ArrowUp: active - 1, Home: 0, End: items.length - 1 }[event.key];
    if (to === undefined) return;
    event.preventDefault();
    const next = (to + items.length) % items.length;
    setActive(next);
    (list.current!.children[next] as HTMLElement).focus();
  };
  return (
      <div className={`tabs ${className}`}>
        <div className="tablist" role="tablist" aria-label={title} ref={list} onKeyDown={move}>
          {items.map((x, i) => (
            <button key={x.id} type="button" role="tab" id={`${id}-${x.id}`} aria-selected={i === active} aria-controls={`${id}-panel`} tabIndex={i === active ? 0 : -1} onClick={() => setActive(i)}>
              {i === active && <span className="tab-line" ref={line} />}
              {x.logo && <img src={(dark && x.logoDark) || x.logo} alt="" width="28" height="28" />}
              {x.code ? <code>{x.label}</code> : x.note || x.logo ? <span>{x.label}</span> : x.label}
              {x.note && <span>{x.note}</span>}
            </button>
          ))}
        </div>
        <div className="tabpanel" role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-${item.id}`} key={item.id}>{panels[`p${active}`]}</div>
      </div>
  );
}
