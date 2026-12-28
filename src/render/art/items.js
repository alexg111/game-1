// Every item base's picture: what paints it, by id. drawItemIcon (render/item-icons.js) puts them on canvases.
// The painters work in whatever space suits the thing; here each is centred and scaled to fill the same box.

import { LEGENDARIES } from '../../data/legendaries.js';
import { kettleHelm } from './props.js';
import * as arms from './items-arms.js';
import * as arsenal from './items-arsenal.js';
import * as costume from './items-costume.js';
import * as hexers from './items-hexer.js';
import * as household from './items-household.js';
import * as legends from './items-legends.js';
import * as melee from './items-melee.js';
import * as oddments from './items-oddments.js';
import * as outdoors from './items-outdoors.js';
import * as wardens from './items-warden.js';
import * as wardrobe from './items-wardrobe.js';
import * as weapons from './items-weapons.js';
import * as worn from './items-worn.js';
import * as trinkets from './items-trinkets.js';

/** Side of the box every picture is painted in, with (0, 0) in the middle. */
export const ITEM_BOX = 64;

// how each one sits: the middle of what it paints, and the scale that fills the box
const PLACED = {
  shortbow: [0.8, 5.2, 1.08], hedgebow: [0, -0.4, 0.88], longbow: [-2.6, -2.3, 0.87], clatterbow: [-3.8, 3.6, 1],
  handaxe: [4.2, 1.8, 1.22], hatchets: [-0.2, 4.4, 1.07], greataxe: [3.7, -0.2, 0.97], orchardfeller: [3.7, 1.8, 1.06],
  hazelwand: [0.9, -2.1, 1], tuningfork: [3.3, -1.9, 0.97], lamplighterpole: [5.9, -2.1, 0.93], weathervane: [0.4, -2.5, 0.82],
  breadknives: [1.2, 0.4, 0.92], toastingfork: [2.4, -2.1, 0.85], unabridged: [0.8, 4, 0.74], overduebook: [2.1, 9.1, 0.8],
  chapelcenser: [3.3, -4, 0.86], kippersmoker: [0.4, -4.6, 0.87],
  javelin: [1.4, -1, 0.94], churchrailing: [-3.1, 3.9, 0.79], wardarts: [-0.1, -5.3, 0.98], taverndarts: [-6.1, 0.9, 0.9],
  harpoon: [0.3, -2.8, 0.85], boathook: [1.3, -1.4, 0.87],
  champconker: [-3.8, -2.0, 0.99], coathanger: [2.2, 9.8, 1.02], homingpigeons: [1.2, 3.8, 0.93], loosegoose: [-1.0, -1.6, 0.8],
  bellclapper: [-0.4, 2.1, 1.05], dinnergong: [6.1, -0.7, 0.93], fireeatersflask: [-5.9, 3.4, 0.82], gravypump: [1.1, 5.6, 0.93],
  burningglass: [2.9, -0.1, 0.96], stainedglass: [-0.1, -6.5, 0.9], glowwormjar: [0.0, -1.5, 1.13], bottleddraught: [-6.1, -10.0, 0.75],
  dustbinlid: [-0.1, -0.3, 0.97], barndoor: [-1.6, 0.3, 1.01], curtainpole: [0.3, -2.0, 0.97], wheelbarrow: [0.1, -3.1, 0.86],
  wheelofcheese: [0, 0, 0.96], rakeinthegrass: [-1, 2, 0.98], stockpot: [2, 1, 0.98], pigsbladder: [0, -1, 1.02],
  firepot: [0.7, -0.9, 0.94], ballistabolt: [-2.2, 2.6, 0.92], thunderhorn: [-2.2, 1.4, 0.97], powderkeg: [0.7, -1.1, 0.97],
  poachershood: [-1.1, 2, 0.93], tincirclet: [-0.2, -4.4, 1.12], kettlehelm: [-3.8, -1, 1.03],
  quiltedcoat: [-0.2, 3.5, 0.99], ringmail: [-0.2, 1.2, 0.99], dentedplate: [-0.2, 0.9, 0.97],
  courierboots: [0.7, 4.6, 1.16], greasedclogs: [0.7, 8.6, 0.98], millstoneboots: [2, 2.7, 1.12],
  grasshoppercape: [-0.4, 4.1, 0.99], bedsheetcloak: [-0.2, 2.4, 0.95], swallowtailcloak: [-0.6, 4.7, 0.95],
  tollgatebow: [-4.4, -2.2, 0.85], peppermill: [-2.8, -0.6, 0.84], tentmallet: [6.6, -1.3, 0.93], anvilonastick: [1.6, 2.7, 0.98],
  jarofjanuary: [0.3, 3.1, 1.1], lightningrod: [5.2, 0.3, 0.91], smithsbellows: [3, 1.3, 0.85], beehive: [0.6, 0, 0.93],
  duellistshat: [0.6, -2.8, 0.95], papercrown: [0.5, 0.8, 1.1], beekeepersveil: [-0.2, 3, 0.95],
  pincushionvest: [-0.3, 1.9, 0.98], undertakerscoat: [-0.2, 2.2, 1], herringbarrel: [0.3, -4.8, 0.86],
  debtorsshoes: [-2.2, 3.4, 0.92], absentslippers: [2.7, -6.3, 0.92], hobnailboots: [0.9, -0.8, 0.94],
  goosedownmantle: [1.6, 3.4, 0.96], sweepscloak: [0.3, -1.3, 0.82], gannetcape: [-0.3, 1.9, 0.79],
  jewellersloupe: [2.5, -1.4, 0.9], bagofnails: [2.3, -3.1, 0.88], froginabox: [1.4, -3.1, 0.84],
  eggtimer: [-1.1, -0.2, 1.05], laststraw: [1.4, 0.2, 0.93], shortruler: [-0.8, -0.9, 0.91],
  nightwatchmanscap: [0, 0, 0.92], fairgroundmask: [0, 0, 0.9], candlesnuffer: [0, 0, 0.9], tallymanscap: [0, 0, 0.92], bandmastershat: [0, 0, 0.9], steeplejackscap: [0, 0, 0.92],
  dressinggown: [0, 2, 0.95], feastdaydoublet: [0, 0, 1], marketdaycoat: [0, 2, 0.95], freetraderscoat: [0, 2, 0.95], nightshirt: [0, 2, 0.95], horsehairvest: [0, 1, 0.98],
  boxofsplinters: [0, 0, 0.92], brassknocker: [0, 0.8, 0.94], collectionplate: [0, 0, 0.94], sparefuse: [0, -1, 0.94], borrowedhandkerchief: [0, 0, 0.94], sundaygloves: [0, 0, 1],
  cattlemarketboots: [0.4, -1.4, 0.96], allotmentboots: [0.4, -1.6, 0.93], downhillshoes: [-1.4, 1.6, 0.93], unwipedboots: [0, 0.6, 0.95],
  rooferscloak: [2, 3.6, 0.95], dandelioncape: [2, 0.4, 0.9], motheatencloak: [0, 3.6, 0.93], tarpaulin: [0, 3, 0.98],
  medicinalbrandy: [5, 0.6, 0.96], churchpew: [-1.4, -4, 0.82], chamberpot: [0, -1.4, 0.92], largemousetrap: [1.4, 5.4, 1],
  longspoon: [-1, 0.6, 0.92], cobblestoneinasock: [0, 0, 0.94],
  sixthbutton: [0, -0.4, 1.12], marrowcharm: [-1.8, -0.6, 1], bramblebrooch: [-0.9, 0.6, 1.08],
  magpiering: [0.2, 5.8, 0.98], drummersthimble: [0.4, -0.2, 1.04], larderkey: [1.8, 3.7, 1],
};

const place = (id, painter) => (c, kit) => {
  const [x, y, k] = PLACED[id];
  c.scale(k, k);
  c.translate(-x, -y);
  painter(c, kit);
};

/** What a legendary is painted over: its base's picture, but for the two that are pictures of their own. */
const WHOLE = new Set(['lastloaf', 'misersknuckle']);

/** Painters of (ctx, kit) by item base id, and by legendary id. The kit is a figure's (KF): the parts of a thing shadow each other. */
export const ITEM_ART = Object.fromEntries(
  Object.entries({ ...weapons, ...arms, ...melee, ...arsenal, ...hexers, ...wardens, ...worn, ...wardrobe, ...costume, ...outdoors, ...household, ...trinkets, ...oddments, kettlehelm: kettleHelm })
    .filter(([id]) => PLACED[id]) // the rest are parts these files share
    .map(([id, painter]) => [id, place(id, painter)]),
);
for (const { id, base } of LEGENDARIES) ITEM_ART[id] = WHOLE.has(id) ? legends[id] : (c, kit) => {
  const box = c.getTransform();
  ITEM_ART[base](c, kit);
  legends[id](c, kit, (draw) => { c.save(); c.setTransform(box); draw(); c.restore(); }); // in the base's own frame, or upright in the box
};
Object.freeze(ITEM_ART);
