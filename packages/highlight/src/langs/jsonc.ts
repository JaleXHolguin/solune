import { defineLanguage } from "../define/index.ts";
import json from "./json.ts";

export default defineLanguage({ name: "jsonc", aliases: ["json5"], extends: json, states: {} });
