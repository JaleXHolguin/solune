import { defineLanguage } from "../define/index.ts";
import { jsxStates } from "./jsx-states.ts";
import typescript from "./typescript.ts";

export default defineLanguage({
  name: "tsx",
  extends: typescript,
  states: jsxStates,
});
