// Lo que se ejecuta dentro de cada entorno. Cada librería se empaqueta por separado.
export type BenchLang = "bash" | "css" | "html" | "json" | "tsx" | "typescript";
export type Highlight = (code: string, lang: BenchLang) => string;
export interface Block { lang: BenchLang; code: string }
export interface Task { kind: "cold" | "hot"; blocks: Block[] }

export type Run = (task: Task) => { ms: number; chars: number };

export function expose(create: (langs: BenchLang[]) => Highlight): void {
  (globalThis as { benchRun?: Run }).benchRun = ({ kind, blocks }) => {
    const langs = [...new Set(blocks.map((b) => b.lang))];
    let chars = 0;
    if (kind === "cold") {
      // Crear el resaltador y resaltar por primera vez
      const start = performance.now();
      const highlight = create(langs);
      for (const b of blocks) chars += highlight(b.code, b.lang).length;
      return { ms: performance.now() - start, chars };
    }
    const highlight = create(langs);
    const round = () => {
      for (const b of blocks) chars += highlight(b.code, b.lang).length;
    };
    // Calentar 1 s y medir otro: así la resolución del reloj (1 ms en algunos navegadores) no pesa
    for (const end = performance.now() + 1000; performance.now() < end; ) round();
    const start = performance.now();
    let rounds = 0;
    while (performance.now() - start < 1000) {
      round();
      rounds++;
    }
    return { ms: (performance.now() - start) / rounds, chars };
  };
}
