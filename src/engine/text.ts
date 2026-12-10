import type { Profile, Pronouns } from '../content/types';

const PRONOUN_WORDS: Record<Pronouns, Record<string, string>> = {
  she: { they: 'she', them: 'her', their: 'her', theirs: 'hers', themself: 'herself', is: 'is', was: 'was', has: 'has' },
  he: { they: 'he', them: 'him', their: 'his', theirs: 'his', themself: 'himself', is: 'is', was: 'was', has: 'has' },
  they: { they: 'they', them: 'them', their: 'their', theirs: 'theirs', themself: 'themself', is: 'are', was: 'were', has: 'have' },
};
const VARIANT_INDEX: Record<Pronouns, number> = { she: 0, he: 1, they: 2 };

export function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/**
 * A puzzle answer in a .txt file is written **like this**: it is shown highlighted (`<mark class="clue">`).
 * Works on text that is already escaped HTML. A pair never spans lines; a lone "**" stays as it is.
 * scripts/content-lib.mjs uses the same pattern (CLUE) to check the files.
 */
export function markClues(html: string): string {
  return html.replace(/\*\*([^*\n]+?)\*\*/g, '<mark class="clue">$1</mark>');
}

/**
 * Replaces story tokens:
 *   {player.name} {friend.they} {Friend.they} (capitalised) {friend.is} …
 *   {friend: she version | he version | they version}
 * With `html: true`, the names typed by the player are escaped.
 */
export function fill(text: string, profile: Profile, options: { html?: boolean } = {}): string {
  return text.replace(/\{\s*(player|friend)\s*(?:\.\s*(\w+)\s*|:([^}]*))\}/gi, (whole, who: string, key?: string, variants?: string) => {
    const person = profile[who.toLowerCase() as 'player' | 'friend'];
    if (!person) return whole;
    if (variants !== undefined) {
      const parts = variants.split('|');
      return (parts[VARIANT_INDEX[person.pronouns]] ?? parts[0]).trim();
    }
    const k = (key ?? '').toLowerCase();
    // In HTML, a name's asterisks are written as &#42; so a typed "**" never becomes a clue highlight (markClues).
    if (k === 'name') return options.html ? escapeHtml(person.name).replace(/\*/g, '&#42;') : person.name;
    let word = PRONOUN_WORDS[person.pronouns][k];
    if (!word) return whole;
    if (who[0] !== who[0].toLowerCase()) word = word[0].toUpperCase() + word.slice(1);
    return word;
  });
}

/** Interface string with {placeholders} filled from `vars` (story tokens are left for `fill`). */
export function uiText(ui: Record<string, string>, key: string, vars?: Record<string, string | number>): string {
  const raw = ui[key] ?? key;
  return raw.replace(/\{(\w+)\}/g, (m, name: string) => (vars && name in vars ? String(vars[name]) : m));
}

/**
 * How a typed password is compared with a lock's codes: capitals, accents, spaces and
 * punctuation don't count ("paper lanterns!" opens "Paper Lanterns", "14/06" opens "1406").
 * scripts/content-lib.mjs uses the same rule to check the codes.
 */
export function normaliseCode(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
}
