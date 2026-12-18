import { defineLanguage } from "../define/index.ts";
import { quoted } from "./shared.ts";

export default defineLanguage({
  name: "dockerfile",
  aliases: ["docker"],
  ignoreCase: true,
  states: {
    root: [
      [/^\s*#.*/, "comment"],
      [/^(\s*)(FROM)\b(.*?)(\s)(AS)(?=\s)/, ["", "storage", "", "", "storage"]],
      [/^(\s*)(ONBUILD\s+)?(FROM|ARG|ENV|RUN|COPY|ADD|CMD|ENTRYPOINT|LABEL|EXPOSE|WORKDIR|USER|VOLUME|STOPSIGNAL|HEALTHCHECK|SHELL|MAINTAINER)(?=\s)/, ["", "storage", "storage"]],
      [/"/, "string-punctuation", "@dstring"],
      [/'/, "string-punctuation", "@sstring"],
      [/\\./, "constant"],
      [/[^"'\\\s]+|\s+/, ""],
    ],
    // Un string puede seguir en la línea siguiente
    dstring: quoted('"', { multiline: true, escapes: /\\./ }),
    sstring: quoted("'", { multiline: true, escapes: /\\./ }),
  },
});
