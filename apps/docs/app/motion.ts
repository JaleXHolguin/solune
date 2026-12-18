// Lo poco de animación que usan el carrete y la carrera: un valor animable, un muelle y un tween lineal.
// Sustituye a la librería motion, que pesaba unas diez veces más.
import { useEffect, useState } from "react";

type Listener = (value: number) => void;

/** Un número que avisa al cambiar. Lo anima como mucho una animación a la vez. */
export class Value {
  private listeners = new Set<Listener>();
  private frame = 0;
  /** Velocidad en unidades por segundo, para que un muelle nuevo siga el impulso del anterior. */
  velocity = 0;
  private current: number;
  constructor(value: number) {
    this.current = value;
  }
  get = () => this.current;
  set = (value: number) => {
    this.current = value;
    for (const listener of this.listeners) listener(value);
  };
  on(listener: Listener) {
    this.listeners.add(listener);
    return () => void this.listeners.delete(listener);
  }
  stop() {
    cancelAnimationFrame(this.frame);
    this.velocity = 0;
  }
  /** Avanza la animación hasta que `step` devuelve false. */
  run(step: (dt: number) => boolean, done?: () => void) {
    cancelAnimationFrame(this.frame);
    let last = performance.now();
    const tick = (now: number) => {
      // Tiempo real, para que la animación dure lo mismo con pocos fotogramas. El muelle se integra en pasos
      // cortos, así que un salto largo es estable; el tope solo evita un salto tras volver de otra pestaña
      const dt = Math.min(1, (now - last) / 1000);
      last = now;
      if (step(dt)) this.frame = requestAnimationFrame(tick);
      else done?.();
    };
    this.frame = requestAnimationFrame(tick);
    return { stop: () => this.stop() };
  }
}

export interface SpringOptions { stiffness: number; damping: number; mass?: number; restDelta?: number; restSpeed?: number; onComplete?: () => void }

/** Muelle amortiguado hasta `to`. Con `from`, salta allí antes de empezar. */
export function spring(value: Value, to: number, { stiffness, damping, mass = 1, restDelta = 0.01, restSpeed = 0.1, onComplete }: SpringOptions, from?: number) {
  if (from !== undefined) {
    value.set(from);
    value.velocity = 0;
  }
  return value.run((dt) => {
    // Euler semiimplícito en pasos de 4 ms: estable con estas rigideces
    for (let left = dt; left > 0; left -= 0.004) {
      const h = Math.min(0.004, left);
      value.velocity += ((-stiffness * (value.get() - to) - damping * value.velocity) / mass) * h;
      value.set(value.get() + value.velocity * h);
    }
    if (Math.abs(value.get() - to) < restDelta && Math.abs(value.velocity) < restSpeed) {
      value.velocity = 0;
      value.set(to);
      return false;
    }
    return true;
  }, onComplete);
}

/** De 0 a `to` a velocidad constante. */
export function tween(to: number, seconds: number, onUpdate: (value: number) => void) {
  const value = new Value(0);
  let time = 0;
  value.on(onUpdate);
  return value.run((dt) => {
    time = Math.min(seconds, time + dt);
    value.set((time / seconds) * to);
    return time < seconds;
  });
}

/** No cambia lo que se pinta, solo las animaciones: se puede leer ya al hidratar. */
export function useReducedMotion() {
  const [reduced, setReduced] = useState(() => typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches);
  useEffect(() => {
    const query = matchMedia("(prefers-reduced-motion: reduce)");
    const read = () => setReduced(query.matches);
    query.addEventListener("change", read);
    return () => query.removeEventListener("change", read);
  }, []);
  return reduced;
}

/** Se vuelve true la primera vez que el elemento enseña `amount` de su alto. */
export function useInViewOnce(ref: { current: Element | null }, amount: number) {
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const watch = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      setSeen(true);
      watch.disconnect();
    }, { threshold: amount });
    watch.observe(ref.current!);
    return () => watch.disconnect();
  }, [ref, amount]);
  return seen;
}
