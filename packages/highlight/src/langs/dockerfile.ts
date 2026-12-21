import { defineLanguage } from "../define/index.ts";
import { quoted } from "./shared.ts";

export default defineLanguage({
  name: "dockerfile",
  aliases: ["docker"],
  ignoreCase: true,
  states: {
    root: [
      [/^\s*#.*/, "plain-comment"],
      [/^(\s*)(FROM)\b(.*?)(\s)(AS)(?=\s)/, ["", "native-type", "", "", "native-type"]],
      [/^(\s*)(ONBUILD\s+)?(FROM|ARG|ENV|RUN|COPY|ADD|CMD|ENTRYPOINT|LABEL|EXPOSE|WORKDIR|USER|VOLUME|STOPSIGNAL|HEALTHCHECK|SHELL|MAINTAINER)(?=\s)/, ["", "native-type", "native-type"]],
      [/"/, "quoted-string", "@dstring"],
      [/'/, "quoted-string", "@sstring"],
      [/\\./, "constant"],
      [/[^"'\\\s]+|\s+/, ""],
    ],
    // Un string puede seguir en la línea siguiente
    dstring: quoted('"', { token: "quoted-string", multiline: true, escapes: /\\./ }),
    sstring: quoted("'", { token: "quoted-string", multiline: true, escapes: /\\./ }),
  },
});
