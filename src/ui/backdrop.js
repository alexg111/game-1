// The Barrowfields as a still picture, for the title screen, and its hills as a strip for the camp's header.
// The shapes are the tone mockup's: moon, clouds, two rows of hills, the wonky bell tower, headstones, a
// few of the residents, and the Fletcher who has come to complain.

import { h, svg } from './dom.js';

const INK = '#2b2233';
const S = `stroke="${INK}" stroke-linejoin="round" stroke-linecap="round"`;

const skeletons = (id) => `<g id="${id}-sk" ${S}>
<path d="M-3 -13L-9 -1M3 -13L10 -2M-7 -23L-17 -33M7 -23L15 -15" stroke-width="7" fill="none"/>
<path d="M-3 -13L-9 -1M3 -13L10 -2M-7 -23L-17 -33M7 -23L15 -15" stroke="#fff3d6" stroke-width="3" fill="none"/>
<rect x="-8" y="-27" width="16" height="15" rx="5" fill="#fff3d6" stroke-width="3"/>
<path d="M-4 -22L4 -22M-4 -17L4 -17" stroke-width="2" fill="none"/>
<path d="M-17 -33L-25 -47" stroke-width="9" fill="none"/><path d="M-17 -33L-25 -47" stroke="#c58a4e" stroke-width="5" fill="none"/>
<circle cx="-1" cy="-39" r="12" fill="#fff3d6" stroke-width="3"/>
<ellipse cx="-6" cy="-41" rx="3" ry="4.2" fill="${INK}" stroke="none"/><ellipse cx="2.5" cy="-40" rx="2.4" ry="3.2" fill="${INK}" stroke="none"/>
<path d="M-8 -33L2 -33M-5 -35L-5 -31M-2 -35L-2 -31" stroke-width="1.6" fill="none"/></g>
<g id="${id}-sk2"><use href="#${id}-sk"/><path d="M-13 -46L-11 -58L9 -58L11 -46Z" fill="#9fb1bd" ${S} stroke-width="3"/><path d="M9 -54L16 -54" ${S} stroke-width="3"/></g>
<g id="${id}-crow" ${S}><circle cx="0" cy="0" r="11" fill="#5a4a78" stroke-width="3"/>
<path d="M2 -4Q16 -20 24 -6Q13 -2 6 5Z" fill="#7462a0" stroke-width="3"/><path d="M-10 -2L-23 2L-10 6Z" fill="#ffc857" stroke-width="2.5"/>
<circle cx="-4" cy="-3" r="4.2" fill="#fff" stroke-width="2"/><circle cx="-5" cy="-3" r="1.8" fill="${INK}" stroke="none"/></g>`;

const SKY_THINGS = `<circle cx="1150" cy="152" r="62" fill="#fff3cf" stroke="${INK}" stroke-width="3"/>
<path d="M1128 146Q1134 153 1140 146M1158 146Q1164 153 1170 146M1138 166Q1149 177 1160 166" fill="none" ${S} stroke-width="2.5"/>
<circle cx="1122" cy="162" r="6" fill="#f4b7a0"/><circle cx="1176" cy="162" r="6" fill="#f4b7a0"/>
<g fill="#fffaf0"><ellipse cx="150" cy="226" rx="72" ry="20"/><circle cx="118" cy="216" r="24"/><circle cx="162" cy="204" r="30"/><circle cx="198" cy="218" r="22"/>
<ellipse cx="930" cy="92" rx="56" ry="16"/><circle cx="910" cy="82" r="19"/><circle cx="946" cy="76" r="23"/></g>`;

const HILLS = `<path d="M0 520Q200 440 420 500T860 480T1280 500L1280 720L0 720Z" fill="#a8d5b5"/>
<path d="M0 570Q260 520 520 560T1040 550T1280 560L1280 720L0 720Z" fill="#7dbf9c"/>`;

const TOWER = `<g transform="rotate(-3 1030 610)" ${S}>
<rect x="985" y="250" width="90" height="360" fill="#cdbb9c" stroke-width="3.5"/>
<path d="M973 254L1030 148L1087 254Z" fill="#e4572e" stroke-width="3.5"/>
<path d="M1006 334L1006 292Q1030 266 1054 292L1054 334Z" fill="#3a2b3f" stroke-width="3"/>
<path d="M1016 324Q1016 296 1030 294Q1044 296 1044 324Z" fill="#ffc857" stroke-width="3" transform="rotate(16 1030 292)"/>
<circle cx="1021" cy="325" r="3.5" fill="${INK}" stroke="none"/>
<rect x="1022" y="400" width="16" height="30" rx="8" fill="#3a2b3f" stroke-width="3"/><rect x="1022" y="476" width="16" height="30" rx="8" fill="#3a2b3f" stroke-width="3"/>
<path d="M996 372L1010 372M1052 446L1066 446M998 536L1012 536" fill="none" stroke-width="2.5"/>
<path d="M1064 286Q1078 304 1068 324M1080 276Q1100 304 1084 334M996 286Q982 304 992 324M980 276Q960 304 976 334" fill="none" stroke-width="3"/></g>`;

const STONES = `<g fill="#efe6d0" ${S} stroke-width="3">
<path d="M52 602L52 556Q70 534 88 556L88 602Z"/><path d="M146 602L146 574L134 574L134 562L146 562L146 548L158 548L158 562L170 562L170 574L158 574L158 602Z"/>
<path d="M914 602L914 546Q934 522 954 546L954 602Z"/></g>
<path d="M62 566L78 566M64 575L76 575" fill="none" ${S} stroke-width="2"/>
<text x="934" y="578" text-anchor="middle" font-family="Grandstander, 'Trebuchet MS', sans-serif" font-weight="800" font-size="14" fill="${INK}">BRB</text>`;

const GROUND = `<rect x="-400" y="600" width="2080" height="26" fill="#5aa585"/><rect x="-400" y="624" width="2080" height="96" fill="#7b5a3c"/>
<path d="M-400 600L1680 600M-400 625L1680 625" fill="none" stroke="${INK}" stroke-width="3"/>`;

/** An open grave at x = 880: the hole, then (after whoever is climbing out) the grass in front of it. */
const GRAVE = `<ellipse cx="880" cy="605" rx="46" ry="11" fill="#3a2b3f" stroke="${INK}" stroke-width="3"/>`;
const GRAVE_LIP = `<rect x="832" y="609" width="96" height="15" fill="#5aa585"/><path d="M835 607Q880 621 925 607" fill="none" ${S} stroke-width="3"/>`;

const BIG_LAD = `<g ${S}>
<rect x="1176" y="590" width="18" height="13" rx="5" fill="#efe6d0" stroke-width="3"/><rect x="1208" y="590" width="18" height="13" rx="5" fill="#efe6d0" stroke-width="3"/>
<ellipse cx="1200" cy="536" rx="52" ry="62" fill="#efe6d0" stroke-width="4"/><ellipse cx="1196" cy="552" rx="30" ry="34" fill="#fff7e3" stroke="none"/>
<path d="M1178 540Q1196 548 1214 540M1180 556Q1196 564 1212 556M1184 572Q1196 578 1208 572" fill="none" stroke-width="2.5"/>
<path d="M1160 524L1114 474" fill="none" stroke-width="17"/><path d="M1160 524L1114 474" fill="none" stroke="#c58a4e" stroke-width="11"/>
<ellipse cx="1106" cy="464" rx="16" ry="21" fill="#c58a4e" stroke-width="3.5" transform="rotate(-42 1106 464)"/>
<circle cx="1196" cy="464" r="16" fill="#fff3d6" stroke-width="3.5"/>
<path d="M1184 452L1186 440L1191 448L1196 438L1201 448L1206 440L1208 452Z" fill="#ffc857" stroke-width="2.5"/>
<path d="M1185 458L1193 461M1206 458L1199 461" fill="none" stroke-width="2.5"/></g>
<circle cx="1190" cy="465" r="2.3" fill="${INK}"/><circle cx="1200" cy="465" r="2.3" fill="${INK}"/>`;

/** The mockup's Fletcher, standing at x = 0 with the feet on y = 0, facing right. */
const FLETCHER = `<g transform="translate(-330 -600)">
<path d="M324 600L326 586M338 600L336 586" fill="none" ${S} stroke-width="7"/>
<g ${S}><ellipse cx="322" cy="601" rx="7" ry="4" fill="#7b5a3c" stroke-width="2.5"/><ellipse cx="341" cy="601" rx="7" ry="4" fill="#7b5a3c" stroke-width="2.5"/>
<path d="M314 550L294 541L303 556Z" fill="#e4572e" stroke-width="3"/><rect x="316" y="562" width="30" height="28" rx="10" fill="#3f8f6b" stroke-width="3"/>
<path d="M317 579L345 579" fill="none" stroke-width="2.5"/><path d="M312 561Q305 530 330 526Q353 526 353 548Q353 560 342 563Z" fill="#e4572e" stroke-width="3"/>
<circle cx="338" cy="549" r="11" fill="#f6c9a0" stroke-width="3"/><path d="M329 527Q337 509 349 511Q345 522 336 529Z" fill="#ffc857" stroke-width="2.5"/>
<path d="M338 542L346 544M342 555L346 554" fill="none" stroke-width="2.2"/></g>
<circle cx="342" cy="548" r="2" fill="${INK}"/><circle cx="335" cy="554" r="3" fill="#f4a58a"/>
<g transform="rotate(-24 350 572)" stroke-linecap="round"><path d="M368 544Q394 572 368 600" fill="none" stroke="${INK}" stroke-width="8"/>
<path d="M368 544Q394 572 368 600" fill="none" stroke="#c58a4e" stroke-width="4"/><path d="M368 544L352 572L368 600" fill="none" stroke="${INK}" stroke-width="1.5"/>
<path d="M338 572L370 572" fill="none" stroke="${INK}" stroke-width="8"/><path d="M338 572L370 572" fill="none" stroke="#f6c9a0" stroke-width="4"/>
<g transform="translate(400 572)" ${S}><path d="M-34 0L-2 0" stroke-width="6" fill="none"/><path d="M-33 0L-4 0" stroke="#d9a066" stroke-width="2.5" fill="none"/>
<path d="M2 0L-9 -6L-9 6Z" fill="#dfe6ea" stroke-width="2"/><path d="M-36 0L-30 -6L-23 0L-30 6Z" fill="#e4572e" stroke-width="2"/></g></g></g>`;

/**
 * The title screen's picture: the whole scene, cropped from the sides or the top as the window's shape demands.
 * @returns {HTMLElement}
 */
export function titleBackdrop() {
  const art = `<defs>${skeletons('bb-t')}</defs>${SKY_THINGS}${HILLS}${TOWER}${STONES}
${GROUND}${GRAVE}<use href="#bb-t-sk2" x="878" y="623"/>${GRAVE_LIP}
${BIG_LAD}<use href="#bb-t-sk" x="1016" y="602"/><use href="#bb-t-sk2" x="1058" y="602"/><use href="#bb-t-sk" x="1100" y="602"/>
<use href="#bb-t-crow" x="244" y="330" transform="translate(488 0) scale(-1 1)"/><use href="#bb-t-crow" x="1132" y="322"/>
<g transform="translate(196 600)">${FLETCHER}</g>`;
  return h('div', { class: 'bb-backdrop' }, svg(art, { viewBox: '0 0 1280 720', preserve: 'xMidYMax slice' }));
}

/** The hills as a low strip along the bottom of the camp's header: stretched to the header's width. */
export function hillStrip() {
  return svg('<path d="M0 46L0 30Q90 6 210 22T470 14T730 26T1000 10T1280 24L1280 46Z" fill="#a8d5b5"/>'
    + '<path d="M0 46L0 38Q140 22 300 34T640 30T960 38T1280 30L1280 46Z" fill="#7dbf9c"/>', { viewBox: '0 0 1280 46', preserve: 'none', class: 'bb-head-hills' });
}

const ROUND_STONE = 'M0 2L0 -44Q18 -66 36 -44L36 2Z';
const CROSS_STONE = 'M0 2L0 -26L-12 -26L-12 -38L0 -38L0 -52L12 -52L12 -38L24 -38L24 -26L12 -26L12 2Z';

/**
 * A mission's picture: its realm as a wide panorama, centred on the bell tower. However wide the frame is, the
 * tower stays in the middle and more of the field shows on either side.
 * @param {string} [theme]  MissionDef.decor.theme; only the Barrowfields exist so far, and anything else gets them too
 * @returns {HTMLElement}
 */
export function missionPicture(theme = 'barrowfields') {
  const stone = (x, d = ROUND_STONE) => `<path d="${d}" transform="translate(${x} 600)" fill="#efe6d0" ${S} stroke-width="3"/>`;
  const art = `<defs>${skeletons('bb-m')}</defs>
<g transform="translate(470 30)"><circle cx="1150" cy="152" r="62" fill="#fff3cf" stroke="${INK}" stroke-width="3"/>
<path d="M1128 146Q1134 153 1140 146M1158 146Q1164 153 1170 146M1138 166Q1149 177 1160 166" fill="none" ${S} stroke-width="2.5"/>
<circle cx="1122" cy="162" r="6" fill="#f4b7a0"/><circle cx="1176" cy="162" r="6" fill="#f4b7a0"/></g>
<g fill="#fffaf0"><ellipse cx="420" cy="246" rx="72" ry="20"/><circle cx="388" cy="236" r="24"/><circle cx="432" cy="224" r="30"/><circle cx="468" cy="238" r="22"/>
<ellipse cx="1290" cy="212" rx="56" ry="16"/><circle cx="1270" cy="202" r="19"/><circle cx="1306" cy="196" r="23"/>
<ellipse cx="-160" cy="200" rx="64" ry="18"/><circle cx="-186" cy="190" r="21"/><circle cx="-148" cy="182" r="26"/>
<ellipse cx="2080" cy="250" rx="64" ry="18"/><circle cx="2056" cy="240" r="21"/><circle cx="2094" cy="232" r="26"/></g>
<path d="M-1400 520Q-1100 450 -800 505T-200 480T400 505T1000 470T1600 505T2200 478T2800 505T3400 480L3400 760L-1400 760Z" fill="#a8d5b5"/>
<path d="M-1400 566Q-1050 524 -700 560T0 548T700 562T1400 546T2100 562T2800 548T3400 560L3400 760L-1400 760Z" fill="#7dbf9c"/>
<g transform="translate(-30 0)">${TOWER}</g>
${stone(506)}${stone(612, CROSS_STONE)}${stone(790)}${stone(1396)}${stone(1500, CROSS_STONE)}${stone(170)}${stone(1830)}${stone(1934, CROSS_STONE)}${stone(56, CROSS_STONE)}
<path d="M516 566L532 566M518 575L530 575M800 566L816 566M802 575L814 575M1406 568L1422 568" fill="none" ${S} stroke-width="2"/>
<rect x="-1400" y="600" width="4800" height="26" fill="#5aa585"/><rect x="-1400" y="624" width="4800" height="700" fill="#7b5a3c"/>
<path d="M-1400 600L3400 600M-1400 625L3400 625" fill="none" stroke="${INK}" stroke-width="3"/>
<g transform="translate(290 0)">${GRAVE}<use href="#bb-m-sk2" x="878" y="623"/>${GRAVE_LIP}</g>
<g transform="translate(-530 0)">${GRAVE}<use href="#bb-m-sk" x="884" y="624"/>${GRAVE_LIP}</g>
<use href="#bb-m-sk" x="688" y="602"/><use href="#bb-m-sk2" x="730" y="602"/><use href="#bb-m-sk" x="856" y="602"/>
<use href="#bb-m-sk" x="1262" y="602" transform="translate(2524 0) scale(-1 1)"/><use href="#bb-m-sk2" x="1316" y="602"/>
<use href="#bb-m-sk" x="240" y="602"/><use href="#bb-m-sk2" x="1990" y="602" transform="translate(3980 0) scale(-1 1)"/>
<g transform="translate(420 0)">${BIG_LAD}</g>
<use href="#bb-m-crow" x="640" y="340" transform="translate(1280 0) scale(-1 1)"/><use href="#bb-m-crow" x="1330" y="372"/><use href="#bb-m-crow" x="60" y="300"/>`;
  return h('div', { class: 'bb-scene', 'data-theme': theme, 'aria-hidden': 'true' }, svg(art, { viewBox: '500 118 1000 524', preserve: 'xMidYMid meet' }));
}
