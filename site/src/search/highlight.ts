export interface TextPart {
  text: string;
  matched: boolean;
}

const WORD = /[\p{L}\p{N}]+/gu;
const EXCERPT_LENGTH = 160;
const SHORT_LENGTH = 200;

/** Splits text into parts, so that a view can mark the matched words. */
export function highlight(
  text: string,
  words: ReadonlySet<string>,
): TextPart[] {
  const parts: TextPart[] = [];
  let end = 0;
  for (const { 0: word, index } of text.matchAll(WORD)) {
    if (!words.has(word.toLowerCase())) continue;
    if (index > end)
      parts.push({ text: text.slice(end, index), matched: false });
    parts.push({ text: word, matched: true });
    end = index + word.length;
  }
  if (end < text.length) parts.push({ text: text.slice(end), matched: false });
  return parts;
}

/** Cuts a long text at a word boundary. */
export function shorten(text: string): string {
  if (text.length <= SHORT_LENGTH * 1.25) return text;
  return `${text.slice(0, text.lastIndexOf(" ", SHORT_LENGTH))} …`;
}

export function hasMatch(text: string, words: ReadonlySet<string>): boolean {
  return highlight(text, words).some(({ matched }) => matched);
}

/** Returns the text around the first match, or undefined without a match. */
export function excerpt(
  text: string,
  words: ReadonlySet<string>,
): string | undefined {
  const first = [...text.matchAll(WORD)].find(({ 0: word }) =>
    words.has(word.toLowerCase()),
  );
  if (!first) return undefined;

  const from = Math.max(0, first.index - EXCERPT_LENGTH / 3);
  const start = from === 0 ? 0 : text.indexOf(" ", from) + 1;
  const to = start + EXCERPT_LENGTH;
  const cut = text.lastIndexOf(" ", to);
  const end = to >= text.length ? text.length : cut > first.index ? cut : to;
  return `${start > 0 ? "… " : ""}${text.slice(start, end)}${end < text.length ? " …" : ""}`;
}
