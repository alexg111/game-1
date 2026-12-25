// The drawing state every render module shares: the 2D context, the pixel scale, the current origin, the
// renderer's clock, and the sprite and text caches. One Gfx belongs to one canvas.
//
// Two ways to draw:
//  - blits: `g.blit(sprite, x, y)` places a pre-baked sprite on whole device pixels (crisp and fast);
//  - vectors: call `g.world()` and then use `g.ctx` in world units.
// Coordinates are world pixels relative to the current origin; `g.origin()` moves it (camera, parallax, HUD).

import { bake, castShadow } from './sprites.js';
import { INK } from './palette.js';
import { kitFor } from './art/style.js';

const TEXT_CACHE_MAX = 500;

/** A text style for `g.label`: canvas font string, fill colour, optional outline colour and width. */
export function textStyle(font, fill = INK, stroke = null, sw = 0) {
  const m = /(\d+(?:\.\d+)?)px/.exec(font);
  return Object.freeze({ font, fill, stroke, sw, px: m ? Number(m[1]) : 16, key: `${font}|${fill}|${stroke}|${sw}|` });
}

export function createGfx(ctx) {
  const caches = new Map(); // scale -> Map(key -> sprite)
  const textCaches = new Map(); // scale -> Map(style and string -> sprite); emptied when web fonts arrive
  let texts = new Map();
  textCaches.set(1, texts);
  const g = {
    ctx,
    /** device pixels per world pixel */
    S: 1,
    /** device position of the origin, whole pixels */
    ox: 0,
    oy: 0,
    /** renderer clock in seconds; advances with draw() and drives every ambient animation */
    t: 0,
    cache: new Map(),
    /** the light everything is painted under: see art/style.js. Change it with g.light() */
    kit: kitFor(),
    mode: -1, // 0: identity (blits), 1: world transform, -1: unknown
  };
  caches.set(1, g.cache);

  /** Switch pixel scale. Sprites are baked per scale; `purge` drops the sprites of every other scale. */
  g.scale = (S, purge = false) => {
    if (S !== g.S) {
      g.S = S;
      let c = caches.get(S);
      if (!c) { c = new Map(); caches.set(S, c); }
      g.cache = c;
      let tc = textCaches.get(S);
      if (!tc) { tc = new Map(); textCaches.set(S, tc); }
      texts = tc;
      g.mode = -1;
    }
    if (purge) {
      for (const key of [...caches.keys()]) if (key !== g.S) caches.delete(key);
      for (const key of [...textCaches.keys()]) if (key !== g.S) textCaches.delete(key);
    }
  };

  /** Pick the hour (a LIGHT value). Every sprite is baked under a light, so a new one starts the cache again. */
  g.light = (name) => {
    const kit = kitFor(name);
    if (kit === g.kit) return;
    g.kit = kit;
    caches.clear();
    g.cache = new Map();
    caches.set(g.S, g.cache);
  };

  g.origin = (ox, oy) => {
    g.ox = Math.round(ox);
    g.oy = Math.round(oy);
    if (g.mode === 1) g.mode = -1;
  };

  /** Identity transform, for blits. */
  g.dev = () => {
    if (g.mode !== 0) { ctx.setTransform(1, 0, 0, 1, 0, 0); g.mode = 0; }
  };
  /** World transform, for vector drawing in world units. */
  g.world = () => {
    if (g.mode !== 1) { ctx.setTransform(g.S, 0, 0, g.S, g.ox, g.oy); g.mode = 1; }
  };
  /** Call after changing the context's transform by hand. */
  g.dirty = () => { g.mode = -1; };

  /** Cached sprite: baked on first use by `draw(ctx)` inside the local box (x0, y0)-(x1, y1). */
  g.sprite = (key, x0, y0, x1, y1, draw) => {
    let s = g.cache.get(key);
    if (!s) {
      s = bake(g.S, x0, y0, x1, y1, draw);
      g.cache.set(key, s);
    }
    return s;
  };

  /**
   * The shadow a baked figure throws on what it stands on, baked on first use and kept with the sprite. Draw it at the
   * figure's feet, before the figure. `foot`: radius of the dark right under it, in world units. `ledge`: it stands on
   * a ledge, where there is little ground in front of it for a shadow to fall on.
   */
  g.shadow = (s, x, y, foot, ledge = false, k = 1) => {
    const slot = ledge ? 'shadeLedge' : 'shade';
    const sh = s[slot] || (s[slot] = castShadow(s, s.dens || g.S, g.kit.K, foot, ledge ? 0.05 : undefined));
    g.blitK(sh, x, y, sh.up * k);
  };

  g.blit = (s, x, y) => {
    if (g.mode !== 0) g.dev();
    ctx.drawImage(s.img, Math.round(x * g.S) + g.ox - s.ox, Math.round(y * g.S) + g.oy - s.oy);
  };
  /** Blit scaled by k about the anchor. */
  g.blitK = (s, x, y, k) => {
    if (g.mode !== 0) g.dev();
    ctx.drawImage(s.img, x * g.S + g.ox - s.ox * k, y * g.S + g.oy - s.oy * k, s.w * k, s.h * k);
  };
  /** Blit scaled by (kx, ky) about the anchor: squash and stretch. */
  g.blitXY = (s, x, y, kx, ky) => {
    if (g.mode !== 0) g.dev();
    ctx.drawImage(s.img, Math.round(x * g.S) + g.ox - s.ox * kx, Math.round(y * g.S) + g.oy - s.oy * ky, s.w * kx, s.h * ky);
  };
  /** Blit rotated by `a` radians (and scaled by k) about the anchor. */
  g.blitRot = (s, x, y, a, k = 1) => {
    const c = Math.cos(a) * k;
    const sn = Math.sin(a) * k;
    ctx.setTransform(c, sn, -sn, c, x * g.S + g.ox, y * g.S + g.oy);
    ctx.drawImage(s.img, -s.ox, -s.oy);
    g.mode = -1;
  };
  /** Blit rotated and scaled about the sprite's own centre: numbers and banners that pop. */
  g.blitRotC = (s, x, y, a, k = 1) => {
    const c = Math.cos(a) * k;
    const sn = Math.sin(a) * k;
    ctx.setTransform(c, sn, -sn, c, x * g.S + g.ox, y * g.S + g.oy);
    ctx.drawImage(s.img, -s.w / 2, -s.h / 2);
    g.mode = -1;
  };
  /** Blit mirrored left to right about the anchor (and scaled by k): a large sprite facing the other way, without a second copy. */
  g.blitFlip = (s, x, y, k = 1) => {
    ctx.setTransform(-k, 0, 0, k, Math.round(x * g.S) + g.ox, Math.round(y * g.S) + g.oy);
    ctx.drawImage(s.img, -s.ox, -s.oy);
    g.mode = -1;
  };
  /**
   * Blit only the top part of a sprite, cut at the anchor line: `p` in 0..1 of the sprite has risen. `k` scales it;
   * `flip` mirrors it left to right.
   */
  g.blitRise = (s, x, y, p, k = 1, flip = false) => {
    const vis = Math.round(s.oy * p);
    if (vis <= 0) return;
    if (flip) {
      ctx.setTransform(-k, 0, 0, k, Math.round(x * g.S) + g.ox, Math.round(y * g.S) + g.oy);
      ctx.drawImage(s.img, 0, 0, s.w, vis, -s.ox, -vis, s.w, vis);
      g.mode = -1;
      return;
    }
    if (g.mode !== 0) g.dev();
    ctx.drawImage(s.img, 0, 0, s.w, vis, Math.round(x * g.S) + g.ox - s.ox * k, Math.round(y * g.S) + g.oy - vis * k, s.w * k, vis * k);
  };

  /** Cached sprite of one line of text. The anchor is the left end of the baseline; `tw` is the advance in world units. */
  g.label = (style, str) => {
    const key = style.key + str;
    let s = texts.get(key);
    if (s) return s;
    ctx.font = style.font;
    const m = ctx.measureText(str);
    const tw = m.width;
    const asc = Math.max(m.actualBoundingBoxAscent || 0, style.px * 0.8);
    const desc = Math.max(m.actualBoundingBoxDescent || 0, style.px * 0.26);
    const pad = style.sw / 2 + 2;
    s = bake(g.S, -pad, -asc - pad, tw + pad, desc + pad, (c) => {
      c.font = style.font;
      c.textBaseline = 'alphabetic';
      c.lineJoin = 'round';
      if (style.stroke && style.sw > 0) {
        c.strokeStyle = style.stroke;
        c.lineWidth = style.sw;
        c.strokeText(str, 0, 0);
      }
      c.fillStyle = style.fill;
      c.fillText(str, 0, 0);
    });
    s.tw = tw;
    if (texts.size >= TEXT_CACHE_MAX) {
      let n = TEXT_CACHE_MAX / 4;
      for (const k of texts.keys()) { texts.delete(k); if (--n <= 0) break; }
    }
    texts.set(key, s);
    return s;
  };
  /**
   * Cached sprite of one line of text turned by `angle`, anchored at its centre: damage numbers. Baking the turn in
   * keeps every later draw a plain blit, which software rasterisers handle far better than a rotated one.
   */
  g.stamp = (style, str, angle = 0) => {
    const key = `${style.key}${angle}~${str}`;
    let s = texts.get(key);
    if (s) return s;
    ctx.font = style.font;
    const hw = ctx.measureText(str).width / 2 + style.sw / 2 + 2;
    const hh = style.px * 0.62 + style.sw / 2 + 2;
    const ca = Math.abs(Math.cos(angle));
    const sa = Math.abs(Math.sin(angle));
    const bw = hw * ca + hh * sa;
    const bh = hw * sa + hh * ca;
    s = bake(g.S, -bw, -bh, bw, bh, (c) => {
      c.rotate(angle);
      c.font = style.font;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.lineJoin = 'round';
      if (style.stroke && style.sw > 0) { c.strokeStyle = style.stroke; c.lineWidth = style.sw; c.strokeText(str, 0, 0); }
      c.fillStyle = style.fill;
      c.fillText(str, 0, 0);
    });
    if (texts.size >= TEXT_CACHE_MAX) {
      let n = TEXT_CACHE_MAX / 4;
      for (const k of texts.keys()) { texts.delete(k); if (--n <= 0) break; }
    }
    texts.set(key, s);
    return s;
  };
  /**
   * Draw one line of text straight onto the canvas, uncached: for counters that change many times a second,
   * where baking a sprite per value would cost more than it saves. align: 0 left, 0.5 centre, 1 right.
   */
  g.textLive = (style, str, x, y, align = 0) => {
    g.world();
    ctx.font = style.font;
    ctx.textAlign = align === 1 ? 'right' : align === 0.5 ? 'center' : 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.lineJoin = 'round';
    if (style.stroke && style.sw > 0) { ctx.strokeStyle = style.stroke; ctx.lineWidth = style.sw; ctx.strokeText(str, x, y); }
    ctx.fillStyle = style.fill;
    ctx.fillText(str, x, y);
  };
  /** Width of a line of text in world units, without caching it. */
  g.measure = (style, str) => { ctx.font = style.font; return ctx.measureText(str).width; };
  /** Draw one line of text. align: 0 left, 0.5 centre, 1 right; y is the baseline. Returns the advance. */
  g.text = (style, str, x, y, align = 0) => {
    const s = g.label(style, str);
    g.blit(s, x - s.tw * align, y);
    return s.tw;
  };
  g.textWidth = (style, str) => g.label(style, str).tw;
  /** Forget rendered text, and sprites whose key starts with "@" (they contain text): for when web fonts arrive. */
  g.flushText = () => {
    for (const tc of textCaches.values()) tc.clear();
    for (const cache of caches.values()) for (const key of [...cache.keys()]) if (typeof key === 'string' && key[0] === '@') cache.delete(key);
  };

  return g;
}
