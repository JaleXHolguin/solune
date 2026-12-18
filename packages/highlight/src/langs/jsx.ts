import { defineLanguage } from "../define/index.ts";
import javascript from "./javascript.ts";

// javascript ya entiende JSX: este nombre existe para quien lo busque o use ```jsx
export default defineLanguage({ name: "jsx", extends: javascript, states: {} });
