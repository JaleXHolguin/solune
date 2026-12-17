import type { Token } from "./engine.ts";

export interface LineOptions { lineNumbers?: boolean; highlightLines?: number[] }
export interface HastText { type: "text"; value: string }
export interface HastElement {
  type: "element";
  tagName: string;
  properties: Record<string, string | number | string[]>;
  children: (HastElement | HastText)[];
}
export interface HastRoot { type: "root"; children: HastElement[] }

const ENTITIES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" };
const escape = (s: string) => (/[&<>"]/.test(s) ? s.replace(/[&<>"]/g, (c) => ENTITIES[c]) : s);

/** Clases y número de cada línea, o null si no hace falta envolverla. */
function lineInfo(i: number, { lineNumbers, highlightLines }: LineOptions) {
  const highlighted = highlightLines?.includes(i + 1);
  if (!lineNumbers && !highlighted) return null;
  return { classes: highlighted ? ["sol-line", "sol-line-on"] : ["sol-line"], number: lineNumbers ? i + 1 : 0 };
}

export function renderHtml(lines: Token[][], options: LineOptions): string {
  let html = '<pre class="sol"><code>';
  lines.forEach((line, i) => {
    if (i) html += "\n";
    const info = lineInfo(i, options);
    if (info) html += `<span class="${info.classes.join(" ")}"${info.number ? ` data-line="${info.number}"` : ""}>`;
    for (const { text, token, rule } of line) {
      const attrs = (token && ` class="sol-${token}"`) + (rule ? ` data-rule="${escape(rule)}"` : "");
      html += attrs ? `<span${attrs}>${escape(text)}</span>` : escape(text);
    }
    if (info) html += "</span>";
  });
  return html + "</code></pre>";
}

const element = (tagName: string, properties: HastElement["properties"], children: HastElement["children"]): HastElement =>
  ({ type: "element", tagName, properties, children });

export function renderHast(lines: Token[][], options: LineOptions): HastRoot {
  const children: HastElement["children"] = [];
  lines.forEach((line, i) => {
    if (i) children.push({ type: "text", value: "\n" });
    const nodes = line.map(({ text, token, rule }): HastElement | HastText => {
      const value: HastText = { type: "text", value: text };
      if (!token && !rule) return value;
      return element("span", { ...(token && { className: [`sol-${token}`] }), ...(rule && { dataRule: rule }) }, [value]);
    });
    const info = lineInfo(i, options);
    if (info) children.push(element("span", { className: info.classes, ...(info.number && { dataLine: info.number }) }, nodes));
    else children.push(...nodes);
  });
  return { type: "root", children: [element("pre", { className: ["sol"] }, [element("code", {}, children)])] };
}
