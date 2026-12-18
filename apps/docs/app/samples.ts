// Las muestras de código de la portada y del creador de temas, en cada idioma
import type { Lang } from "./i18n.ts";

const es = [
  { id: "uso.ts", lang: "typescript", code: `import { createHighlighter } from '@solune/highlight';
import tsx from '@solune/highlight/langs/tsx';
import '@solune/highlight/base.css';
import '@solune/highlight/themes/github-light.css';

// Se crea una vez y se reutiliza
const hl = createHighlighter({ langs: [tsx] });

const html = hl.html('<App modo="claro" />', {
  lang: 'tsx',
  lineNumbers: true,
  highlightLines: [1],
});` },
  { id: "Sala.tsx", lang: "tsx", code: `type Butaca = { fila: string; numero: number; libre: boolean };

export function Sala({ butacas }: { butacas: Butaca[] }) {
  const [elegida, elegir] = useState<Butaca | null>(null);
  // Solo se pueden elegir las libres
  return (
    <ul className="sala">
      {butacas.map((b) => (
        <li key={b.fila + b.numero}>
          <button disabled={!b.libre} onClick={() => elegir(b)}>
            {b.fila}{b.numero}
          </button>
        </li>
      ))}
    </ul>
  );
}` },
  { id: "carrete.rs", lang: "rust", code: `/// Un carrete de fotogramas que se gira a mano.
pub struct Carrete<'a> {
    fotogramas: Vec<&'a str>,
    posicion: usize,
}

impl<'a> Carrete<'a> {
    pub fn girar(&mut self, pasos: usize) -> Option<&'a str> {
        let total = self.fotogramas.len();
        if total == 0 {
            return None;
        }
        self.posicion = (self.posicion + pasos) % total;
        self.fotogramas.get(self.posicion).copied()
    }
}` },
  { id: "cartelera.sql", lang: "sql", code: `-- Las salas más llenas de la semana
select s.nombre, p.titulo, count(*) as entradas,
       round(100.0 * count(*) / s.aforo, 1) as ocupacion
from entradas e
join funciones f on f.id = e.funcion_id
join salas s on s.id = f.sala_id
join peliculas p on p.id = f.pelicula_id
where f.fecha between '1896-11-01' and '1896-11-07'
group by s.nombre, s.aforo, p.titulo
having count(*) > 20
order by ocupacion desc
limit 10;` },
  { id: "sala.css", lang: "css", code: `/* La butaca elegida se enciende */
.sala > li:hover,
#escenario[data-activo="si"] {
  --brillo: 0.8;
  color: #f2c14e;
  padding: 12px 1.5rem;
  background: color-mix(in oklab, var(--luz) 40%, transparent);
}

@media (width < 40rem) {
  .sala { display: grid; }
}` },
];

const en = [
  { id: "usage.ts", lang: "typescript", code: `import { createHighlighter } from '@solune/highlight';
import tsx from '@solune/highlight/langs/tsx';
import '@solune/highlight/base.css';
import '@solune/highlight/themes/github-light.css';

// Create it once and reuse it
const hl = createHighlighter({ langs: [tsx] });

const html = hl.html('<App mode="light" />', {
  lang: 'tsx',
  lineNumbers: true,
  highlightLines: [1],
});` },
  { id: "Theater.tsx", lang: "tsx", code: `type Seat = { row: string; number: number; free: boolean };

export function Theater({ seats }: { seats: Seat[] }) {
  const [picked, pick] = useState<Seat | null>(null);
  // Only free seats can be picked
  return (
    <ul className="theater">
      {seats.map((s) => (
        <li key={s.row + s.number}>
          <button disabled={!s.free} onClick={() => pick(s)}>
            {s.row}{s.number}
          </button>
        </li>
      ))}
    </ul>
  );
}` },
  { id: "reel.rs", lang: "rust", code: `/// A film reel you spin by hand.
pub struct Reel<'a> {
    frames: Vec<&'a str>,
    position: usize,
}

impl<'a> Reel<'a> {
    pub fn spin(&mut self, steps: usize) -> Option<&'a str> {
        let total = self.frames.len();
        if total == 0 {
            return None;
        }
        self.position = (self.position + steps) % total;
        self.frames.get(self.position).copied()
    }
}` },
  { id: "showtimes.sql", lang: "sql", code: `-- The busiest screens of the week
select s.name, m.title, count(*) as tickets,
       round(100.0 * count(*) / s.capacity, 1) as occupancy
from tickets t
join showings sh on sh.id = t.showing_id
join screens s on s.id = sh.screen_id
join movies m on m.id = sh.movie_id
where sh.date between '1896-11-01' and '1896-11-07'
group by s.name, s.capacity, m.title
having count(*) > 20
order by occupancy desc
limit 10;` },
  { id: "theater.css", lang: "css", code: `/* The picked seat lights up */
.theater > li:hover,
#stage[data-active="yes"] {
  --glow: 0.8;
  color: #f2c14e;
  padding: 12px 1.5rem;
  background: color-mix(in oklab, var(--light) 40%, transparent);
}

@media (width < 40rem) {
  .theater { display: grid; }
}` },
];

export type Sample = (typeof es)[number];
export const SAMPLES: Record<Lang, Sample[]> = { es, en };
