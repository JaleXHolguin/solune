// pnpm test:fuzz: activa la configuración de fuzzing igual en Windows y en Unix.
import { startVitest } from "vitest/node";

process.env.FUZZ = "1";
const vitest = await startVitest("test", [], { watch: false });
await vitest.close();
