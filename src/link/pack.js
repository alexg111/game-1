// A published state as text, small enough to send fifteen times a second. It knows nothing about what is in a state, so a new
// field needs nothing here. Most of a state is lists of records with the same fields: a list like that goes as a table, with a
// column that says the same all the way down written once. Numbers lose the digits nobody would see.

const TABLE = '~'; // marks a table: how many rows, `k` the columns that never change, `v` those that do
const MOST_ROWS = 2000;
const FEW = 10; // a column with no more different values than this can be written as one digit a row

/** To a tenth from 100 up, which is a tenth of a pixel; to a hundredth from 10; and to a thousandth below, for angles, times and shares. */
function short(n) {
  if (Number.isInteger(n)) return n;
  const size = Math.abs(n);
  const digits = size >= 100 ? 10 : size >= 10 ? 100 : 1000;
  return Math.round(n * digits) / digits;
}
const isRecord = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

/** The fields all of `list` have, in the same order, or null if it is not that kind of list. */
function sharedFields(list) {
  if (list.length < 2 || !list.every(isRecord)) return null;
  const fields = Object.keys(list[0]);
  const shape = fields.join();
  return fields.length > 0 && list.every((record) => Object.keys(record).join() === shape) ? fields : null;
}

function toTable(list, fields) {
  const k = {};
  const v = {};
  for (const field of fields) {
    const cells = list.map((record) => tidy(record[field]));
    if (cells.some((cell) => cell !== null && typeof cell === 'object')) { v[field] = cells; continue; }
    const different = [...new Set(cells)];
    if (different.length === 1) [k[field]] = different;
    else if (cells.every((cell, i) => Number.isInteger(cell) && cell === cells[0] + i)) v[field] = { from: cells[0] };
    else if (different.length <= FEW && different.length * 2 <= cells.length) v[field] = { d: different, i: cells.map((cell) => different.indexOf(cell)).join('') };
    else v[field] = cells;
  }
  return { [TABLE]: list.length, k, v };
}

function tidy(value) {
  if (typeof value === 'number') return short(value);
  if (value === undefined) return null;
  if (value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) {
    const fields = sharedFields(value);
    return fields ? toTable(value, fields) : value.map(tidy);
  }
  return Object.fromEntries(Object.entries(value).filter(([, v]) => v !== undefined).map(([key, v]) => [key, tidy(v)]));
}

function fromTable({ [TABLE]: rows, k, v }) {
  if (!Number.isInteger(rows) || rows < 0 || rows > MOST_ROWS) throw new Error('pack: not a table');
  const columns = Object.entries(v).map(([field, cells]) => {
    const list = Array.isArray(cells) ? cells.map(untidy) : 'from' in cells ? Array.from({ length: rows }, (_, i) => cells.from + i) : Array.from(cells.i, (digit) => cells.d[digit]);
    if (list.length !== rows) throw new Error('pack: a short column');
    return [field, list];
  });
  return Array.from({ length: rows }, (_, row) => {
    const record = { ...k };
    for (const [field, list] of columns) record[field] = list[row];
    return record;
  });
}

function untidy(value) {
  if (value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map(untidy);
  if (TABLE in value) return fromTable(value);
  for (const key in value) value[key] = untidy(value[key]);
  return value;
}

/** @param {any} state anything JSON can hold */
export const pack = (state) => JSON.stringify(tidy(state));

/** What pack made of a state. Throws on anything else. @param {string} text */
export const unpack = (text) => untidy(JSON.parse(text));
