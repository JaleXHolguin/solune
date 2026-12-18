// Plugin de rehype para el Markdown de la web: resalta los bloques con Solune (hl.hast) y adapta los títulos y las tablas a la guía.
import type { HastElement, HastText } from "../../../packages/highlight/src/core/index.ts";
import { hl } from "./hl.ts";

type Node = HastElement | HastText | { type: string; children?: Node[] };
const LANGS: Record<string, string> = { ts: "typescript", typescript: "typescript", bash: "bash", sh: "bash", css: "css", json: "json", tsx: "tsx" };
const el = (tagName: string, properties: HastElement["properties"], children: HastElement["children"]): HastElement => ({ type: "element", tagName, properties, children });
const text = (node: Node): string => (node.type === "text" ? (node as HastText).value : ((node as HastElement).children ?? []).map(text).join(""));

function codeBlock(pre: HastElement): HastElement {
  const code = pre.children.find((c): c is HastElement => c.type === "element" && c.tagName === "code");
  const classes = code?.properties.className;
  const fence = (Array.isArray(classes) ? classes : []).find((c) => c.startsWith("language-"))?.slice(9) ?? "";
  const source = (code ? text(code) : "").replace(/\n$/, "");
  const lang = LANGS[fence];
  // Sin lenguaje conocido el bloque sale sin colores, igual que en el motor
  const out = lang ? hl.hast(source, { lang }).children[0] : el("pre", { className: ["sol"] }, [el("code", {}, [{ type: "text", value: source }])]);
  out.properties.tabIndex = 0;
  return el("div", { className: ["file"] }, [out]);
}

function transform(children: Node[]): Node[] {
  const out: Node[] = [];
  for (const node of children) {
    if (node.type !== "element") {
      if ("children" in node && node.children) node.children = transform(node.children);
      out.push(node);
      continue;
    }
    const e = node as HastElement;
    // El título del documento ya está en la página
    if (e.tagName === "h1") continue;
    if (e.tagName === "pre") { out.push(codeBlock(e)); continue; }
    e.children = transform(e.children as Node[]) as HastElement["children"];
    // Dentro de la guía, cada nivel baja uno
    if (e.tagName === "h3") { out.push(el("p", {}, [el("strong", {}, e.children)])); continue; }
    if (e.tagName === "h2") e.tagName = "h3";
    out.push(e.tagName === "table" ? el("div", { className: ["table"] }, [e]) : e);
  }
  return out;
}

export default function rehypeSolune() {
  return (tree: { children: Node[] }) => {
    tree.children = transform(tree.children);
  };
}
