// Los ejemplos de la sección "Un componente para tu framework". Los logos están en public/logos.
import type { Lang } from "./i18n.ts";

const imports = `import { createHighlighter } from '@solune/highlight';
import tsx from '@solune/highlight/langs/tsx';`;
const styles = `import '@solune/highlight/base.css';
import '@solune/highlight/themes/github-dark.css';`;
const create = "const hl = createHighlighter({ langs: [tsx] });";
const reactBody = `export function CodeBlock({ code, lang }: { code: string; lang: string }) {
  return (
    <pre className="sol">
      <code>
        {hl.tokens(code, { lang }).map((line, i) => (
          <Fragment key={i}>
            {line.map(({ text, token }, j) => (
              <span key={j} className={token && \`sol-\${token}\`}>{text}</span>
            ))}
            {'\\n'}
          </Fragment>
        ))}
      </code>
    </pre>
  );
}`;

export interface Guide { id: string; name: string | Record<Lang, string>; logo: string; logoDark?: string; file: string; lang: string; text: Record<Lang, string>; code: string }
export const guides: Guide[] = [
  {
    id: "react", name: "React", logo: "/logos/react.svg", file: "CodeBlock.tsx", lang: "tsx",
    text: { es: "React crea cada <span> y escapa el texto. Es el mismo componente que pinta el código de esta web.", en: "React creates each <span> and escapes the text. It's the same component that paints the code on this site." },
    code: `import { Fragment } from 'react';
${imports}
${styles}

${create}

${reactBody}`,
  },
  {
    id: "next", name: "Next.js", logo: "/logos/next.svg", file: "components/code-block.tsx", lang: "tsx",
    text: { es: "Es un Server Component: el resaltador se queda en el servidor y el navegador no descarga su JavaScript. Importa los dos CSS en app/layout.tsx.", en: "It's a Server Component: the highlighter stays on the server and the browser never downloads its JavaScript. Import both CSS files in app/layout.tsx." },
    code: `import { Fragment } from 'react';
${imports}

${create}

${reactBody}`,
  },
  {
    id: "vue", name: "Vue", logo: "/logos/vue.svg", file: "CodeBlock.vue", lang: "vue",
    text: { es: "Dos v-for y una clase. La plantilla va en una sola línea porque <pre> conserva los espacios.", en: "Two v-for and a class. The template stays on one line because <pre> keeps whitespace." },
    code: `<script setup lang="ts">
import { computed } from 'vue';
${imports}
${styles}

const props = defineProps<{ code: string; lang: string }>();
${create}
const lines = computed(() => hl.tokens(props.code, { lang: props.lang }));
</script>

<template>
  <pre class="sol"><code><template v-for="(line, i) in lines" :key="i"><span v-for="({ text, token }, j) in line" :key="j" :class="token && \`sol-\${token}\`">{{ text }}</span>{{ '\\n' }}</template></code></pre>
</template>`,
  },
  {
    id: "svelte", name: "Svelte", logo: "/logos/svelte.svg", file: "CodeBlock.svelte", lang: "svelte",
    text: { es: "El resaltador se crea una vez, en el módulo. Los tokens se recalculan solo cuando cambia el código.", en: "The highlighter is created once, in the module. Tokens are recomputed only when the code changes." },
    code: `<script module lang="ts">
${imports.replace(/^/gm, "  ")}
${styles.replace(/^/gm, "  ")}

  ${create}
</script>

<script lang="ts">
  let { code, lang }: { code: string; lang: string } = $props();
  const lines = $derived(hl.tokens(code, { lang }));
</script>

<pre class="sol"><code>{#each lines as line}{#each line as { text, token }}<span class={token && \`sol-\${token}\`}>{text}</span>{/each}{'\\n'}{/each}</code></pre>`,
  },
  {
    id: "astro", name: "Astro", logo: "/logos/astro.svg", logoDark: "/logos/astro-dark.svg", file: "CodeBlock.astro", lang: "astro",
    text: { es: "Resalta al construir el sitio. A la página solo llegan HTML y CSS.", en: "It highlights at build time. Only HTML and CSS reach the page." },
    code: `---
${imports}
${styles}

interface Props { code: string; lang: string }
const { code, lang } = Astro.props;
${create}
---

<pre class="sol"><code>{hl.tokens(code, { lang }).map((line) => <>{line.map(({ text, token }) => <span class={token && \`sol-\${token}\`}>{text}</span>)}{'\\n'}</>)}</code></pre>`,
  },
  {
    id: "vite", name: { es: "Vite, sin framework", en: "Vite, no framework" }, logo: "/logos/vite.svg", file: "main.ts", lang: "typescript",
    text: { es: "Con el DOM directamente. textContent nunca interpreta HTML, así que el código ajeno no puede inyectar nada.", en: "Straight DOM. textContent never parses HTML, so untrusted code can't inject anything." },
    code: `${imports}
${styles}

${create}

export function codeBlock(code: string, lang: string) {
  const pre = document.createElement('pre');
  pre.className = 'sol';
  const out = pre.appendChild(document.createElement('code'));
  for (const line of hl.tokens(code, { lang })) {
    for (const { text, token } of line) {
      const span = out.appendChild(document.createElement('span'));
      if (token) span.className = \`sol-\${token}\`;
      span.textContent = text;
    }
    out.append('\\n');
  }
  return pre;
}

document.querySelector('#app')!.append(codeBlock('const x = 1;', 'tsx'));`,
  },
];
