// How numbers read on the camp screens. Plain, as the plan asks: no jokes in numbers.

/** A whole number as a player reads it: 12,345. Anything that is not a number reads as 0. */
export function whole(value) {
  const n = Math.round(Number(value));
  return Number.isFinite(n) ? n.toLocaleString('en-US') : '0';
}

/** A purse: every digit up to ten million, then short (12.3M), so a pasted-in fortune cannot push the header off the screen. */
export function purse(value) {
  const n = Math.round(Number(value)) || 0;
  if (Math.abs(n) < 1e7) return whole(n);
  return new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(n);
}

/** Seconds as minutes and seconds: 5:07. */
export function clock(seconds) {
  const s = Math.max(0, Math.floor(Number(seconds) || 0));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** "1 item", "3 items". */
export function count(n, one, many = `${one}s`) {
  return `${whole(n)} ${n === 1 ? one : many}`;
}

/** "Fletcher" from "fletcher"; "Air dash" from "airDash". For ids that have no display name of their own. */
export function titleCase(id) {
  const words = String(id || '').replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/[-_.]+/g, ' ').trim().toLowerCase();
  return words ? words[0].toUpperCase() + words.slice(1) : '';
}

/** "one", "two", "three" for the small numbers the narrator says out loud; digits for the rest. */
export function spoken(n) {
  return ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'][n] || String(n);
}

/** A list in a sentence: "a", "a and b", "a, b and c". */
export function sentenceList(parts) {
  if (parts.length <= 1) return parts.join('');
  return `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`;
}
