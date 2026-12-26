export interface Mentionable {
  id: string;
  name: string;
}
const isLetter = (text: string | undefined) => text !== undefined && /[\p{L}\p{N}_]/u.test(text);

/** What is typed after the last `@` before the cursor, or null. An `@` inside a word is an email address. */
export const typedMention = (text: string, cursor: number): { from: number; query: string } | null => {
  const from = text.lastIndexOf('@', cursor - 1);
  if (from < 0 || isLetter(text[from - 1])) return null;
  const query = text.slice(from + 1, cursor);
  /* A name has a few words. After that it is an ordinary sentence. */
  return /\n/.test(query) || query.startsWith(' ') || query.split(' ').length > 3 ? null : { from, query };
};

export interface MentionPiece {
  text: string;
  person?: Mentionable | undefined;
}
/** The text in pieces, with those that name a person marked. The longest name wins: "@Mona Ali" is not "@Mona". */
export const mentionPieces = (text: string, people: readonly Mentionable[]): MentionPiece[] => {
  const names = people.toSorted((a, b) => b.name.length - a.name.length);
  const out: MentionPiece[] = [];
  let plain = '';
  for (let at = 0; at < text.length;) {
    const person = text[at] === '@' && !isLetter(text[at - 1]) ? names.find(({ name }) => text.startsWith(name, at + 1) && !isLetter(text[at + 1 + name.length])) : undefined;
    if (!person) {
      plain += text[at];
      at += 1;
      continue;
    }
    if (plain) out.push({ text: plain });
    plain = '';
    out.push({ text: `@${person.name}`, person });
    at += person.name.length + 1;
  }
  if (plain) out.push({ text: plain });
  return out;
};
export const mentioned = (text: string, people: readonly Mentionable[]): string[] => [...new Set(mentionPieces(text, people).flatMap(piece => piece.person?.id ?? []))];
