import { describe, expect, test, vi } from "vitest";
import { SOLUNE_LANGS } from "../../compare/langs.ts";
import { createHighlighter } from "../../src/core/index.ts";
import { countGroups, shiftBackrefs } from "../../src/core/regex.ts";
import { defineLanguage, type Rule } from "../../src/define/index.ts";

const lang = (states: Record<string, Rule[]>, extra = {}) => defineLanguage({ name: "t", states, ...extra });
const run = (code: string, states: Record<string, Rule[]>, extra = {}) =>
  createHighlighter({ langs: [lang(states, extra)] }).tokens(code, { lang: "t" }).map((l) => l.map((t) => `${t.text}:${t.token}`));

describe("regex", () => {
  test("cuenta solo los grupos de captura", () => {
    expect(countGroups(String.raw`(a)(?:b)(?<n>c)(?<=d)(?<!e)(?=f)\([(](g)`)).toBe(3);
  });
  test("renumera las referencias", () => {
    expect(shiftBackrefs(String.raw`(a)\1\\1[\1]`, 3)).toBe(String.raw`(a)\4\\1[\1]`);
    expect(run("xx 'a'", { root: [[/(x)\1/, "keyword"], [/(')(.)(\1)/, ["string", "number", "string"]]] }))
      .toEqual([["xx:keyword", " :", "':string", "a:number", "':string"]]);
  });
});

describe("motor", () => {
  test("$ se evalúa al final de línea y en líneas vacías", () => {
    expect(run('"a\nb\n"\nb', { root: [[/"/, "string", "@s"], [/b/, "keyword"]], s: [[/[^"]+/, "string"], [/$/, "", "@pop"]] }))
      .toEqual([['"a:string'], ["b:keyword"], ['":string'], ["b:keyword"]]);
  });
  test("estados con parámetro: el cierre es literal", () => {
    expect(run("<<a.b x axb a.b y", { root: [[/<<(\S+)/, "keyword", "@h.$1"]], h: [["$1", "keyword", "@pop"], [/\S+|\s/, "string"]] }))
      .toEqual([["<<a.b:keyword", " x axb :string", "a.b:keyword", " y:"]]);
  });
  test("varios movimientos y @popall", () => {
    const states: Record<string, Rule[]> = {
      root: [[/\(/, "keyword", "@a"], [/x/, "number"]],
      a: [[/\[/, "keyword", ["@pop", "@b"]], [/x/, "string"]],
      b: [[/!/, "keyword", "@popall"], [/x/, "comment"]],
    };
    expect(run("(x[x!x", states)).toEqual([["(:keyword", "x:string", "[:keyword", "x:comment", "!:keyword", "x:number"]]);
  });
  test("@pop en la raíz no hace nada y la pila tiene límite", () => {
    const states: Record<string, Rule[]> = { root: [[/\)/, "keyword", "@pop"], [/\(/, "keyword", "@in"], [/x/, "number"]], in: [[/\)/, "keyword", "@pop"], [/\(/, "keyword", "@in"], [/x/, "string"]] };
    const n = 5000;
    const out = run(`)x${"(".repeat(n)}x${")".repeat(n)}x`, states)[0];
    expect(out[1]).toBe("x:number");
    expect(out[3]).toBe("x:string");
    expect(out.at(-1)).toBe("x:number");
  });
  test("reglas que giran sin consumir no bloquean", () => {
    expect(run("ab", { root: [[/(?=.)/, "", "@b"]], b: [[/(?=.)/, "", "@pop"]] })).toEqual([["ab:"]]);
  });
  test("until cierra aunque haya un string abierto dentro", () => {
    const inner = defineLanguage({ name: "in", states: { root: [[/"/, "string", "@s"]], s: [[/[^"]+/, "string"]] } });
    const outer = lang({ root: [[/<s>/, "tag", { embed: "in", until: /<\/s>/ }], [/x/, "number"]] }, { embeds: [inner] });
    expect(createHighlighter({ langs: [outer] }).tokens('<s>"a\nb</s>x', { lang: "t" }).map((l) => l.map((t) => `${t.text}:${t.token}`)))
      .toEqual([["<s>:tag", '"a:string'], ["b:string", "</s>:tag", "x:number"]]);
  });
  test("ignoreCase", () => {
    expect(run("SELECT x", { root: [[/[a-z]+/, { cases: { "@k": "keyword", "@default": "" } }]] }, { ignoreCase: true, words: { k: ["select"] } }))
      .toEqual([["SELECT:keyword", " x:"]]);
  });
  test("no parte caracteres fuera del plano básico", () => {
    expect(run("😀x", { root: [[/x/, "number"]] })).toEqual([["😀:", "x:number"]]);
  });
});

describe("validación", () => {
  const bad = (rule: Rule, message: RegExp) => expect(() => lang({ root: [rule] })).toThrow(message);
  test("mensajes claros", () => {
    bad([/a/, "nope" as "keyword"], /token desconocido "nope"/);
    bad([/a/, "keyword", "@x"], /estado "@x" no existe/);
    bad([/a/i, "keyword"], /flag no admitido/);
    bad([/a*/, "keyword"], /puede no consumir/);
    bad([/(a)(b)/, ["keyword"]], /1 tokens para 2 grupos/);
    bad([/a/, { cases: { "@x": "keyword" } }], /lista "@x" no existe/);
  });
});

describe("render", () => {
  const hl = createHighlighter({ langs: SOLUNE_LANGS });
  test("html escapa y no lleva estilos en línea", () => {
    expect(hl.html('a < "b&"', { lang: "js" })).toBe(
      '<pre class="sol"><code><span class="sol-variable">a</span> <span class="sol-operator">&lt;</span> <span class="sol-string-punctuation">&quot;</span><span class="sol-string">b&amp;</span><span class="sol-string-punctuation">&quot;</span></code></pre>');
  });
  test("líneas numeradas y destacadas", () => {
    expect(hl.html("\n", { lang: "js", lineNumbers: true, highlightLines: [2] })).toBe(
      '<pre class="sol"><code><span class="sol-line" data-line="1"></span>\n<span class="sol-line sol-line-on" data-line="2"></span></code></pre>');
  });
  test("hast equivale a html", () => {
    type Node = { type: string; value?: string; tagName?: string; properties?: Record<string, unknown>; children?: Node[] };
    const text = (n: Node): string => n.value ?? (n.children ?? []).map(text).join("");
    const root = hl.hast("const a = 1;\nb", { lang: "ts" });
    expect(text(root as Node)).toBe("const a = 1;\nb");
    expect(root.children[0].properties).toEqual({ className: ["sol"] });
  });
  test("lenguaje desconocido, CRLF y líneas enormes", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(hl.tokens("a\r\nb\rc", { lang: "??" })).toEqual([[{ text: "a", token: "" }], [{ text: "b", token: "" }], [{ text: "c", token: "" }]]);
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
    const lines = hl.tokens(`/*\n${"x".repeat(50)}\n*/ 1`, { lang: "js", maxLineLength: 20 });
    expect(lines[1][0].token).toBe("");
    expect(lines[2].at(-1)).toEqual({ text: "1", token: "number" });
  });
});

test("ningún lenguaje usa clases Unicode: hacen 4 veces más lenta la primera llamada", () => {
  const slow = SOLUNE_LANGS.flatMap((l) => Object.entries(l.states).flatMap(([state, rules]) =>
    rules.filter((r) => !("include" in r) && String(r[0]).includes("\\p{")).map(() => `${l.name}.${state}`)));
  expect(slow).toEqual([]);
});
