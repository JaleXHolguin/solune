// Idiomas del sitio. El español va en la raíz y el inglés en /en/, como en i18n.routing de astro.config.ts.
// Aquí están las rutas y los textos que comparten todas las páginas; los de cada página viven en ella.

export const LANGS = { es: "Español", en: "English" } as const;
export type Lang = keyof typeof LANGS;
export const DEFAULT_LANG: Lang = "es";

/** El idioma de Astro.currentLocale, o el de por defecto. */
export const langOf = (locale: string | undefined): Lang => (locale && locale in LANGS ? (locale as Lang) : DEFAULT_LANG);

/** Cada página tiene su propia ruta en cada idioma. */
export const PAGES = {
  home: { es: "", en: "" },
  guide: { es: "guia/", en: "guide/" },
  themes: { es: "temas/", en: "themes/" },
  benchmarks: { es: "benchmarks/", en: "benchmarks/" },
  playground: { es: "playground/", en: "playground/" },
} as const;
export type PageId = keyof typeof PAGES;

/** La ruta de una página: `/guia/` en español, `/en/guide/` en inglés. */
export const href = (lang: Lang, page: PageId, hash = "") => `${lang === DEFAULT_LANG ? "/" : `/${lang}/`}${PAGES[page][lang]}${hash}`;

/** Un número con la coma o el punto decimal de cada idioma. */
export const decimal = (lang: Lang, n: number, digits: number) => {
  const text = n.toFixed(digits);
  return lang === "es" ? text.replace(".", ",") : text;
};

export const ui = {
  es: {
    skip: "Saltar al contenido",
    nav: "Principal",
    guide: "Guía",
    themes: "Temas",
    benchmarks: "Benchmarks",
    playground: "Playground",
    language: "Idioma",
    footerLicense: "MIT. Los temas conservan la licencia de sus autores.",
    footerName: "Solune junta sol y luna: los dos modos de cada tema.",
    copy: "Copiar",
    copied: "Copiado",
    copyFailed: "No se pudo copiar",
  },
  en: {
    skip: "Skip to content",
    nav: "Main",
    guide: "Guide",
    themes: "Themes",
    benchmarks: "Benchmarks",
    playground: "Playground",
    language: "Language",
    footerLicense: "MIT. Themes keep their authors' licenses.",
    footerName: "Solune joins sol and luna, sun and moon: the two modes of every theme.",
    copy: "Copy",
    copied: "Copied",
    copyFailed: "Couldn't copy",
  },
} as const satisfies Record<Lang, Record<string, string>>;
