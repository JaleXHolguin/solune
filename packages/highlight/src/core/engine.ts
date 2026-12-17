// Lexer con estados. No sabe nada de ningún lenguaje.
import type { Embed, Language, Move, Next, Rule, TokenPick, TokenSpec } from "../define/types.ts";
import { countGroups, escapeRegex, fill, shiftBackrefs } from "./regex.ts";

export interface Token {
  text: string;
  /** Nombre del token; "" es texto normal. */
  token: string;
  /** Regla que lo generó, solo con `debugRules`. */
  rule?: string;
}

type RegexRule = Exclude<Rule, { include: string }>;
/** Una regla y su sitio: "estado.índice". */
interface SourceRule { rule: RegexRule; id: string }
type Pick = string | { sets: [Set<string> | null, string][] };
interface CompiledRule {
  /** Índice de su grupo en la regex combinada. */
  group: number;
  tokens: Pick | Pick[];
  next: Move[] | Embed | null;
  id: string;
}
/** Reglas seguidas de un estado, unidas en una sola regex. */
interface Chunk { regex: RegExp; rules: CompiledRule[] }
type CompiledState = Chunk[];

/** Pila de estados: lista enlazada inmutable, así guardarla entre líneas es gratis. */
export interface Frame {
  parent: Frame | null;
  grammar: Grammar | null;
  state: string;
  param: string;
  depth: number;
  /** Primer estado del lenguaje actual. */
  base: Frame;
  /** Solo en la base de un embebido. */
  until: RegExp | null;
  untilTokens: Pick | Pick[];
  /** Estados omitidos por superar el límite de profundidad. */
  skipped: number;
}

/** Caracteres de regex desde los que conviene compartir un tramo. */
const SHARED_LENGTH = 500;
const MAX_DEPTH = 100;
const MAX_IDLE = 20;
const MAX_CACHED_STATES = 500;
const WARM_UP = "\0".repeat(1100);

export class Grammar {
  readonly lang: Language;
  private cache = new Map<string, CompiledState>();
  private chunks = new Map<string, Chunk>();
  private sets = new Map<string, Set<string>>();

  constructor(lang: Language) {
    this.lang = lang;
  }

  private pick(spec: TokenPick): Pick {
    if (typeof spec === "string") return spec;
    return {
      sets: Object.entries(spec.cases).map(([list, token]) => {
        if (list === "@default") return [null, token];
        let set = this.sets.get(list);
        if (!set) {
          const words = this.lang.words[list.slice(1)] ?? [];
          this.sets.set(list, (set = new Set(this.lang.ignoreCase ? words.map((w) => w.toLowerCase()) : words)));
        }
        return [set, token];
      }),
    };
  }

  picks(spec: TokenSpec): Pick | Pick[] {
    return Array.isArray(spec) ? spec.map((s) => this.pick(s)) : this.pick(spec);
  }

  state(name: string, param: string): CompiledState {
    const key = `${name} ${param}`;
    let state = this.cache.get(key);
    if (!state) {
      if (this.cache.size >= MAX_CACHED_STATES) {
        this.cache.clear();
        this.chunks.clear();
      }
      this.cache.set(key, (state = this.compile(name, param)));
    }
    return state;
  }

  /**
   * Compilar las regex es casi todo el coste de la primera llamada, y muchos estados incluyen
   * las mismas reglas. Los tramos largos entre dos `include` se compilan una vez y se comparten;
   * los cortos se unen con sus vecinos, para no probar demasiadas regex en cada posición.
   */
  private compile(root: string, param: string): CompiledState {
    const state: CompiledState = [];
    const visited = new Set<string>();
    let pending: SourceRule[] = [];
    let run: SourceRule[] = [];
    const flush = () => {
      if (pending.length) state.push(this.chunk(pending, param));
      pending = [];
    };
    const endRun = () => {
      const long = run.reduce((n, { rule: [p] }) => n + (typeof p === "string" ? p : p.source).length, 0) >= SHARED_LENGTH;
      if (long) flush();
      pending.push(...run);
      if (long) flush();
      run = [];
    };
    const add = (name: string) => {
      if (visited.has(name)) return;
      visited.add(name);
      (this.lang.states[name] ?? []).forEach((rule, i) => {
        if ("include" in rule) {
          endRun();
          add(rule.include.slice(1));
        } else run.push({ rule, id: `${name}.${i}` });
      });
      endRun();
    };
    add(root);
    flush();
    return state;
  }

  private chunk(own: SourceRule[], param: string): Chunk {
    const key = own.map(({ rule, id }) => (typeof rule[0] === "string" ? `${id} ${param}` : id)).join("|");
    let chunk = this.chunks.get(key);
    if (!chunk) {
      let group = 1;
      const sources: string[] = [];
      const rules = own.map(({ rule: [pattern, spec, next], id }): CompiledRule => {
        const source = typeof pattern === "string" ? fill(pattern, ["", param], escapeRegex) : pattern.source;
        sources.push(`(${shiftBackrefs(source, group)})`);
        const rule = { group, tokens: this.picks(spec), next: toMoves(next), id: `${this.lang.name}.${id}` };
        group += 1 + countGroups(source);
        return rule;
      });
      const regex = new RegExp(sources.join("|"), this.lang.ignoreCase ? "yui" : "yu");
      // V8 compila dos veces cada regex: primero a bytecode y, si se repite, a código nativo.
      // Con un texto de más de 1000 caracteres pasa directo al nativo: la mitad de tiempo en frío.
      regex.exec(WARM_UP);
      this.chunks.set(key, (chunk = { regex, rules }));
    }
    return chunk;
  }
}

const toMoves = (next: Next | undefined): Move[] | Embed | null =>
  next === undefined ? null : typeof next === "string" ? [next] : next;

export function rootFrame(grammar: Grammar | null, parent: Frame | null = null): Frame {
  const frame: Frame = {
    parent, grammar, state: "root", param: "", depth: parent ? parent.depth + 1 : 0,
    base: null!, until: null, untilTokens: "", skipped: 0,
  };
  frame.base = frame;
  return frame;
}

/** Copia con otro número de estados omitidos; una base sigue siendo su propia base. */
function withSkipped(frame: Frame, skipped: number): Frame {
  const copy = { ...frame, skipped };
  if (frame.base === frame) copy.base = copy;
  return copy;
}

function applyMoves(frame: Frame, moves: Move[], match: ArrayLike<string | undefined>, at: number): Frame {
  for (const move of moves) {
    if (move === "@pop") {
      if (frame.skipped) frame = withSkipped(frame, frame.skipped - 1);
      else if (frame !== frame.base && frame.parent) frame = frame.parent;
    } else if (move === "@popall") frame = frame.base;
    else if (frame.depth >= MAX_DEPTH) frame = withSkipped(frame, frame.skipped + 1);
    else {
      const dot = move.indexOf(".");
      frame = {
        parent: frame, grammar: frame.grammar,
        state: dot < 0 ? move.slice(1) : move.slice(1, dot),
        param: dot < 0 ? "" : fill(move.slice(dot + 1), { length: 10, ...groupsAt(match, at) }),
        depth: frame.depth + 1, base: frame.base, until: null, untilTokens: "", skipped: 0,
      };
    }
  }
  return frame;
}

/** Grupos de una regla dentro de la coincidencia combinada: [0] es todo el texto. */
function groupsAt(match: ArrayLike<string | undefined>, at: number): Record<number, string | undefined> {
  const groups: Record<number, string | undefined> = {};
  for (let i = 0; i < 10; i++) groups[i] = match[at + i];
  return groups;
}

export class Lexer {
  private grammars: (name: string) => Grammar | null;
  private debug: boolean;
  private out: Token[] = [];

  constructor(grammars: (name: string) => Grammar | null, debug = false) {
    this.grammars = grammars;
    this.debug = debug;
  }

  private push(text: string, token: string, rule: string | undefined): void {
    if (!text) return;
    const last = this.out[this.out.length - 1];
    if (last && last.token === token && (!this.debug || last.rule === rule)) last.text += text;
    else this.out.push(this.debug ? { text, token, rule } : { text, token });
  }

  private pickToken(pick: Pick, text: string, ignoreCase: boolean): string {
    if (typeof pick === "string") return pick;
    const word = ignoreCase ? text.toLowerCase() : text;
    for (const [set, token] of pick.sets) if (!set || set.has(word)) return token;
    return "";
  }

  private emit(tokens: Pick | Pick[], match: ArrayLike<string | undefined>, at: number, grammar: Grammar | null, rule: string) {
    const ignoreCase = grammar?.lang.ignoreCase ?? false;
    const text = match[at]!;
    if (!Array.isArray(tokens)) return this.push(text, this.pickToken(tokens, text, ignoreCase), rule);
    let used = 0;
    for (let i = 0; i < tokens.length; i++) {
      const part = match[at + 1 + i];
      if (!part) continue;
      this.push(part, this.pickToken(tokens[i], part, ignoreCase), rule);
      used += part.length;
    }
    if (used < text.length) this.push(text.slice(used), "", rule);
  }

  /** Resalta una línea y devuelve la pila con la que empieza la siguiente. */
  line(line: string, start: Frame, out: Token[]): Frame {
    this.out = out;
    let frame = start;
    let pos = 0;
    for (let guard = 0; guard <= line.length + MAX_IDLE; guard++) {
      // Un embebido termina en su `until`, sin importar en qué estado esté por dentro.
      let text = line;
      let closing: { base: Frame; match: RegExpExecArray } | null = null;
      for (const base of embedBases(frame)) {
        base.until!.lastIndex = pos;
        const match = base.until!.exec(text);
        if (match) {
          closing = { base, match };
          text = text.slice(0, match.index);
        }
      }
      const base = frame.base;
      [pos, frame] = this.run(text, pos, frame);
      if (frame.base !== base) continue; // entró a otro embebido: recalcular el límite
      if (!closing) return frame;
      const { match } = closing;
      this.emit(closing.base.untilTokens, match, 0, null, "until");
      pos = match.index + match[0].length;
      frame = closing.base.parent!;
    }
    this.push(line.slice(pos), "", "limit");
    return frame;
  }

  /** Avanza hasta el final de `text` o hasta entrar a un embebido. */
  private run(text: string, pos: number, frame: Frame): [number, Frame] {
    let idle = 0;
    let compiled: CompiledState | undefined;
    for (;;) {
      const grammar = frame.grammar;
      if (!grammar) {
        this.push(text.slice(pos), "", "plain");
        return [text.length, frame];
      }
      compiled ??= grammar.state(frame.state, frame.param);
      let match: RegExpExecArray | null = null;
      let rules: CompiledRule[] = [];
      for (const chunk of compiled) {
        chunk.regex.lastIndex = pos;
        match = chunk.regex.exec(text);
        if (match) {
          rules = chunk.rules;
          break;
        }
      }
      if (match) {
        let i = 0;
        while (match[rules[i].group] === undefined) i++;
        const rule = rules[i];
        const length = match[0].length;
        if (length || (rule.next && idle < MAX_IDLE)) {
          if (length) {
            this.emit(rule.tokens, match, rule.group, grammar, rule.id);
            pos += length;
            idle = 0;
          } else idle++;
          if (Array.isArray(rule.next)) {
            const next = applyMoves(frame, rule.next, match, rule.group);
            if (frame !== next) compiled = undefined;
            frame = next;
          } else if (rule.next) return [pos, this.enter(frame, rule.next, rule.tokens, match, rule.group)];
          continue;
        }
      }
      if (pos >= text.length) return [pos, frame];
      // Nada coincide: un punto de código como texto normal.
      const char = String.fromCodePoint(text.codePointAt(pos)!);
      this.push(char, "", "none");
      pos += char.length;
      idle = 0;
    }
  }

  private enter(parent: Frame, embed: Embed, tokens: Pick | Pick[], match: RegExpExecArray, at: number): Frame {
    const groups = { length: 10, ...groupsAt(match, at) };
    const grammar = parent.depth < MAX_DEPTH ? this.grammars(fill(embed.embed, groups)) : null;
    const frame = rootFrame(grammar, parent);
    const source = typeof embed.until === "string" ? fill(embed.until, groups, escapeRegex) : embed.until.source;
    frame.until = new RegExp(source, parent.grammar!.lang.ignoreCase ? "gui" : "gu");
    const untilTokens = embed.untilToken === undefined ? tokens : parent.grammar!.picks(embed.untilToken);
    // Los grupos de la apertura no sirven para el cierre.
    frame.untilTokens = embed.untilToken === undefined && Array.isArray(untilTokens) ? untilTokens[0] : untilTokens;
    return frame;
  }
}

const NONE: Frame[] = [];
/** Bases de los embebidos activos, de fuera hacia dentro. */
function embedBases(frame: Frame): Frame[] {
  if (!frame.base.until) return NONE;
  const bases: Frame[] = [];
  for (let b: Frame | undefined = frame.base; b?.until; b = b.parent?.base) bases.unshift(b);
  return bases;
}
