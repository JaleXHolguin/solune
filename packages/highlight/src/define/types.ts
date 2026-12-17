import type { TokenId } from "../themes/tokens.ts";

/** "" es texto normal. */
export type TokenName = TokenId | "";

/** Un token fijo, o uno elegido según la lista de palabras que contiene el texto. */
export type TokenPick = TokenName | { cases: Record<`@${string}`, TokenName> };

/** Un token para toda la coincidencia, o uno por grupo de captura. */
export type TokenSpec = TokenPick | TokenPick[];

/** "@estado", "@estado.$1", "@pop" o "@popall". */
export type Move = `@${string}`;

export interface Embed {
  /** Nombre o alias del lenguaje; admite `$1`, `$2`... */
  embed: string;
  /** Cierre del tramo. Como string admite `$1`, `$2`... */
  until: RegExp | string;
  /** Token del texto de cierre. Por defecto, el de la regla de apertura. */
  untilToken?: TokenSpec;
}

/** Un movimiento, varios en orden, o un lenguaje embebido. */
export type Next = Move | Move[] | Embed;

export type Rule = [RegExp | string, TokenSpec] | [RegExp | string, TokenSpec, Next] | { include: Move };

export interface LanguageInput {
  name: string;
  aliases?: string[];
  ignoreCase?: boolean;
  /** Hereda los estados y las listas de otro lenguaje. */
  extends?: Language;
  /** Lenguajes que este embebe siempre; se registran con él. */
  embeds?: Language[];
  states: Record<string, Rule[]>;
  /** Listas de palabras, usables como "@nombre" en `cases`. */
  words?: Record<string, string[]>;
}

export interface Language {
  name: string;
  aliases: string[];
  ignoreCase: boolean;
  embeds: Language[];
  states: Record<string, Rule[]>;
  words: Record<string, string[]>;
}
