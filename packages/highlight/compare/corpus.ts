import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { basename, extname, join, relative } from "node:path";

export const ROOT = join(import.meta.dirname, "..");
/** Fuera del repo: son cientos de MB y no deben acabar en git ni en carpetas sincronizadas. */
export const REPOS_DIR = join(process.env.SOLUNE_CACHE ?? join(homedir(), ".cache/solune"), "corpus");

/** Extensiones de cada lenguaje, o el nombre del archivo si no tiene. */
export const EXTENSIONS: Record<string, string[]> = {
  javascript: [".js", ".mjs", ".cjs"],
  typescript: [".ts", ".mts"],
  jsx: [".jsx"],
  tsx: [".tsx"],
  markdown: [".md"],
  json: [".json"],
  css: [".css"],
  html: [".html"],
  bash: [".sh", ".bash"],
  jsonc: [".jsonc", ".json"],
  scss: [".scss"],
  yaml: [".yml", ".yaml"],
  toml: [".toml"],
  xml: [".xml", ".xsd", ".svg"],
  dockerfile: ["Dockerfile", ".dockerfile"],
  ini: [".ini", ".cfg"],
  powershell: [".ps1", ".psm1"],
  python: [".py"],
  go: [".go"],
  rust: [".rs"],
  java: [".java"],
  kotlin: [".kt", ".kts"],
  csharp: [".cs"],
  php: [".php"],
  ruby: [".rb"],
  sql: [".sql"],
  c: [".c", ".h"],
  cpp: [".cpp", ".cc", ".hpp"],
  vue: [".vue"],
  svelte: [".svelte"],
  diff: [".diff", ".patch"],
  graphql: [".graphql", ".graphqls"],
  lua: [".lua"],
  astro: [".astro"],
  mdx: [".mdx"],
  swift: [".swift"],
  dart: [".dart"],
  zig: [".zig"],
  elixir: [".ex", ".exs"],
  haskell: [".hs"],
  hcl: [".tf", ".hcl", ".tfvars"],
  makefile: ["Makefile", "GNUmakefile", ".mk"],
  // reverse-proxy-confs guarda las configuraciones como nombre.conf.sample
  nginx: [".conf", ".sample"],
  prisma: [".prisma"],
  proto: [".proto"],
  scala: [".scala", ".sc"],
  r: [".R", ".r"],
  solidity: [".sol"],
};
export const LANGS = Object.keys(EXTENSIONS);

/** Repos que solo aportan a estos lenguajes, para no mover el corpus de los demás. */
export const ONLY: Record<string, string[]> = {
  "bradtraversy/proshop-v2": ["jsx"],
  "mdn/todo-react": ["jsx"],
  "nvm-sh/nvm": ["bash"],
  "Bash-it/bash-it": ["bash"],
  "pyenv/pyenv": ["bash"],
  "psf/requests": ["python", "toml"],
  "pallets/flask": ["python", "toml"],
  "gin-gonic/gin": ["go", "yaml"],
  "spf13/cobra": ["go", "yaml"],
  "BurntSushi/ripgrep": ["rust", "toml"],
  "dtolnay/anyhow": ["rust", "toml"],
  "google/gson": ["java", "xml"],
  "square/javapoet": ["java", "xml"],
  "square/okio": ["kotlin", "toml"],
  "square/moshi": ["kotlin", "toml"],
  "DapperLib/Dapper": ["csharp"],
  "App-vNext/Polly": ["csharp"],
  "guzzle/guzzle": ["php"],
  "slimphp/Slim": ["php", "xml"],
  "sinatra/sinatra": ["ruby", "yaml"],
  "jekyll/jekyll": ["ruby", "yaml"],
  "sqlc-dev/sqlc": ["sql"],
  "theory/pgtap": ["sql"],
  "jqlang/jq": ["c"],
  "libuv/libuv": ["c"],
  "google/leveldb": ["cpp"],
  "gabime/spdlog": ["cpp"],
  "pester/Pester": ["powershell"],
  "dahlbyk/posh-git": ["powershell"],
  "jessfraz/dockerfiles": ["dockerfile"],
  "docker-library/redis": ["dockerfile"],
  "platformio/platformio-examples": ["ini"],
  "lra/mackup": ["ini"],
  "kubernetes/examples": ["yaml"],
  "apache/maven": ["xml"],
  "99designs/gqlgen": ["graphql"],
  "apollographql/federation": ["graphql"],
  "electron/electron": ["diff"],
  "termux/termux-packages": ["diff"],
  "twbs/bootstrap": ["scss"],
  "jgthms/bulma": ["scss"],
  "vuejs/pinia": ["vue"],
  "elk-zone/elk": ["vue"],
  "sveltejs/realworld": ["svelte"],
  "huntabyte/bits-ui": ["svelte"],
  "luarocks/luarocks": ["lua"],
  "nvim-lualine/lualine.nvim": ["lua"],
  "onwidget/astrowind": ["astro"],
  "satnaing/astro-paper": ["astro"],
  "withastro/starlight": ["astro", "mdx"],
  "mdx-js/mdx": ["mdx"],
  "Alamofire/Alamofire": ["swift"],
  "onevcat/Kingfisher": ["swift"],
  "apple/swift-argument-parser": ["swift"],
  "felangel/bloc": ["dart"],
  "dart-lang/http": ["dart"],
  "rrousselGit/riverpod": ["dart"],
  "zigtools/zls": ["zig"],
  "karlseguin/http.zig": ["zig"],
  "Hejsil/zig-clap": ["zig"],
  "phoenixframework/phoenix": ["elixir"],
  "elixir-ecto/ecto": ["elixir"],
  "elixir-plug/plug": ["elixir"],
  "haskell/aeson": ["haskell"],
  "koalaman/shellcheck": ["haskell"],
  "jaspervdj/hakyll": ["haskell"],
  "terraform-aws-modules/terraform-aws-vpc": ["hcl"],
  "terraform-aws-modules/terraform-aws-eks": ["hcl"],
  "gruntwork-io/terragrunt": ["hcl"],
  "cloudposse/build-harness": ["makefile"],
  "openwrt/packages": ["makefile"],
  "buildroot/buildroot": ["makefile"],
  "h5bp/server-configs-nginx": ["nginx"],
  "linuxserver/reverse-proxy-confs": ["nginx"],
  "nginx/nginx": ["nginx"],
  "prisma/prisma-examples": ["prisma"],
  "prisma/prisma": ["prisma"],
  "googleapis/googleapis": ["proto"],
  "grpc/grpc-go": ["proto"],
  "protocolbuffers/protobuf": ["proto"],
  "typelevel/cats": ["scala"],
  "zio/zio": ["scala"],
  "playframework/playframework": ["scala"],
  "tidyverse/dplyr": ["r"],
  "tidyverse/ggplot2": ["r"],
  "r-lib/devtools": ["r"],
  "OpenZeppelin/openzeppelin-contracts": ["solidity"],
  "Uniswap/v4-core": ["solidity"],
  "transmissions11/solmate": ["solidity"],
};
const allows = (repoDir: string, lang: string) => ONLY[repoDir.replace("__", "/")]?.includes(lang) ?? true;

const SKIP = /(^|[\\/])(\.git|node_modules|dist|build|vendor)([\\/]|$)|\.min\.|package-lock/;
const MAX_FILE = 40_000;
const MAX_TOTAL = 250_000;

export interface Sample { file: string; code: string }

function* walk(dir: string): Generator<string> {
  for (const e of readdirSync(dir, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
    const path = join(dir, e.name);
    if (SKIP.test(relative(REPOS_DIR, path))) continue;
    if (e.isDirectory()) yield* walk(path);
    else if (e.isFile()) yield path;
  }
}

/**
 * Muestra determinista: alterna entre repos y reparte los archivos elegidos por todo
 * el repo. SOLUNE_HOLDOUT=1 elige archivos que no se usaron al escribir las reglas;
 * con 2 tampoco salen los de la muestra 1, para medir después de corregir con ella.
 */
export function loadCorpus(lang: string): Sample[] {
  const seen = new Set<string>();
  let files = sample(lang);
  for (let i = Number(process.env.SOLUNE_HOLDOUT ?? 0); i > 0; i--) {
    for (const s of files) seen.add(s.file);
    files = sample(lang, seen);
  }
  // Un lenguaje nuevo se puede medir con su muestra mientras no tenga repos
  const own = join(ROOT, "samples", `${lang}.txt`);
  if (!files.length && !seen.size && existsSync(own)) return [{ file: `samples/${lang}.txt`, code: readFileSync(own, "utf8").replace(/\r\n?/g, "\n") }];
  return files;
}

function sample(lang: string, seen?: Set<string>): Sample[] {
  const exts = EXTENSIONS[lang];
  if (!exts) throw new Error(`Lenguaje sin corpus: ${lang}`);
  if (!existsSync(REPOS_DIR)) return [];
  const queues = readdirSync(REPOS_DIR).sort().filter((repo) => allows(repo, lang)).map((repo) => {
    const files = [...walk(join(REPOS_DIR, repo))].filter((f) => {
      const size = (exts.includes(extname(f)) || exts.includes(basename(f))) ? statSync(f).size : 0;
      return size > 200 && size <= MAX_FILE;
    });
    const step = Math.max(1, Math.floor(files.length / 40));
    return files.filter((f, i) => (seen && step > 1 ? i % step === 1 : i % step === 0) && !seen?.has(toName(f)));
  });
  const out: Sample[] = [];
  let total = 0;
  for (let i = 0; total < MAX_TOTAL && queues.some((q) => i < q.length); i++) {
    for (const q of queues) {
      if (i >= q.length || total >= MAX_TOTAL) continue;
      const code = readFileSync(q[i], "utf8").replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
      total += code.length;
      out.push({ file: toName(q[i]), code });
    }
  }
  return out;
}

const toName = (path: string) => relative(REPOS_DIR, path).replaceAll("\\", "/");
