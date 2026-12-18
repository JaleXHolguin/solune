// Isla "Cambia un color con una línea de CSS". El código de muestra llega ya pintado en el slot por defecto.
import { type ReactNode, useState } from "react";
import { createHighlighter } from "../../../packages/highlight/src/core/index.ts";
import css from "../../../packages/highlight/src/langs/css.ts";
import { File } from "./code.tsx";
import type { Lang } from "./i18n.ts";
import { useTheme } from "./theme.ts";

const hl = createHighlighter({ langs: [css] });
const KEYS = ["keyword", "string", "function"] as const;
const TEXT = {
  es: { names: { keyword: "Palabras clave", string: "Cadenas", function: "Funciones" }, reset: "Volver al tema", file: "tu-tema.css", sample: "saludar.js" },
  en: { names: { keyword: "Keywords", string: "Strings", function: "Functions" }, reset: "Back to the theme", file: "your-theme.css", sample: "greet.js" },
};

export function Colors({ children, lang }: { children?: ReactNode; lang: Lang }) {
  const t = TEXT[lang];
  const theme = useTheme();
  const [own, setOwn] = useState<Record<string, string>>({});
  const value = (key: (typeof KEYS)[number]) => own[key] ?? theme.colors[key].slice(0, 7);
  return (
    <div className="colors">
      <div className="pickers">
        {KEYS.map((key) => (
          <label key={key}><input type="color" value={value(key)} onChange={(e) => setOwn({ ...own, [key]: e.target.value })} /><span>{t.names[key]}</span><output>{value(key)}</output></label>
        ))}
        <button type="button" className="text-button" disabled={!Object.keys(own).length} onClick={() => setOwn({})}>{t.reset}</button>
      </div>
      <div className="split">
        <File hl={hl} name={t.file} lang="css" locale={lang} numbers={false} code={`.sol {\n${KEYS.map((k) => `  --sol-${k}: ${value(k)};`).join("\n")}\n}`} />
        <div className="file" style={Object.fromEntries(Object.entries(own).map(([k, v]) => [`--sol-${k}`, v]))}>
          <div className="file-head">{t.sample}</div>
          {children}
        </div>
      </div>
    </div>
  );
}
