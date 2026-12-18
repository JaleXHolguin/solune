// Isla del carrete de temas. Recibe los colores de cada tema como props; el CSS del elegido se descarga al parar.
import { type KeyboardEvent, memo, type PointerEvent, useEffect, useRef, useState } from "react";
import { spring, useReducedMotion, Value } from "./motion.ts";
import type { Lang } from "./i18n.ts";
import { currentTheme, DEFAULT_THEME, setTheme } from "./theme.ts";
import { type Colors, label } from "./theme-colors.ts";
// Un módulo por tema: el carrete solo descarga aquel en el que se para
import loaders from "virtual:solune/theme-loaders";

export interface ReelTheme { name: string; colors: Colors }

const loadCss = (name: string) => loaders[name]();
/** Un fotograma: cinco líneas de código en miniatura con los colores del tema. */
const LINES = [["keyword", 0, 14, "function", 17, 22], ["fg", 6, 10, "string", 19, 26], ["type", 6, 18, "number", 27, 8], ["comment", 6, 34], ["keyword", 0, 10, "fg", 13, 12]] as const;

const Frame = memo(({ colors }: { colors: Record<string, string> }) => (
  <svg viewBox="0 0 60 78" aria-hidden="true">
    <rect width="60" height="78" rx="3" fill={colors.bg} />
    {LINES.map((line, y) => Array.from({ length: line.length / 3 }, (_, k) => (
      <rect key={`${y}-${k}`} x={8 + (line[k * 3 + 1] as number)} y={16 + y * 10} width={line[k * 3 + 2]} height="4" rx="1" fill={colors[line[k * 3]!]} />
    )))}
  </svg>
));

/** Los 64 temas en un carrete. Al pararlo cambian las variables CSS de la página. */
const TEXT = {
  es: { hint: "Gira el carrete: cambia el tema de toda la página", label: "Tema de la página" },
  en: { hint: "Spin the reel: it changes the theme of the whole page", label: "Page theme" },
};

export function Reel({ themes, lang }: { themes: ReelTheme[]; lang: Lang }) {
  const t = TEXT[lang];
  const COUNT = themes.length;
  const STEP = 360 / COUNT;
  const wrap = (i: number) => ((i % COUNT) + COUNT) % COUNT;
  const indexAt = (angle: number) => wrap(Math.round(-angle / STEP));
  const reduced = useReducedMotion();
  const box = useRef<HTMLDivElement>(null);
  const [radius, setRadius] = useState(900);
  // El HTML compilado trae el tema por defecto; al hidratar, el carrete entra hasta el tema elegido
  const first = useRef(themes.findIndex((t) => t.name === DEFAULT_THEME)).current;
  const [angle] = useState(() => new Value(-first * STEP));
  const [shown, setShown] = useState(first);
  const entering = useRef(!reduced);
  const wheel = useRef<HTMLDivElement>(null);
  const wanted = useRef("");
  const drag = useRef<{ x: number; from: number; moved: boolean; speed: number; last: number; time: number } | null>(null);

  useEffect(() => {
    const measure = () => setRadius(Math.min(1150, Math.max(640, box.current!.clientWidth * 0.8)));
    const watch = new ResizeObserver(measure);
    watch.observe(box.current!);
    return () => watch.disconnect();
  }, []);
  // Con onWheel de React no se puede cancelar el desplazamiento: es un listener pasivo
  useEffect(() => {
    const listener = (e: WheelEvent) => roll.current(e);
    const node = box.current!;
    node.addEventListener("wheel", listener, { passive: false });
    return () => node.removeEventListener("wheel", listener);
  }, []);
  useEffect(() => angle.on((value) => {
    wheel.current!.style.transform = `rotate(${value}deg)`;
    if (!entering.current) setShown(indexAt(value));
  }), [angle]);
  useEffect(() => {
    const start = Math.max(0, themes.findIndex((t) => t.name === currentTheme().name));
    setShown(start);
    if (reduced) {
      entering.current = false;
      return angle.set(-start * STEP);
    }
    const intro = spring(angle, -start * STEP, { stiffness: 60, damping: 17, onComplete: () => (entering.current = false) }, -start * STEP + 26);
    return () => intro.stop();
  }, [angle, reduced]);

  const go = (to: number) => {
    entering.current = false;
    const target = Math.round(to / STEP) * STEP;
    // La página cambia una sola vez, al parar: pasar por cada tema intermedio sería un parpadeo
    const { name } = themes[indexAt(target)];
    wanted.current = name;
    const css = loadCss(name);
    const stop = () => void css.then((text) => {
      // Si mientras tanto se eligió otro, este ya no cuenta
      if (wanted.current === name) void setTheme({ name, css: text });
    });
    if (!reduced) return void spring(angle, target, { stiffness: 170, damping: 26, restDelta: 0.05, restSpeed: 0.5, onComplete: stop });
    angle.set(target);
    stop();
  };
  const down = (e: PointerEvent) => {
    if (e.button) return;
    angle.stop();
    entering.current = false;
    drag.current = { x: e.clientX, from: angle.get(), moved: false, speed: 0, last: e.clientX, time: e.timeStamp };
  };
  const move = (e: PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    if (!d.moved && Math.abs(e.clientX - d.x) > 4) {
      d.moved = true;
      box.current!.setPointerCapture(e.pointerId);
    }
    if (!d.moved) return;
    d.speed = (e.clientX - d.last) / Math.max(1, e.timeStamp - d.time);
    d.last = e.clientX;
    d.time = e.timeStamp;
    angle.set(d.from + ((e.clientX - d.x) / radius) * (180 / Math.PI));
  };
  const up = (e: PointerEvent) => {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    if (d.moved) return go(angle.get() + ((d.speed * 180) / radius) * (180 / Math.PI));
    const frame = (e.target as Element).closest<HTMLElement>("[data-i]");
    if (!frame) return;
    const offset = wrap(Number(frame.dataset.i) - indexAt(angle.get()));
    go(angle.get() - (offset > COUNT / 2 ? offset - COUNT : offset) * STEP);
  };
  // Rueda horizontal, o Mayús + rueda: gira el carrete. La rueda vertical sola sigue desplazando la página
  const settle = useRef(0);
  const roll = useRef((_: WheelEvent) => {});
  roll.current = (e: WheelEvent) => {
    const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.shiftKey ? e.deltaY : 0;
    if (!delta) return;
    e.preventDefault();
    angle.stop();
    entering.current = false;
    angle.set(angle.get() - (delta / radius) * (180 / Math.PI));
    clearTimeout(settle.current);
    settle.current = window.setTimeout(() => go(angle.get()), 140);
  };
  const key = (e: KeyboardEvent) => {
    const by = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 8, PageDown: -8 }[e.key];
    if (!by) return;
    e.preventDefault();
    go(angle.get() - by * STEP);
  };

  const width = ((2 * Math.PI * radius) / COUNT) * 0.88;
  return (
    <div className="reel">
      <p className="reel-name"><strong>{label(themes[shown].name)}</strong><span>{t.hint}</span></p>
      <div
        className="reel-window" ref={box} role="slider" tabIndex={0} aria-label={t.label}
        aria-valuemin={1} aria-valuemax={COUNT} aria-valuenow={shown + 1} aria-valuetext={label(themes[shown].name)}
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onKeyDown={key}
      >
        <div className="reel-wheel" ref={wheel} style={{ transform: `rotate(${-first * STEP}deg)`, transformOrigin: `50% ${radius}px` }}>
          {themes.map((t, i) => (
            <div key={t.name} className="reel-frame" data-i={i} data-on={i === shown || undefined} style={{ width, marginLeft: -width / 2, transformOrigin: `50% ${radius}px`, transform: `rotate(${i * STEP}deg)` }}>
              <Frame colors={t.colors} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
