// Una sola medida en un proceso nuevo: node bench/node.ts <paquete.js> <tarea.json>
import { readFileSync } from "node:fs";
import vm from "node:vm";
import type { Run, Task } from "./shared.ts";

const [bundle, task] = process.argv.slice(2);
vm.runInThisContext(readFileSync(bundle, "utf8"), { filename: bundle });
const run = (globalThis as unknown as { benchRun: Run }).benchRun;
console.log(JSON.stringify(run(JSON.parse(readFileSync(task, "utf8")) as Task)));
