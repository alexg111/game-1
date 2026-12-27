// Where a push takes you on a screen full of buttons. No DOM: it goes by where they are.

const ASIDE = 3; // a px to the side counts as this many ahead
const SLACK = 4; // px that two neighbours may overlap

/** A box as seen by somebody looking `way`: from `near` to `far` ahead, from `a` to `b` across. */
function facing({ left, top, right, bottom }, way) {
  if (way === 'right') return { near: left, far: right, a: top, b: bottom };
  if (way === 'left') return { near: -right, far: -left, a: top, b: bottom };
  if (way === 'down') return { near: top, far: bottom, a: left, b: right };
  return { near: -bottom, far: -top, a: left, b: right };
}

/**
 * Which of `boxes` is the next one that way; -1 when there is none.
 * @param {{left:number, top:number, right:number, bottom:number}} from
 * @param {'up'|'down'|'left'|'right'} way
 */
export function steer(from, boxes, way) {
  const me = facing(from, way);
  let best = -1;
  let least = Infinity;
  boxes.forEach((box, i) => {
    const it = facing(box, way);
    if (it.near < me.far - SLACK) return;
    const aside = Math.max(0, it.a - me.b, me.a - it.b);
    const middles = Math.abs(it.a + it.b - me.a - me.b) / 2;
    const cost = it.near - me.far + aside * ASIDE + middles * 0.1;
    if (cost < least) { least = cost; best = i; }
  });
  return best;
}
