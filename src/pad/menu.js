// A controller in the camp and on the other screens: it moves the keyboard's focus about and presses what has it. Browser only.
import { steer } from './steer.js';

const TWICE = 400; // ms between two presses that make a double click

/** @param {HTMLElement} root the #ui element */
export function createMenu(root) {
  let last = { el: null, at: 0 };

  const stops = () => [...root.querySelectorAll('button, select, input, textarea')]
    .filter((el) => !el.disabled && !el.closest('[inert]') && el.getClientRects().length > 0);
  const key = (el, name) => el.dispatchEvent(new KeyboardEvent('keydown', { key: name, code: name, bubbles: true, cancelable: true }));
  const changed = (el) => { for (const type of ['input', 'change']) el.dispatchEvent(new Event(type)); };
  const focused = () => (root.contains(document.activeElement) ? document.activeElement : null);

  return {
    /** Something has to have the focus before it can be moved or pressed. */
    wake() { if (!focused()) stops()[0]?.focus(); },
    move(way) {
      const from = focused();
      const all = stops();
      if (!from) { all[0]?.focus(); return; }
      if (from.type === 'range' && (way === 'left' || way === 'right')) {
        if (way === 'right') from.stepUp(); else from.stepDown();
        changed(from);
        return;
      }
      const next = (els) => els[steer(from.getBoundingClientRect(), els.map((el) => el.getBoundingClientRect()), way)];
      const box = (way === 'up' || way === 'down') && from.closest('.bb-scroll'); // what is scrolled out of sight comes before what is under the box
      ((box && next(all.filter((el) => box.contains(el)))) || next(all))?.focus();
    },
    press() {
      const el = focused();
      if (!el) return;
      if (el.tagName === 'SELECT') { // (a page cannot open its list, so each press takes the next one)
        el.selectedIndex = (el.selectedIndex + 1) % el.options.length;
        changed(el);
        return;
      }
      const now = performance.now();
      const twice = el === last.el && now - last.at < TWICE;
      last = { el: twice ? null : el, at: now };
      el.click();
      if (twice) el.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    },
    /** What Escape does: no to a question, back to the fight from the pause screen, and the pause screen from the fight. */
    back() { key(document.activeElement || document.body, 'Escape'); },
    /** The camp's next tab, or the one before. */
    tab(step) {
      const tab = stops().find((el) => el.matches('.bb-tab[aria-selected="true"]'));
      if (tab) key(tab, step > 0 ? 'ArrowRight' : 'ArrowLeft');
    },
    /** Scroll what the focus is in or, failing that, what is beside it. */
    scroll(px) {
      for (let el = focused(); el && el !== root; el = el.parentElement) {
        const boxes = (el.matches('.bb-scroll') ? [el] : [...el.querySelectorAll('.bb-scroll')]).filter((box) => box.scrollHeight > box.clientHeight + 1);
        for (const box of boxes) box.scrollTop += px;
        if (boxes.length > 0) return;
      }
    },
  };
}
