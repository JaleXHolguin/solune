# Create a language

A Solune language is one file of short rules. This guide goes from zero to a language measured against Shiki. The examples use Lua.

## 1. Generate the files

Run the commands in this guide inside `packages/highlight`.

```
pnpm new-lang lua
```

Use the name Shiki gives it, because the comparison looks for that name. Options:

- `--ext=.lua,.rockspec`: its file extensions, if they don't match the name.
- `--extends=javascript`: start from another language and write only the differences.

The command creates three files and registers the language in `compare/`:

| File | What it's for |
|---|---|
| `src/langs/lua.ts` | The rules |
| `tests/annotated/lua/basico.txt` | The test: code with the expected tokens |
| `samples/lua.txt` | The sample the playground opens and `pnpm compare` measures |

The generated rules already work for a C-like language. Replace them with your language's.

## 2. Put real code in the sample

Replace `samples/lua.txt` with 50 to 100 lines of real code. Include what confuses a highlighter most: every kind of comment and string, odd numbers, interpolation and calls without parentheses.

## 3. Write the rules in the playground

```
pnpm playground
```

Pick the language and turn on **Compare with Shiki**. A wavy underline marks what doesn't match. Hover the result to see which rule painted it, or click to jump to it.

There are two ways to work:

- Edit `src/langs/lua.ts` in your editor: the page reloads when you save.
- Edit the rules on the page itself. **They aren't saved to the file**: when you're done, use **Copy** and paste them into it.

### How rules are read

The engine starts in the `root` state. At each position it tries the current state's rules **in order** and uses the first one that matches, even if another would match more text. If none matches, it moves one character forward as plain text.

```ts
root: [
  [/--.*/, "comment"],                          // one token
  [/(function)(\s+)(\w+)/, ["storage", "", "function"]], // one per group
  [/"/, "string-punctuation", "@dstring"],      // also enters another state
  [/\w+/, { cases: { "@keywords": "keyword", "@default": "variable" } }], // based on a word list
  { include: "@values" },                       // inserts another state's rules
],
dstring: [
  [/\\./, "escape"],
  [/"/, "string-punctuation", "@pop"],          // goes back to the previous state
  [/[^"\\]+/, "string"],
  [/$/, "", "@pop"],                            // unclosed: ends with the line
],
```

- The engine reads **line by line**: a regex never sees the line break. Anything that spans lines needs a state.
- `""` is plain text.
- With one token per group, the groups must cover all the text, with no gaps or nested groups. To group without capturing, use `(?:...)`.
- To swap one state for another: `["@pop", "@other"]`.

### Closers that depend on the opener

Lua opens a string with `[==[` and closes it with `]==]`, with the same number of `=`. The state stores the captured text, and a rule **written as a string** uses it with `$1`:

```ts
[/\[(=*)\[/, "string-punctuation", "@long.$1"],
// ...
long: [["\\]$1\\]", "string-punctuation", "@pop"], [/[^\]]+|\]/, "string"]],
```

### Ready-made pieces

`src/langs/shared.ts` has `quoted` (the contents of a string), `slashComments` and `comment` (`//` and `/* */`) and `NUMBER`. If your language has a different syntax, write its rules; don't force the pieces.

`quoted("'")` is the contents of a state: you need another rule that enters it. It takes options:

- `multiline: true`, if the string spans several lines.
- `escapes`, if escapes are longer than one letter: `/\\(?:x[\da-fA-F]{2}|.)/`.
- `extra`, with the interpolation rules, which go first.

### Choosing tokens

The names are in `src/themes/tokens.ts`. If you write one that doesn't exist, the error says so. The most used:

| Token | For |
|---|---|
| `comment`, `string`, `string-punctuation`, `escape`, `number` | The basics. The quote is separate from the contents |
| `keyword` | Control flow: `if`, `return`, `for` |
| `storage` | Declarations: `const`, `function`, `class` |
| `constant`, `language-variable` | `true` and `null`; `this` and `self` |
| `function`, `builtin-function` | Your own functions and the language's |
| `type`, `builtin` | Your own types and the language's |
| `variable`, `parameter`, `property`, `object` | Names |
| `operator`, `punctuation`, `accessor` | Symbols. `accessor` is the dot in `a.b` |

Shiki doesn't always follow this logic. When a token doesn't give the expected color, `pnpm compare lua --losses=20` suggests the closest one across all the main themes.

If none fits, see "Add a token" in section 5.

## 4. Write the tests

Each line of code has its annotations below it:

```
local x = 10
// <- storage
//        ^^ number
```

- `^^` points at the previous line of code, in the same column.
- `// <-` points at the first column. The second column can't be annotated.
- `texto` is plain text.
- Annotations always start with `//`, whatever the language uses for comments.

Edit `basico.txt` with the common cases and add `invalido.txt` with half-written code: an unclosed string, an unclosed block. Whatever comes after it must still look right.

```
pnpm test
pnpm test:fuzz
```

Fuzzing runs random text through every rule. If one takes too long, see section 6.

## 5. Measure against Shiki

```
pnpm compare lua --losses=20
```

The goal is **95 %** in the five main themes. Each `--losses` line says what share is lost, which token came out, from which rule, and which would come closer. The output is in Spanish: `temas` means themes and `mejor` means best.

```
1.20 % 5 temas  variable (lua.root.9)  ←  ... support.function.lua  [mejor: builtin-function]
```

When the gap is in one or two themes, the line names them instead of counting them. Start with the first lines. The command also writes a report with Solune and Shiki side by side.

If `mejor` is the token you already use, no token gets every theme right. You can accept the gap, pick the token that saves the lowest theme, or add one.

You picked the sample, so the result is optimistic. For a serious measurement, add two public repos to `ONLY` in `compare/corpus.ts` and download them:

```ts
"owner/repo": ["lua"],
```

```
pnpm corpus owner/repo
pnpm compare lua --losses=20
```

When you're done, measure with files you haven't looked at. If the score drops a lot, some rules only fit what you saw. The `SOLUNE_HOLDOUT=1` environment variable picks other files:

```powershell
$env:SOLUNE_HOLDOUT=1; pnpm compare lua; $env:SOLUNE_HOLDOUT=$null
```

```bash
SOLUNE_HOLDOUT=1 pnpm compare lua
```

### Add a token

It changes the public API and every theme, so it's the last resort: only if the language can't reach the goal without it. Add it in `src/themes/tokens.ts`:

```ts
"library-method": { inherits: "function", scopes: "source.lua support.function.any-method.lua", only: [".lua"] },
```

- `inherits`: the token it takes its color from when a theme doesn't define it.
- `scopes`: what `--losses` shows to the right of `←`. Its color in each theme comes from there.
- `only`: keeps it from being suggested for other languages.

Then run `pnpm themes:build`.

### When to stop

You don't need to copy Shiki everywhere. If getting closer takes an unreadable rule, keep the simple one.

## 6. Rules that avoid trouble

- **Leaks:** every single-line string closes with `[/$/, "", "@pop"]`.
- **Interpolation:** `${...}` enters a state that counts its own braces. Never enter `@root` from inside a string.
- **Slow regexes:** don't repeat a group that already repeats inside, like `(a+)+`.
- **Bounded lookahead and lookbehind:** `(?=\s{0,20}\()`, not `(?=\s*\()`. Without a bound, a huge line costs quadratic time.
- **Whole words:** regexes don't look back on their own. If a rule can start in the middle of a name, add `(?<!\w)`.
- **No `\p{L}` or other Unicode classes:** each one makes the browser compile huge tables, and the first call takes 4 times longer. For accented letters or other alphabets, use `[\w\xC0-\u{10FFFF}]`.
- **No flags:** only `u` is allowed. For a case-insensitive language, use `ignoreCase: true`.

## 7. Final checklist

- [ ] `pnpm typecheck`, `pnpm test` and `pnpm test:fuzz` pass
- [ ] `pnpm compare <language>` shows ✓
- [ ] `pnpm size`: the language weighs under 6 KB; 2 KB is normal
- [ ] You checked the result by eye in the playground, with a light and a dark theme
- [ ] The usual aliases are in `aliases` (`py`, `rs`...)
