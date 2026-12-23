import type { Language } from "../src/define/types.ts";
import astro from "../src/langs/astro.ts";
import bash from "../src/langs/bash.ts";
import c from "../src/langs/c.ts";
import cpp from "../src/langs/cpp.ts";
import csharp from "../src/langs/csharp.ts";
import css from "../src/langs/css.ts";
import dart from "../src/langs/dart.ts";
import diff from "../src/langs/diff.ts";
import dockerfile from "../src/langs/dockerfile.ts";
import elixir from "../src/langs/elixir.ts";
import go from "../src/langs/go.ts";
import graphql from "../src/langs/graphql.ts";
import haskell from "../src/langs/haskell.ts";
import hcl from "../src/langs/hcl.ts";
import html from "../src/langs/html.ts";
import ini from "../src/langs/ini.ts";
import java from "../src/langs/java.ts";
import javascript from "../src/langs/javascript.ts";
import json from "../src/langs/json.ts";
import jsonc from "../src/langs/jsonc.ts";
import jsx from "../src/langs/jsx.ts";
import kotlin from "../src/langs/kotlin.ts";
import lua from "../src/langs/lua.ts";
import makefile from "../src/langs/makefile.ts";
import markdown from "../src/langs/markdown.ts";
import mdx from "../src/langs/mdx.ts";
import nginx from "../src/langs/nginx.ts";
import php from "../src/langs/php.ts";
import powershell from "../src/langs/powershell.ts";
import prisma from "../src/langs/prisma.ts";
import proto from "../src/langs/proto.ts";
import python from "../src/langs/python.ts";
import r from "../src/langs/r.ts";
import ruby from "../src/langs/ruby.ts";
import rust from "../src/langs/rust.ts";
import scala from "../src/langs/scala.ts";
import scss from "../src/langs/scss.ts";
import solidity from "../src/langs/solidity.ts";
import sql from "../src/langs/sql.ts";
import svelte from "../src/langs/svelte.ts";
import swift from "../src/langs/swift.ts";
import toml from "../src/langs/toml.ts";
import tsx from "../src/langs/tsx.ts";
import typescript from "../src/langs/typescript.ts";
import vue from "../src/langs/vue.ts";
import xml from "../src/langs/xml.ts";
import yaml from "../src/langs/yaml.ts";
import zig from "../src/langs/zig.ts";

/** Lenguajes que Solune ya tiene. Shiki se carga con los mismos, para comparar en igualdad. */
export const SOLUNE_LANGS: Language[] = [
  javascript, typescript, jsx, tsx, markdown, json, css, html, bash,
  jsonc, yaml, toml, xml, dockerfile, ini, diff, graphql, sql,
  python, go, rust, java, kotlin, csharp, ruby, php, c,
  cpp, powershell, scss, vue, svelte,
  lua, astro, mdx,
  swift,
  dart,
  zig,
  elixir,
  haskell,
  hcl,
  makefile,
  nginx,
  prisma,
  proto,
  scala,
  r,
  solidity,
];
