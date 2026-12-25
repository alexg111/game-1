// Save: a code to carry progress to another browser, a box to bring one in, and starting over.

import { exportSave, importSave, newSave } from '../../game/save.js';
import { h } from '../dom.js';
import { count } from '../format.js';
import { button, shake } from '../widgets.js';
import { importRefusal } from '../words.js';

export function saveTab(camp) {
  const { ctx, state } = camp;
  const codeBox = h('textarea', { class: 'bb-code bb-scroll', readOnly: true, rows: 5, spellcheck: false, 'data-field': 'export', 'aria-label': 'Your save code' });
  const copyNote = h('p', { class: 'bb-note', role: 'status' });
  const importBox = h('textarea', { class: 'bb-code bb-scroll', rows: 5, spellcheck: false, 'data-field': 'import', 'aria-label': 'A save code to load', placeholder: 'BB1...' });
  const importNote = h('p', { class: 'bb-reason', role: 'alert' });

  async function copy() {
    const code = codeBox.value;
    let done = false;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(code);
        done = true;
      }
    } catch {
      done = false;
    }
    if (!done) {
      try {
        codeBox.focus();
        codeBox.select();
        done = document.execCommand('copy');
      } catch {
        done = false;
      }
    }
    copyNote.textContent = done ? 'Copied. Keep it somewhere that is not this browser.' : 'The browser would not copy it. Select the code and copy it by hand.';
    if (!done) codeBox.select();
  }

  async function bringIn(node) {
    const result = importSave(importBox.value);
    if (!result.ok) {
      importNote.textContent = importRefusal(result.error);
      shake(importNote);
      shake(node);
      return;
    }
    importNote.textContent = '';
    const loose = result.save.stash.length;
    const yes = await ctx.confirm({
      title: 'Replace the save in this browser?',
      lines: [
        `The code holds ${count(loose, 'item')} and ${count(result.save.gold, 'gold piece')}. Loading it replaces everything here: characters, stash and purse.`,
        'If the save here matters, copy its code first.',
      ],
      yes: 'Replace it',
      no: 'Keep what is here',
      danger: true,
    });
    if (!yes) return;
    state.loadout.pick = null;
    state.merchant.pick = null;
    state.fresh.clear();
    importBox.value = '';
    camp.commit(result.save, { say: 'Save loaded.', focus: '[data-tab="save"]' });
  }

  async function startOver() {
    const yes = await ctx.confirm({
      title: 'Start over from nothing?',
      lines: [
        'Every character goes back to level 1. The stash, the purse and every star are gone.',
        'There is no undo. The only way back is a save code copied before this.',
      ],
      check: 'I understand that this wipes the save.',
      yes: 'Wipe it and start over',
      no: 'Keep my save',
      danger: true,
    });
    if (!yes) return;
    state.loadout.pick = null;
    state.merchant.pick = null;
    state.fresh.clear();
    camp.commit(newSave(), { say: 'A clean slate. Good luck.', focus: '[data-tab="save"]' });
  }

  const el = h('div', { class: 'bb-save bb-scroll' },
    h('section', { class: 'bb-card bb-save-card' },
      h('h2', { class: 'bb-card-title', text: 'Take your save with you' }),
      h('p', { text: 'Progress lives in this browser, on this device, and nowhere else. Clear the browser\'s data and it goes too. This code is the whole save: keep a copy, or paste it into the game on another device.' }),
      codeBox,
      h('div', { class: 'bb-save-row' }, button('Copy the code', { action: 'copy-code', kind: 'main', onClick: copy }), copyNote)),
    h('section', { class: 'bb-card bb-save-card' },
      h('h2', { class: 'bb-card-title', text: 'Bring a save in' }),
      h('p', { text: 'Paste a code from another browser or an earlier day. It replaces the save that is here, so you will be asked first.' }),
      importBox,
      h('div', { class: 'bb-save-row' }, button('Load this code', { action: 'import-code', onClick: (event) => bringIn(event.currentTarget) }), importNote)),
    h('section', { class: 'bb-card bb-save-card bb-save-wide bb-danger' },
      h('h2', { class: 'bb-card-title', text: 'Start over' }),
      h('p', { text: 'A fresh save: four characters at level 1, an empty stash and a small purse. Everything else is thrown away.' }),
      h('div', { class: 'bb-save-row' }, button('Start over', { action: 'start-over', kind: 'danger', onClick: startOver }))));

  importBox.addEventListener('input', () => { importNote.textContent = ''; });

  function update() {
    codeBox.value = exportSave(camp.save());
  }

  update();
  return { el, update, first: () => el.querySelector('[data-action="copy-code"]') };
}
