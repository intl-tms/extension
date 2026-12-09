import type { SchemaDef } from "@intl-tms/core";

/**
 * The most characters a translation should have, when the website says so.
 *
 * The Schema's `valueField.maxLengthField` names a Read-only Field, and the
 * website supplies its value per key and Locale. It is read from served data
 * rather than trusted to a type: a website on an older or newer Core may send
 * anything, and anything that is not a whole number means no limit.
 */
export function lengthLimit(schema: SchemaDef | undefined, row: Record<string, unknown> | undefined): number | undefined {
  const valueField: unknown = schema?.valueField;
  if (typeof valueField !== "object" || valueField === null) return undefined;
  const name = (valueField as { maxLengthField?: unknown }).maxLengthField;
  if (typeof name !== "string") return undefined;
  const limit = row?.[name];
  if (typeof limit === "number") return Number.isInteger(limit) && limit >= 0 ? limit : undefined;
  if (typeof limit === "string" && /^\d+$/.test(limit)) return Number(limit);
  return undefined;
}

const graphemes = new Intl.Segmenter(undefined, { granularity: "grapheme" });

/** Characters as a reader counts them: an accented letter or an emoji with a skin tone is one. */
export function characterCount(text: string): number {
  return [...graphemes.segment(text)].length;
}
