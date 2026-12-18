// Isla "Crea tu tema": toda la página de temas, salvo el título.
import { type MouseEvent, useEffect, useMemo, useRef, useState } from "react";
import { createHighlighter } from "../../../packages/highlight/src/core/index.ts";
import cssLang from "../../../packages/highlight/src/langs/css.ts";
import rust from "../../../packages/highlight/src/langs/rust.ts";
import sql from "../../../packages/highlight/src/langs/sql.ts";
import tsx from "../../../packages/highlight/src/langs/tsx.ts";
import typescript from "../../../packages/highlight/src/langs/typescript.ts";
import { Code as Block, File as Box } from "./code.tsx";
import { contrast, essential, ESSENTIAL, type Mode, type Options, pairCss, readVars, resolve, source, tailwindCss, type Vars } from "./generate.ts";
import { decimal, type Lang } from "./i18n.ts";
import { type Sample, SAMPLES } from "./samples.ts";
import { label, themes } from "./themes.ts";

/** Los lenguajes de las muestras y del CSS que se copia. */
const hl = createHighlighter({ langs: [typescript, tsx, rust, sql, cssLang] });
const Code = (props: Omit<Parameters<typeof Block>[0], "hl">) => <Block hl={hl} {...props} />;
const File = (props: Omit<Parameters<typeof Box>[0], "hl">) => <Box hl={hl} {...props} />;

/** `palette` cambia un color en todas las variables que lo usan; `tokens`, una sola variable. */
interface Side { base: string; palette: Record<string, string>; tokens: Record<string, string> }
interface State { light: Side; dark: Side; short: boolean; tailwind: boolean; options: Options }

const side = (base: string): Side => ({ base, palette: {}, tokens: {} });
const INITIAL: State = {
  light: side("github-light"),
  dark: side("catppuccin-mocha"),
  short: false,
  tailwind: false,
  options: { main: "light", classes: true, attribute: true, system: false },
};
const KEY = "solune:pareja";
const MODES = ["light", "dark"] as const satisfies readonly Mode[];
const sorted = [...themes].sort((a, b) => a.name.localeCompare(b.name));
const cssOf = Object.fromEntries(themes.map((t) => [t.name, t.css]));
/** Todo lo que define algún tema: la vista previa lo anula para que no se cuele el tema de la página. */
const EVERY = new Set(themes.flatMap((t) => [...readVars(t.css).keys()]));

const NAMES_ES: Record<string, string> = {
  bg: "Fondo", fg: "Texto", comment: "Comentarios", keyword: "Palabras clave", string: "Cadenas", number: "Números", function: "Funciones", type: "Tipos",
  variable: "Variables", parameter: "Parámetros", property: "Propiedades", constant: "Constantes", storage: "Declaraciones", operator: "Operadores", punctuation: "Signos",
  tag: "Etiquetas", attribute: "Atributos", builtin: "Integrados", regex: "Regex", escape: "Escapes", heading: "Títulos", link: "Enlaces", "language-variable": "this y self",
  component: "Componentes", "object-key": "Claves de objeto", "css-property": "Propiedades CSS", inserted: "Añadido", deleted: "Borrado", "link-text": "Texto de enlaces",
  "line-number": "Números de línea", "line-highlight": "Línea destacada", selection: "Selección",
};
const NAMES_EN: Record<string, string> = {
  bg: "Background", fg: "Text", comment: "Comments", keyword: "Keywords", string: "Strings", number: "Numbers", function: "Functions", type: "Types",
  variable: "Variables", parameter: "Parameters", property: "Properties", constant: "Constants", storage: "Declarations", operator: "Operators", punctuation: "Punctuation",
  tag: "Tags", attribute: "Attributes", builtin: "Built-ins", regex: "Regex", escape: "Escapes", heading: "Headings", link: "Links", "language-variable": "this and self",
  component: "Components", "object-key": "Object keys", "css-property": "CSS properties", inserted: "Inserted", deleted: "Deleted", "link-text": "Link text",
  "line-number": "Line numbers", "line-highlight": "Highlighted line", selection: "Selection",
};

const TEXT = {
  es: {
    names: NAMES_ES, modes: { light: "Claro", dark: "Oscuro" }, more: (n: number) => ` y ${n} más`, lowContrast: "Contraste bajo", hexOf: (name: string) => `Código de ${name}`,
    base: "Tema de partida", lights: "Claros", darks: "Oscuros", undo: "Deshacer cambios", loose: "Ajustar un token suelto",
    sample: "Código de muestra", clickHint: "Haz clic en una parte del código para ir a su color.",
    yourCss: "Tu CSS", format: "Formato", plainCss: "CSS normal", how: "Cómo se elige el modo",
    classes: "Clases", attribute: "Atributo", system: "Preferencia del sistema", pickOne: "Marca al menos una opción, o el segundo tema no se usará nunca.",
    main: "Modo por defecto", vars: "Variables", all: "Todas, fiel al tema original", essential: "Las ocho esenciales; el resto las hereda",
    importIt: "Importa", andThis: "y este archivo. No importes además un tema de Solune: sus variables tendrían prioridad.",
    utilities: "Los ocho colores esenciales son también utilidades, y cambian solos con el modo.", variant: "El archivo define la variante", variantEnd: ": si ya tenías una, deja solo esta.",
    files: { theme: "solune-tema.css", styles: "estilos.css", card: "Tarjeta.tsx", sample: "Sala.tsx", switch: "cambiar-modo.ts" },
    withAttribute: "// Con data-theme", withClasses: "// Con clases", dark: "oscuro",
  },
  en: {
    names: NAMES_EN, modes: { light: "Light", dark: "Dark" }, more: (n: number) => ` and ${n} more`, lowContrast: "Low contrast", hexOf: (name: string) => `${name} code`,
    base: "Starting theme", lights: "Light", darks: "Dark", undo: "Undo changes", loose: "Adjust a single token",
    sample: "Sample code", clickHint: "Click any part of the code to jump to its color.",
    yourCss: "Your CSS", format: "Format", plainCss: "Plain CSS", how: "How the mode is chosen",
    classes: "Classes", attribute: "Attribute", system: "System preference", pickOne: "Check at least one option, or the second theme will never be used.",
    main: "Default mode", vars: "Variables", all: "All of them, true to the original theme", essential: "The eight essentials; the rest inherit them",
    importIt: "Import", andThis: "and this file. Don't import a Solune theme as well: its variables would win.",
    utilities: "The eight essential colors are also utilities, and they switch with the mode on their own.", variant: "The file defines the", variantEnd: " variant: if you already had one, keep only this one.",
    files: { theme: "solune-theme.css", styles: "styles.css", card: "Card.tsx", sample: "Theater.tsx", switch: "switch-mode.ts" },
    withAttribute: "// With data-theme", withClasses: "// With classes", dark: "dark",
  },
};
type Text = (typeof TEXT)[Lang];
/** Se pintan detrás o alrededor del código: no son texto y no se les mide el contraste. */
const CHROME = ["bg", "line-number", "line-highlight", "selection"];
const LOOSE = Object.keys(NAMES_ES).filter((name) => !CHROME.includes(name));
const isHex = (value: string) => /^#[\da-f]{6}/i.test(value);

function load(): State {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "null") as State | null;
    if (saved && saved.light.base in cssOf && saved.dark.base in cssOf) return { ...INITIAL, ...saved, options: { ...INITIAL.options, ...saved.options } };
  } catch { /* sin almacenamiento o con datos de otra versión */ }
  return INITIAL;
}
function build({ base, palette, tokens }: Side, short: boolean): Vars {
  const vars: Vars = new Map([...readVars(cssOf[base])].map(([name, value]) => [name, palette[value] ?? value]));
  for (const [name, value] of Object.entries(tokens)) vars.set(name, value);
  return short ? essential(vars) : vars;
}

function Swatch({ t, lang, id, name, hint, value, bg, changed, onChange }: { t: Text; lang: Lang; id?: string; name: string; hint?: string; value: string; bg?: string; changed: boolean; onChange: (value: string) => void }) {
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  const ratio = bg && contrast(value, bg);
  return (
    <li id={id} className="swatch" data-changed={changed || undefined}>
      <input type="color" aria-label={name} value={value.slice(0, 7)} onChange={(e) => onChange(e.target.value + value.slice(7))} />
      <span className="swatch-name" title={hint}>{name}{ratio && ratio < 3 ? <em>{t.lowContrast}, {decimal(lang, ratio, 1)}</em> : null}</span>
      <input type="text" aria-label={t.hexOf(name)} value={text} spellCheck={false} maxLength={9}
        onChange={(e) => { setText(e.target.value); if (/^#([\da-f]{2}){3,4}$/i.test(e.target.value)) onChange(e.target.value.toLowerCase()); }}
        onBlur={() => setText(value)} />
    </li>
  );
}

function Editor({ t, lang, mode, value, short, sample, onChange }: { t: Text; lang: Lang; mode: Mode; value: Side; short: boolean; sample: Sample; onChange: (side: Side) => void }) {
  const title = t.modes[mode];
  const original = useMemo(() => readVars(cssOf[value.base]), [value.base]);
  const vars = build(value, short);
  const groups = useMemo(() => {
    const out = new Map<string, string[]>();
    for (const [name, color] of original) if (isHex(color) && (!short || ESSENTIAL.includes(name))) out.set(color, [...(out.get(color) ?? []), name]);
    return [...out];
  }, [original, short]);
  const describe = (names: string[]) => {
    const known = names.filter((n) => t.names[n]).map((n) => t.names[n]);
    const shown = (known.length ? known : names).slice(0, 2);
    return shown.join(", ") + (names.length > shown.length ? t.more(names.length - shown.length) : "");
  };
  const bg = resolve("bg", vars);
  const edited = Object.keys(value.palette).length + Object.keys(value.tokens).length;
  /** Un clic en el código lleva al color que lo pinta. */
  const find = (e: MouseEvent) => {
    const token = /sol-([\w-]+)/.exec((e.target as Element).closest("span[class^=sol-]")?.className ?? "")?.[1] ?? "fg";
    const name = source(token, short ? essential(original) : original);
    const row = document.getElementById(`${mode}-${resolve(name, original).slice(1)}`);
    row?.scrollIntoView({ block: "nearest" });
    row?.querySelector("input")?.focus();
  };
  const style = Object.fromEntries([...EVERY].map((name) => [`--sol-${name}`, vars.get(name) ?? "initial"]));
  return (
    <section className="side-editor" aria-labelledby={`${mode}-title`}>
      <div className="side-head">
        <h2 id={`${mode}-title`}>{title}</h2>
        <label><span className="sr-only">{t.base}, {title}</span>
          <select value={value.base} onChange={(e) => onChange(side(e.target.value))}>
            {[[t.lights, false], [t.darks, true]].map(([name, dark]) => (
              <optgroup key={String(name)} label={String(name)}>{sorted.filter((t) => t.dark === dark).map((t) => <option key={t.name} value={t.name}>{label(t.name)}</option>)}</optgroup>
            ))}
          </select>
        </label>
        <button type="button" className="text-button" disabled={!edited} onClick={() => onChange(side(value.base))}>{t.undo}</button>
      </div>
      <div className="side-preview" style={{ ...style, colorScheme: mode }} onClick={find}><Code code={sample.code} lang={sample.lang} /></div>
      <ul className="swatches">
        {groups.map(([color, names]) => {
          const now = value.palette[color] ?? color;
          return <Swatch t={t} lang={lang} key={color} id={`${mode}-${color.slice(1)}`} name={describe(names)} hint={names.map((n) => `--sol-${n}`).join("\n")} value={now} bg={names.every((n) => CHROME.includes(n)) ? undefined : bg} changed={now !== color}
            onChange={(next) => onChange({ ...value, palette: { ...value.palette, [color]: next } })} />;
        })}
      </ul>
      {!short && <details>
        <summary>{t.loose}</summary>
        <ul className="swatches">{LOOSE.map((name) => <Swatch t={t} lang={lang} key={name} name={t.names[name]} hint={`--sol-${name}`} value={resolve(name, vars)} changed={name in value.tokens} onChange={(next) => onChange({ ...value, tokens: { ...value.tokens, [name]: next } })} />)}</ul>
      </details>}
    </section>
  );
}

// En la capa components, las utilidades que pongas en el bloque ganan a los estilos de base.css
const tailwindEntry = (t: Text) => `@import 'tailwindcss';
@import '@solune/highlight/base.css' layer(components);
@import './${t.files.theme}';`;
const tailwindUse = (t: Text) => `<figure className="rounded-lg bg-sol-bg text-sol-fg dark:border dark:border-white/10">
  <figcaption className="px-4 py-2 text-sol-comment">${t.files.sample}</figcaption>
  <CodeBlock code={code} lang="tsx" />
</figure>`;

export function Maker({ lang }: { lang: Lang }) {
  const t = TEXT[lang];
  const samples = SAMPLES[lang];
  // El HTML compilado trae la pareja inicial; la guardada se carga al hidratar
  const [state, setState] = useState(INITIAL);
  const [sample, setSample] = useState<string>(SAMPLES[lang][1].id);
  const loaded = useRef(false);
  useEffect(() => setState(load()), []);
  useEffect(() => {
    if (!loaded.current) return void (loaded.current = true);
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* sin almacenamiento */ }
  }, [state]);
  const { options } = state;
  const set = (change: Partial<Options>) => setState({ ...state, options: { ...options, ...change } });
  const css = (state.tailwind ? tailwindCss : pairCss)({ light: build(state.light, state.short), dark: build(state.dark, state.short) }, options);
  const alone = !options.classes && !options.attribute;
  const uses = [
    options.attribute && `${t.withAttribute}\ndocument.documentElement.dataset.theme = 'dark';`,
    options.classes && `${t.withClasses}\ndocument.documentElement.classList.toggle('dark', ${t.dark});\ndocument.documentElement.classList.toggle('light', !${t.dark});`,
  ].filter(Boolean).join("\n\n");
  const current = samples.find((s) => s.id === sample)!;
  return (
    <>
      <div className="maker">
        <div className="maker-bar">
          <label>{t.sample} <select value={sample} onChange={(e) => setSample(e.target.value)}>{samples.map((s) => <option key={s.id}>{s.id}</option>)}</select></label>
          <p className="note">{t.clickHint}</p>
        </div>
        <div className="sides">{MODES.map((mode) => <Editor t={t} lang={lang} key={`${mode}-${state[mode].base}`} mode={mode} value={state[mode]} short={state.short} sample={current} onChange={(next) => setState({ ...state, [mode]: next })} />)}</div>
      </div>
      <section className="block export">
        <div className="export-options">
          <h2>{t.yourCss}</h2>
          <fieldset>
            <legend>{t.format}</legend>
            <label><input type="radio" name="format" checked={!state.tailwind} onChange={() => setState({ ...state, tailwind: false })} /><span>{t.plainCss}</span></label>
            <label><input type="radio" name="format" checked={state.tailwind} onChange={() => setState({ ...state, tailwind: true })} /><span>Tailwind v4</span></label>
          </fieldset>
          <fieldset>
            <legend>{t.how}</legend>
            <label><input type="checkbox" checked={options.classes} onChange={(e) => set({ classes: e.target.checked })} /><span>{t.classes} <code>.light</code> {lang === "es" ? "y" : "and"} <code>.dark</code></span></label>
            <label><input type="checkbox" checked={options.attribute} onChange={(e) => set({ attribute: e.target.checked })} /><span>{t.attribute} <code>data-theme</code></span></label>
            <label><input type="checkbox" checked={options.system} onChange={(e) => set({ system: e.target.checked })} /><span>{t.system}</span></label>
            {alone && !options.system && <p className="warn">{t.pickOne}</p>}
          </fieldset>
          <fieldset>
            <legend>{t.main}</legend>
            {MODES.map((mode) => <label key={mode}><input type="radio" name="main" checked={options.main === mode} onChange={() => set({ main: mode })} /><span>{t.modes[mode]}</span></label>)}
          </fieldset>
          <fieldset>
            <legend>{t.vars}</legend>
            <label><input type="radio" name="short" checked={!state.short} onChange={() => setState({ ...state, short: false })} /><span>{t.all}</span></label>
            <label><input type="radio" name="short" checked={state.short} onChange={() => setState({ ...state, short: true })} /><span>{t.essential}</span></label>
          </fieldset>
        </div>
        <div className="export-code">
          <File locale={lang} name={t.files.theme} code={css} lang="css" numbers={false} />
          <p>{t.importIt} <code>base.css</code> {t.andThis}</p>
          <File locale={lang} name={t.files.styles} code={state.tailwind ? tailwindEntry(t) : `@import '@solune/highlight/base.css';\n@import './${t.files.theme}';`} lang="css" numbers={false} />
          {state.tailwind && <>
            <p>{t.utilities} {!alone && <>{t.variant} <code>dark:</code>{t.variantEnd}</>}</p>
            <File locale={lang} name={t.files.card} code={tailwindUse(t)} lang="tsx" numbers={false} />
          </>}
          {uses && <File locale={lang} name={t.files.switch} code={uses} lang="typescript" numbers={false} />}
        </div>
      </section>
    </>
  );
}
