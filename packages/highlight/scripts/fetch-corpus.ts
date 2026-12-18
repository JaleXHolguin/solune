// Descarga el corpus de código real: clones superficiales de repos públicos,
// siempre en el mismo commit para que los porcentajes sean comparables.
// pnpm corpus [dueño/repo...]   sin repos, los descarga todos
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { EXTENSIONS, ONLY, REPOS_DIR, ROOT } from "../compare/corpus.ts";

const LOCK = join(ROOT, "compare/corpus.lock.json");
const REPOS = [
  "expressjs/express",
  "axios/axios",
  "pmndrs/zustand",
  "colinhacks/zod",
  "alan2207/bulletproof-react",
  "h5bp/html5-boilerplate",
  "animate-css/animate.css",
  "picocss/pico",
  "mdn/learning-area",
  ...Object.keys(ONLY),
];

const git = (cwd: string, ...args: string[]) =>
  execFileSync("git", ["-c", "core.longpaths=true", "-c", "core.autocrlf=false", ...args], { cwd, encoding: "utf8" }).trim();

const lock: Record<string, string> = existsSync(LOCK) ? JSON.parse(readFileSync(LOCK, "utf8")) : {};
mkdirSync(REPOS_DIR, { recursive: true });

const wanted = process.argv.slice(2);
const missing = wanted.filter((repo) => !REPOS.includes(repo));
if (missing.length) {
  console.error(`Agrega antes a ONLY, en compare/corpus.ts: ${missing.join(", ")}`);
  process.exit(1);
}
for (const repo of wanted.length ? wanted : REPOS) {
  const dir = join(REPOS_DIR, repo.replace("/", "__"));
  if (!existsSync(dir)) {
    mkdirSync(dir);
    git(dir, "init", "-q");
    git(dir, "remote", "add", "origin", `https://github.com/${repo}.git`);
    // Solo los archivos que se van a medir
    if (ONLY[repo]) git(dir, "sparse-checkout", "set", "--no-cone", ...ONLY[repo].flatMap((l) => EXTENSIONS[l]).map((e) => (e.startsWith(".") ? `*${e}` : e)));
  }
  git(dir, "fetch", "-q", "--depth", "1", "--filter=blob:none", "origin", lock[repo] ?? "HEAD");
  git(dir, "checkout", "-q", "FETCH_HEAD");
  lock[repo] = git(dir, "rev-parse", "HEAD");
  console.log(repo, lock[repo].slice(0, 10));
}
writeFileSync(LOCK, JSON.stringify(lock, null, 2) + "\n");
