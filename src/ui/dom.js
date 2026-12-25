// Small DOM helpers for the camp screens. Everything the player reads goes in as text, never as markup:
// item names come out of saves, and a save can be pasted in from anywhere.

const SVG_NS = 'http://www.w3.org/2000/svg';

/** Properties set as properties; everything else (aria-*, data-*, role, for ...) is set as an attribute. */
const AS_PROPERTY = new Set(['value', 'checked', 'disabled', 'hidden', 'tabIndex', 'type', 'title', 'id', 'readOnly', 'rows', 'placeholder', 'spellcheck', 'htmlFor', 'selected', 'name', 'width', 'height']);

function appendAll(node, children) {
  for (const child of children) {
    if (child === null || child === undefined || child === false || child === '') continue;
    if (Array.isArray(child)) appendAll(node, child);
    else node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
}

/**
 * Create an element.
 * @param {string} tag
 * @param {Object|null} [props]  `class`, `text`, `on<Event>` handlers, `data` (an object for dataset), properties and attributes
 * @param {...(Node|string|number|null|false|Array)} children
 * @returns {HTMLElement}
 */
export function h(tag, props, ...children) {
  const node = document.createElement(tag);
  if (props) {
    for (const [key, value] of Object.entries(props)) {
      if (value === null || value === undefined || value === false) continue;
      if (key === 'class') node.className = value;
      else if (key === 'text') node.textContent = String(value);
      else if (key === 'data') for (const [name, v] of Object.entries(value)) { if (v !== null && v !== undefined && v !== false) node.dataset[name] = String(v); }
      else if (key.startsWith('on') && typeof value === 'function') node.addEventListener(key.slice(2).toLowerCase(), value);
      else if (AS_PROPERTY.has(key)) node[key] = value;
      else node.setAttribute(key, value === true ? '' : String(value));
    }
  }
  appendAll(node, children);
  return node;
}

/**
 * An inline SVG drawing from markup written in this code base (never from data).
 * @param {string} markup  the inside of the <svg>
 * @param {Object} [options]
 * @param {string} [options.viewBox]
 * @param {string} [options.class]
 * @param {string} [options.label]  spoken name; without one the drawing is decoration and hidden from readers
 * @returns {SVGSVGElement}
 */
export function svg(markup, { viewBox = '0 0 48 48', class: className = '', label = '', preserve = '' } = {}) {
  const node = document.createElementNS(SVG_NS, 'svg');
  node.setAttribute('viewBox', viewBox);
  if (className) node.setAttribute('class', className);
  if (preserve) node.setAttribute('preserveAspectRatio', preserve);
  if (label) {
    node.setAttribute('role', 'img');
    node.setAttribute('aria-label', label);
  } else {
    node.setAttribute('aria-hidden', 'true');
  }
  node.setAttribute('focusable', 'false');
  node.innerHTML = markup;
  return node;
}

/** Remove everything inside a node and put `children` there instead. */
export function fill(node, ...children) {
  node.replaceChildren();
  appendAll(node, children);
  return node;
}

/**
 * Give keyboard focus to the first of `targets` that is there and can take it.
 * @param {...(Element|null|undefined)} targets
 */
export function focusFirst(...targets) {
  for (const target of targets) {
    if (target && target.isConnected && typeof target.focus === 'function' && !target.disabled) {
      target.focus({ preventScroll: false });
      if (document.activeElement === target) return true;
    }
  }
  return false;
}

/** Everything inside `node` that Tab can reach, in order. */
export function tabbable(node) {
  const all = node.querySelectorAll('button, [href], input, select, textarea, [tabindex]');
  return [...all].filter((el) => !el.disabled && el.tabIndex >= 0 && el.getClientRects().length > 0);
}
