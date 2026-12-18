import { defineLanguage } from "../define/index.ts";

export default defineLanguage({
  name: "diff",
  aliases: ["patch"],
  states: {
    root: [
      [/^--- .*/, "diff-from"],
      [/^\+\+\+ .*/, "diff-to"],
      [/^diff .*/, "diff-header"],
      [/^#.*/, "comment"],
      [/^(@@)(.*?)(@@)(.*)/, ["punctuation", "", "punctuation", ""]],
      [/^[+>].*/, "inserted"],
      [/^[-<].*/, "deleted"],
      [/^!.*/, "language-variable"],
      [/.+/, ""],
    ],
  },
});
