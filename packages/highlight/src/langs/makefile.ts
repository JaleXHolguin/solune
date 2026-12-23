import { defineLanguage } from "../define/index.ts";

export default defineLanguage({
  name: "makefile",
  aliases: ["make", "mk"],
  words: {
    keywords: ["include", "-include", "sinclude", "define", "endef", "ifeq", "ifneq", "ifdef", "ifndef", "else", "endif",
      "export", "unexport", "override", "private", "vpath", "undefine"],
    functions: ["subst", "patsubst", "strip", "findstring", "filter", "filter-out", "sort", "word", "words", "wordlist",
      "firstword", "lastword", "dir", "notdir", "suffix", "basename", "addsuffix", "addprefix", "join", "wildcard",
      "realpath", "abspath", "error", "warning", "info", "shell", "origin", "flavor", "foreach", "if", "or", "and",
      "call", "eval", "file", "value", "let", "intcmp"],
  },
  states: {
    root: [
      [/#.*/, "plain-comment"],
      [/^\t/, "makefile-text", "@recipe"],
      [/^(\s*)(define)(\s+)(\S+)/, ["", "flow-keyword", "", "makefile-name"], "@define"],
      [/^\s*(?:else\s+)?(?:ifeq|ifneq|ifdef|ifndef)\b/, "flow-keyword", "@condition"],
      [/^(\s*)(export|unexport|override|private)(\s+)([\w.\-/$(){}]+?)(\s*)([:+?!]?=|::=)/, ["", "flow-keyword", "", "makefile-name", "", "accessor"], "@value"],
      [/^\s*(?:-?include|sinclude|vpath|else|endif|export|unexport|override|private|undefine)\b/, "flow-keyword"],
      // NOMBRE := valor
      [/^(\s*)([\w.\-/$(){}]+?)(\s*)([:+?!]?=|::=)/, ["", "makefile-name", "", "accessor"], "@value"],
      // objetivo: requisitos; .PHONY y los demás objetivos especiales
      [/^(\.[A-Z_]+)(\s*)(::?)(?!=)/, ["builtin-function", "", "accessor"], "@prerequisites"],
      // build/%.o: el % de los patrones va como placeholder
      [/^([^:#=\s%]*)(%)([^:#=%]*?)(\s*)(::?)(?!=)/, ["function", "number", "function", "", "accessor"], "@prerequisites"],
      [/^([^:#=\s][^:#=]*?)(\s*)(::?)(?!=)/, ["function", "", "accessor"], "@prerequisites"],
      { include: "@text" },
    ],
    text: [
      [/\\$/, "escape"],
      [/\$[@<^+?*%|$]/, "language-variable"],
      [/\$[({]/, "makefile-punctuation", "@reference"],
      [/\$\w/, "plain-variable"],
      [/%/, "makefile-text"],
      [/[^$\\#%\n]+|[$\\]/, "makefile-text"],
    ],
    value: [
      [/#.*/, "plain-comment"],
      [/\\$/, "escape"],
      [/$/, "", "@pop"],
      { include: "@text" },
    ],
    prerequisites: [
      [/;/, "makefile-text", ["@pop", "@recipe"]],
      [/#.*/, "plain-comment"],
      [/\\$/, "escape"],
      [/$/, "", "@pop"],
      [/\$[({]/, "makefile-punctuation", "@reference"],
      [/%/, "number"],
      [/[^\s$\\#;%]+/, "makefile-prerequisite"],
    ],
    // Línea de receta, con tabulador; sigue en la siguiente si termina en \
    recipe: [
      [/\\$/, "escape", "@recipeNext"],
      [/$/, "", "@pop"],
      [/^@|(?<=^\t\s{0,20})[@\-+]{1,3}/, "flow-keyword"],
      [/#.*/, "makefile-text"],
      { include: "@text" },
    ],
    recipeNext: [[/^/, "", "@pop"]],
    condition: [
      [/#.*/, "plain-comment"],
      [/$/, "", "@pop"],
      [/,/, "punctuation"],
      { include: "@text" },
    ],
    // Shiki no colorea las \ de continuación dentro de define
    define: [
      [/^\s*endef\b/, "flow-keyword", "@pop"],
      [/\\$/, "makefile-text"],
      { include: "@text" },
    ],

    // $(VARIABLE), $(funcion args,...), ${VAR}
    reference: [
      [/[)}]/, "makefile-punctuation", "@pop"],
      // Sin ) de cierre, la referencia termina con la línea (salvo continuación con \)
      [/(?<!\\)$/, "", "@pop"],
      [/(?:MAKEFILES|VPATH|SHELL|MAKESHELL|MAKE|MAKELEVEL|MAKEFLAGS|MAKECMDGOALS|CURDIR|SUFFIXES|\.LIBPATTERNS)(?=\s*[)}])/, "language-variable"],
      [/([\w-]+)(?=\s)/, { cases: { "@functions": "library-function", "@default": "string" } }, "@arguments"],
      [/[^)}$]+/, "embedded-variable"],
      [/\$[({]/, "makefile-punctuation", "@reference"],
      [/\$[@<^+?*%|$]/, "language-variable"],
    ],
    arguments: [
      [/(?=[)}])|(?<!\\)$/, "", "@pop"],
      [/\\$/, "escape"],
      [/\$[({]/, "makefile-punctuation", "@reference"],
      [/\$[@<^+?*%|$]/, "language-variable"],
      [/[%*]/, "number"],
      [/[^)}$\\%*]+|[$\\]/, "string"],
    ],
  },
});
