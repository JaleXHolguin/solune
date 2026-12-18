// Bloques de código dentro de las islas, que cambian en el navegador. Los fijos los pinta components/Code.astro al compilar.
import { Fragment } from "react";
import type { Highlighter } from "../../../packages/highlight/src/core/index.ts";
import { Copy } from "./copy.tsx";
import type { Lang } from "./i18n.ts";

/** El mismo componente que enseña la guía: cada token es un <span> que crea React. */
export function Code({ hl, code, lang, numbers, highlight }: { hl: Highlighter; code: string; lang: string; numbers?: boolean; highlight?: number[] }) {
  return (
    <pre className="sol" tabIndex={0}>
      <code>
        {hl.tokens(code, { lang }).map((line, i) => {
          const spans = line.map(({ text, token }, j) => <span key={j} className={token && `sol-${token}`}>{text}</span>);
          const on = highlight?.includes(i + 1);
          return (
            <Fragment key={i}>
              {i > 0 && "\n"}
              {numbers || on ? <span className={on ? "sol-line sol-line-on" : "sol-line"} data-line={numbers ? i + 1 : undefined}>{spans}</span> : spans}
            </Fragment>
          );
        })}
      </code>
    </pre>
  );
}

/** `locale` es el idioma de la página; `lang`, el del código. */
export function File({ hl, name, code, lang, locale, numbers = true }: { hl: Highlighter; name: string; code: string; lang: string; locale: Lang; numbers?: boolean }) {
  return (
    <figure className="file">
      <figcaption><span>{name}</span><Copy text={code} lang={locale} /></figcaption>
      <Code hl={hl} code={code} lang={lang} numbers={numbers} />
    </figure>
  );
}
