// The character sheet: the numbers that matter, what gear and talents add on top, and the four attributes
// with what they are doing.

import { h } from '../dom.js';
import { attributeLines, sheetSections } from '../model.js';

/**
 * @param {import('../../shared/contracts.js').Character} character
 * @param {import('../../shared/contracts.js').HeroStats} stats
 * @param {Map<string, string>|null} before  what the sheet showed last time, to flash what has changed
 * @returns {{nodes:Node[], shown:Map<string, string>}}
 */
export function characterSheet(character, stats, before = null) {
  const shown = new Map();
  const nodes = sheetSections(stats).map((section) => h('section', { class: 'bb-sheet-sec' },
    h('div', { class: 'bb-sheet-head' },
      h('h4', { class: 'bb-sheet-title', text: section.title }),
      section.note ? h('p', { class: 'bb-sheet-note', text: section.note }) : null),
    section.rows.length > 0 ? h('dl', { class: 'bb-stats' }, section.rows.map((line) => {
      const key = line.key;
      shown.set(key, line.value);
      const changed = before && before.has(key) && before.get(key) !== line.value;
      const long = line.label === 'Special' || String(line.value).length > 18;
      return h('div', { class: `bb-stat${long ? ' bb-is-long' : ''}${changed ? ' bb-is-changed' : ''}`, 'data-stat': key },
        line.label === 'Special' && long ? null : h('dt', { text: line.label }),
        h('dd', { text: line.value }));
    })) : null));

  nodes.push(h('section', { class: 'bb-sheet-sec' },
    h('div', { class: 'bb-sheet-head' },
      h('h4', { class: 'bb-sheet-title', text: 'Attributes' }),
      h('p', { class: 'bb-sheet-note', text: 'They grow by themselves with every level.' })),
    h('div', { class: 'bb-attrs' }, attributeLines(character).map((attribute) => h('div', { class: 'bb-attr', 'data-attribute': attribute.id },
      h('div', { class: 'bb-attr-top' },
        h('span', { class: 'bb-attr-name', text: attribute.name }),
        h('span', { class: 'bb-attr-points', text: attribute.points })),
      h('div', { class: 'bb-attr-growth', text: `+${attribute.perLevel} a level` }),
      attribute.effects.map((effect) => h('div', { class: 'bb-attr-fx', text: effect })))))));
  return { nodes, shown };
}
