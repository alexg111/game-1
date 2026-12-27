// Something that comes down on a spot it has marked first: the horde side says where and how long from now, every hero side shows it
// (a 'telegraph' in the view), and when the time is up it lands as an explosion like any other. Whatever a fallen enemy had marked is
// called off.

/**
 * Mark a spot for `after` seconds. `what` is how it is shown ('weight', 'pendulum'). With `damage` it lands; without, it is only a warning
 * of something that is on its way by itself.
 */
export function mark(H, e, { x, y, r, after, what, damage = 0 }) {
  H.marks.push({ id: H.nextId++, ownerId: e.id, x, y, r, after, what }, H.t);
  if (damage > 0) H.due.push({ at: H.t + after, e, x, y, r, damage });
}

/** Whatever is due, lands. */
export function stepMarks(H) {
  if (H.due.length === 0) return;
  H.due = H.due.filter((d) => {
    if (d.e.dead) return false;
    if (H.t < d.at - 1e-9) return true;
    H.explosions.push({ x: d.x, y: d.y, r: d.r, damage: d.damage, kind: d.e.type, element: null }, H.t);
    return false;
  });
}
