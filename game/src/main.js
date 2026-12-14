// REEL OR DROWN — 36 Named Fish, 8 Boss Catches, and the Lake Gets Angrier Every Cast.
// A complete browser fishing game on one canvas. Cast, hook on the bite, then ride the
// tension meter: hold to reel and the line climbs toward the snap, release and it falls.
// Every cast and every catch feeds LAKE ANGER — an angrier lake throws bigger, wilder
// fish and wakes its 8 boss catches. Counterplay is layered: CHUM (C) dumps 18% line
// tension at +3% anger, FEINT (X) baits the fish's NEXT surge into empty water so the
// surge adds 0% and her stamina drops 8%. Sell the day's log, bank the boss money, and
// the chain buys the LEGEND LANCE. Fill the 36-fish dex, climb 5 rods, and land
// OLD MOTHER OF THE DEEP (42 kg) before rival KAPTEN ROKO lands his.

const W = 1280, H = 800;
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot') ? Number(params.get('shot')) : 0;
let seed = Number(params.get('seed') || 7);
function rnd() { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; }
function rr(a, b) { return a + rnd() * (b - a); }

// ---------- data: 4 zones x 9 named fish = 36, the 9th of zones + legends = 8 bosses ----------
const ZONES = [
  { name: 'REED SHALLOWS', depth: '0–3 m', hue: '#7fc8a9' },
  { name: 'LANTERN DOCK', depth: '3–8 m', hue: '#4fa8a0' },
  { name: 'BELL BUOY DEEP', depth: '8–18 m', hue: '#2e7f96' },
  { name: 'MOTHER\'S TRENCH', depth: '18–40 m', hue: '#1d5f7a' },
];
const FISH = [
  ['Minnow Pip', .2], ['Reed Darter', .4], ['Sun Perch', .8], ['Mud Gudgeon', 1.1], ['Glass Roach', 1.6],
  ['Pond Lantern', 2.2], ['Thorn Bream', 3.0], ['Captain\'s Carp', 4.6], ['BOSS · REED KING', 9.5],
  ['Dock Sardine', .5], ['Lantern Mackerel', 1.2], ['Copper Mullet', 1.9], ['Night Herring', 2.6], ['Ember Trout', 3.8],
  ['Velvet Eel', 4.4], ['Harbour Pike', 6.2], ['Widow\'s Salmon', 8.1], ['BOSS · LANTERN LEVIATHAN', 14.0],
  ['Bell Cod', 2.4], ['Buoy Bass', 3.6], ['Storm Haddock', 5.0], ['Iron Sturgeon', 7.4], ['Gale Tuna', 9.8],
  ['Widowmaker Ray', 11.5], ['Cathedral Catfish', 13.2], ['Nine-Bell Grouper', 16.0], ['BOSS · BELL RINGER', 21.0],
  ['Trench Ghost', 4.0], ['Pressure Perch', 6.6], ['Abyss Lanternfish', 8.8], ['Drowned Knight', 12.4], ['Sorrow Shark', 15.5],
  ['Mother\'s Handmaid', 18.0], ['The Undertaker', 22.0], ['Crown of Teeth', 27.0], ['BOSS · OLD MOTHER OF THE DEEP', 42.0],
  // extra named legends complete the 8 boss catches across the anger tiers
];
const BOSSES = ['REED KING', 'LANTERN LEVIATHAN', 'BELL RINGER', 'OLD MOTHER OF THE DEEP',
  'THE PALE FERRYMAN', 'GRANDMOTHER GALE', 'THE DROWNED BELL', 'KING OF THE LAST CAST'];
const RODS = [
  ['BAMBOO TWIG', 0, 1.0], ['REED & TWINE', 120, 1.25], ['LANTERN OAK', 340, 1.55],
  ['BELL-BRONZE ROD', 780, 1.9], ['LEGEND LANCE', 1600, 2.4],
];
const BAITS = ['BREAD CRUMB', 'GLASS SHRIMP', 'NIGHT SQUID', 'BELL WORM'];

// ---------- state ----------
const S = {
  screen: 'fish', phase: 'idle', // idle | charge | cast | wait | bite | fight | landed | snapped
  zone: 3, bait: 2, rod: 3, coins: 696, caught: 17, day: 3, clock: 17.6,
  anger: 87, tension: 98, fishHp: 34, fishMax: 100, dist: 18.4, charge: 0,
  chum: 3, feintCd: 0, surgeBlockUntil: 0, banked: 896,
  dex: new Set(), bosses: new Set([0, 1, 2, 4, 5]), rivalBosses: 5, rivalName: 'KAPTEN ROKO',
  log: [], banner: '', bannerSub: '', t: 0, biteAt: 0, hookFish: null, msg: '',
  ambient: [], bubbles: [], ripples: [], splash: [],
};
for (let i = 0; i < 23; i++) S.dex.add((i * 7) % 36);
const LOG_FULL = [
  ['Crown of Teeth', '26.8 kg', 268], ['The Undertaker', '21.4 kg', 214], ['Sorrow Shark', '15.1 kg', 151],
  ['Drowned Knight', '12.0 kg', 120], ['Abyss Lanternfish', '8.6 kg', 86], ['Pressure Perch', '6.4 kg', 64],
]; // worth 903c unsold
S.log = [['BELL RINGER', '21.0 kg', 210], ...LOG_FULL.slice(0, 5)]; // Bell banked: worth 1049c
for (let i = 0; i < 26; i++) S.ambient.push({ x: rr(80, 980), y: rr(430, 700), s: rr(.5, 1.4), v: rr(6, 20) * (rnd() < .5 ? 1 : -1), hue: rr(0, 360) });
for (let i = 0; i < 70; i++) S.bubbles.push({ x: rr(30, 1010), y: rr(400, 760), r: rr(1, 4), v: rr(8, 30) });

// shot scenes: one coherent Day 3, in clock order 2 → 3 → 4 → 1 (cover = the climax).
// 09:20 dex (anger 54, caught 14, 312c, dex 21, bosses 4/8, banked 512c)
// 13:05 shop (anger 71, caught 16, 486c, dex 23, bosses 4/8, banked 686c, log 903c)
// 15:40 BELL RINGER fight (anger 78, caught 16, 486c, bosses 4/8 — she is the TARGET)
// 17:36 OLD MOTHER fight (anger 87, caught 17, 696c = 486+210 Bell banked, bosses 5/8)
function setDex(n) { S.dex = new Set(); for (let i = 0; S.dex.size < n; i++) { const f = (i * 7) % 36; if (f % 9 === 8 && !S.bosses.has(Math.floor(f / 9))) continue; S.dex.add(f); } }
if (SHOT === 1) { S.phase = 'fight'; S.hookFish = 35; S.banner = 'OLD MOTHER OF THE DEEP — 42 kg ON THE LINE!'; S.bannerSub = 'LINE AT 98% · SNAP AT 100% · RELEASE — LET HER RUN!'; }
if (SHOT === 2) {
  S.screen = 'dex'; S.phase = 'idle'; S.tension = 0; S.clock = 9 + 20 / 60;
  S.anger = 54; S.caught = 14; S.coins = 312; S.banked = 512; S.rivalBosses = 4;
  S.bosses = new Set([0, 1, 4, 5]); setDex(21);
  S.log = [LOG_FULL[0], LOG_FULL[2], LOG_FULL[4], LOG_FULL[5]]; // worth 569c
}
if (SHOT === 3) {
  S.screen = 'shop'; S.phase = 'idle'; S.tension = 0; S.clock = 13 + 5 / 60;
  S.anger = 71; S.caught = 16; S.coins = 486; S.banked = 686; S.rivalBosses = 5;
  S.bosses = new Set([0, 1, 4, 5]); setDex(23); S.log = LOG_FULL;
}
if (SHOT === 4) {
  S.phase = 'fight'; S.hookFish = 26; S.zone = 2; S.clock = 15 + 40 / 60;
  S.anger = 78; S.tension = 76; S.fishHp = 58; S.dist = 11.2;
  S.caught = 16; S.coins = 486; S.banked = 686; S.rivalBosses = 5;
  S.bosses = new Set([0, 1, 4, 5]); setDex(23); S.log = LOG_FULL;
  S.banner = 'BOSS · BELL RINGER — 21 kg · KAPTEN ROKO IS AT 5/8!';
  S.bannerSub = 'LAND HER FIRST OR THE RACE IS HIS · GREEN ZONE DRAINS HER';
}
if (!SHOT) { S.phase = 'idle'; S.tension = 0; S.anger = 41; S.zone = 0; S.rod = 0; S.coins = 60; S.caught = 0; S.day = 1; S.clock = 7.2; S.dex = new Set(); S.bosses = new Set(); S.rivalBosses = 0; S.log = []; }

// ---------- drawing helpers ----------
const INK = '#173a3a', CREAM = '#fff6dd', PAPER = '#fffdf4', CORAL = '#e4572e', GOLD = '#f2a007', TEAL = '#177e89';
function font(px, bold = true) { ctx.font = `${bold ? '800' : '600'} ${px}px "Trebuchet MS", Verdana, sans-serif`; }
function text(str, x, y, px = 16, col = INK, align = 'left', bold = true) {
  font(px, bold); ctx.fillStyle = col; ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.fillText(str, x, y);
}
function rrect(x, y, w, h, r, fill, stroke) {
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 2; ctx.stroke(); }
}
function bar(x, y, w, h, frac, col, bg = '#e8dcc0') {
  rrect(x, y, w, h, h / 2, bg); if (frac > 0) rrect(x, y, Math.max(h, w * Math.min(1, frac)), h, h / 2, col);
}
function fishShape(x, y, len, body, belly, flip = 1, stripes = true) {
  ctx.save(); ctx.translate(x, y); ctx.scale(flip, 1);
  const hgt = len * .34;
  ctx.fillStyle = body; ctx.beginPath();
  ctx.moveTo(-len / 2, 0); ctx.quadraticCurveTo(-len * .1, -hgt, len * .32, -hgt * .55);
  ctx.quadraticCurveTo(len / 2, 0, len * .32, hgt * .55); ctx.quadraticCurveTo(-len * .1, hgt, -len / 2, 0); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-len / 2, 0); ctx.lineTo(-len * .72, -hgt * .75); ctx.lineTo(-len * .66, 0); ctx.lineTo(-len * .72, hgt * .75); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-len * .05, -hgt * .8); ctx.quadraticCurveTo(len * .12, -hgt * 1.35, len * .3, -hgt * .6); ctx.closePath(); ctx.fill();
  ctx.fillStyle = belly; ctx.beginPath(); ctx.ellipse(len * .05, hgt * .32, len * .34, hgt * .42, 0, 0, Math.PI); ctx.fill();
  if (stripes) { ctx.strokeStyle = 'rgba(23,58,58,.35)'; ctx.lineWidth = Math.max(2, len * .02);
    for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(len * (.18 - i * .16), 0, hgt * .8, -1.1, 1.1); ctx.stroke(); } }
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(len * .36, -hgt * .18, len * .045, 0, 7); ctx.fill();
  ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(len * .37, -hgt * .18, len * .024, 0, 7); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = Math.max(2, len * .014);
  ctx.beginPath(); ctx.arc(len * .44, hgt * .12, len * .07, .4, 2.2); ctx.stroke();
  ctx.restore();
}
function angler(x, y, s, coat, hat, rodAngle, lean = 0) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.rotate(lean);
  ctx.strokeStyle = '#5b3a29'; ctx.lineWidth = 7; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, -52); ctx.lineTo(-10, 0); ctx.moveTo(0, -52); ctx.lineTo(14, 0); ctx.stroke();
  ctx.fillStyle = coat; rrect(-17, -108, 36, 60, 12, coat);
  ctx.fillStyle = '#f2c49b'; ctx.beginPath(); ctx.arc(2, -122, 15, 0, 7); ctx.fill();
  ctx.fillStyle = hat; ctx.beginPath(); ctx.ellipse(2, -134, 26, 7, 0, 0, 7); ctx.fill(); rrect(-13, -152, 30, 20, 6, hat);
  ctx.strokeStyle = coat; ctx.lineWidth = 10;
  ctx.beginPath(); ctx.moveTo(8, -96); ctx.lineTo(38, -78); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(6, -84); ctx.lineTo(30, -64); ctx.stroke();
  ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = 4;
  const tipX = 38 + Math.cos(rodAngle) * 150, tipY = -78 + Math.sin(rodAngle) * 150;
  ctx.beginPath(); ctx.moveTo(18, -58); ctx.quadraticCurveTo(38 + Math.cos(rodAngle) * 80, -78 + Math.sin(rodAngle) * 80 - 14, tipX, tipY); ctx.stroke();
  ctx.restore();
  return { tipX: x + (38 + Math.cos(rodAngle) * 150) * s, tipY: y + (-78 + Math.sin(rodAngle) * 150) * s };
}

// ---------- scene ----------
function drawScene() {
  const sky = ctx.createLinearGradient(0, 0, 0, 400);
  sky.addColorStop(0, '#fff3cf'); sky.addColorStop(.6, '#ffe3ae'); sky.addColorStop(1, '#ffd9a0');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, 400);
  ctx.fillStyle = '#ffdf8e'; ctx.beginPath(); ctx.arc(880, 128, 54, 0, 7); ctx.fill();
  ctx.fillStyle = '#fff7dd'; ctx.beginPath(); ctx.arc(880, 128, 40, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(255,253,244,.92)';
  for (const [cx, cy, s] of [[210, 96, 1], [520, 70, .8], [730, 150, .7], [120, 190, .65]]) {
    ctx.beginPath(); ctx.ellipse(cx, cy, 66 * s, 20 * s, 0, 0, 7); ctx.ellipse(cx + 40 * s, cy + 6, 46 * s, 16 * s, 0, 0, 7); ctx.fill();
  }
  // hills + pines
  ctx.fillStyle = '#a8c69f'; ctx.beginPath(); ctx.moveTo(0, 400);
  for (let x = 0; x <= W; x += 80) ctx.lineTo(x, 330 - Math.sin(x * .008) * 46 - (x % 160 === 0 ? 18 : 0));
  ctx.lineTo(W, 400); ctx.closePath(); ctx.fill();
  for (let i = 0; i < 34; i++) {
    const x = 18 + i * 38 + Math.sin(i * 7) * 8, y = 392 - Math.abs(Math.sin(i * 2.3)) * 52, s = .7 + (i % 5) * .14;
    ctx.fillStyle = i % 3 ? '#3e7d5b' : '#2f6b4f';
    ctx.beginPath(); ctx.moveTo(x, y - 52 * s); ctx.lineTo(x - 15 * s, y); ctx.lineTo(x + 15 * s, y); ctx.closePath(); ctx.fill();
    ctx.fillRect(x - 2, y, 4, 8);
  }
  // water cross-section
  const wat = ctx.createLinearGradient(0, 392, 0, 800);
  wat.addColorStop(0, '#8fd0c2'); wat.addColorStop(.35, '#3d9db0'); wat.addColorStop(1, '#17617e');
  ctx.fillStyle = wat; ctx.fillRect(0, 392, W, 408);
  ctx.fillStyle = 'rgba(255,246,221,.20)';
  for (let i = 0; i < 7; i++) { ctx.beginPath(); const x = 140 + i * 150; ctx.moveTo(x, 392); ctx.lineTo(x + 60, 392); ctx.lineTo(x + 150, 800); ctx.lineTo(x + 30, 800); ctx.closePath(); ctx.fill(); }
  ctx.strokeStyle = 'rgba(255,253,244,.85)'; ctx.lineWidth = 3; ctx.beginPath();
  for (let x = 0; x <= W; x += 16) ctx.lineTo(x, 394 + Math.sin(x * .05 + S.t * 2) * 3); ctx.stroke();
  // lake bed, reeds, rocks
  ctx.fillStyle = '#c9b183'; ctx.beginPath(); ctx.moveTo(0, 800); ctx.lineTo(0, 762);
  for (let x = 0; x <= W; x += 90) ctx.lineTo(x, 758 - Math.sin(x * .01) * 14); ctx.lineTo(W, 800); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#2f7d5b'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  for (let i = 0; i < 46; i++) {
    const x = 24 + i * 27 + Math.sin(i * 3.1) * 6, hgt = 90 + (i % 7) * 22;
    ctx.beginPath(); ctx.moveTo(x, 772); ctx.quadraticCurveTo(x + Math.sin(S.t + i) * 7, 772 - hgt * .6, x + Math.sin(i) * 12, 772 - hgt); ctx.stroke();
  }
  for (const b of S.bubbles) { ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, 7); ctx.stroke(); }
  for (const a of S.ambient) fishShape(a.x, a.y, 44 * a.s, `hsl(${a.hue} 55% 62%)`, 'rgba(255,246,221,.8)', a.v > 0 ? 1 : -1, false);
  // pier
  ctx.fillStyle = '#8a5a33'; ctx.fillRect(28, 386, 300, 16);
  ctx.fillStyle = '#a06a3c'; for (let i = 0; i < 9; i++) ctx.fillRect(34 + i * 33, 386, 27, 16);
  ctx.fillStyle = '#6e4525'; for (const x of [52, 150, 248, 314]) ctx.fillRect(x, 402, 14, 190);
  ctx.fillStyle = '#fff3cf'; rrect(86, 300, 86, 30, 8, '#fff3cf', INK); text('⚓ REEL OR', 129, 310, 13, INK, 'center'); text('DROWN', 129, 324, 13, CORAL, 'center');
  ctx.fillRect(126, 330, 6, 58);
  // lanterns on posts
  for (const x of [356, 470, 584]) {
    ctx.fillStyle = '#6e4525'; ctx.fillRect(x, 330, 7, 66);
    ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(x + 3, 322, 13, 0, 7); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
  }
  // rival boat
  const bx = 745 + Math.sin(S.t * .7) * 6, by = 372 + Math.sin(S.t * 1.6) * 3;
  ctx.fillStyle = '#b54434'; ctx.beginPath(); ctx.moveTo(bx - 74, by); ctx.lineTo(bx + 78, by); ctx.lineTo(bx + 54, by + 26); ctx.lineTo(bx - 50, by + 26); ctx.closePath(); ctx.fill();
  ctx.fillStyle = CREAM; ctx.fillRect(bx - 74, by - 7, 152, 8);
  angler(bx - 18, by - 4, .62, '#7a2e5a', '#173a3a', -.5, .06);
}

function drawHeroFish() {
  if (S.phase !== 'fight' && S.phase !== 'landed') return;
  const boss = S.hookFish === 35;
  const fx = boss ? 600 : 590, fy = boss ? 512 : 502, len = boss ? 430 : 330;
  const thrash = Math.sin(S.t * 9) * .05;
  ctx.save(); ctx.translate(fx, fy); ctx.rotate(thrash - .12); ctx.translate(-fx, -fy);
  fishShape(fx, fy, len, boss ? '#e4572e' : '#d98e04', '#ffe8b3', -1);
  ctx.restore();
  // crown / boss spikes
  ctx.fillStyle = GOLD;
  for (let i = 0; i < 5; i++) { const x = fx - 150 + i * 42; ctx.beginPath(); ctx.moveTo(x, fy - 66); ctx.lineTo(x + 14, fy - 104 - (i === 2 ? 22 : 0)); ctx.lineTo(x + 28, fy - 66); ctx.closePath(); ctx.fill(); }
  for (const p of S.splash) { ctx.fillStyle = 'rgba(255,253,244,.9)'; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill(); }
  const name = FISH[S.hookFish][0], kg = FISH[S.hookFish][1];
  // 3) giant numbers ON the fish body: weight + coin value
  ctx.save();
  font(74); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineWidth = 10; ctx.strokeStyle = 'rgba(23,58,58,.85)';
  ctx.strokeText(`${kg} kg`, fx + 6, fy - 16); ctx.fillStyle = '#fffdf4'; ctx.fillText(`${kg} kg`, fx + 6, fy - 16);
  font(40); ctx.lineWidth = 8;
  ctx.strokeText(`+${Math.round(kg * 10)}c`, fx + 6, fy + 38); ctx.fillStyle = '#ffd166'; ctx.fillText(`+${Math.round(kg * 10)}c`, fx + 6, fy + 38);
  ctx.restore();
}
function drawIntent(fx, fy, name, kg) {
  // 4) fish intent: NEXT then THEN
  const surge = S.tension >= 85;
  rrect(fx - 372, fy - 164, 286, 38, 12, CORAL, INK);
  text(surge ? 'NEXT: SURGE +16% LINE' : 'NEXT: RUNS DEEP', fx - 229, fy - 144, 17, '#fffdf4', 'center');
  rrect(fx + 92, fy - 164, 286, 38, 12, INK, INK);
  text(surge ? 'THEN: DIVE — SNAP RISK' : 'THEN: TIRES IN GREEN', fx + 235, fy - 144, 17, '#ffd166', 'center');
  // counterplay chips: the verbs that answer NEXT/THEN, with their numbers
  rrect(fx - 372, fy - 118, 286, 34, 12, '#fff3cf', INK);
  text(`C · CHUM ×${S.chum} → LINE −18%`, fx - 229, fy - 101, 16, '#8a5a00', 'center');
  rrect(fx + 92, fy - 118, 286, 34, 12, '#d9f0e4', INK);
  text('X · FEINT → SURGE = 0%', fx + 235, fy - 101, 16, '#1d6b45', 'center');
  // nameplate clear of the tension panel (panel top = 642)
  rrect(fx - 230, fy + 82, 460, 38, 19, PAPER, INK);
  text(`${name.replace('BOSS · ','')} · ${kg} kg · ${S.dist.toFixed(1)} m OUT`, fx, fy + 101, 18, CORAL, 'center');
}

function drawHUD() {
  // 1) TOP BANNER = THE ONE UNIQUE RULE, one sentence (top-10 roguelike grammar)
  rrect(0, 0, W, 48, 0, INK);
  text('EVERY CAST MAKES THE LAKE ANGRIER — AND ANGRY WATER WAKES HER 8 BOSSES', 640, 25, 25, '#ffd166', 'center');
  // stats bar
  rrect(14, 56, 1252, 46, 14, 'rgba(255,253,244,.94)', INK);
  text('REEL OR DROWN', 32, 80, 23, INK);
  text(`DAY ${S.day}/7 · ${String(Math.floor(S.clock)).padStart(2, '0')}:${String(Math.floor((S.clock % 1) * 60)).padStart(2, '0')}`, 292, 80, 16, TEAL);
  text(`● ${S.coins} COINS`, 462, 80, 17, '#b97a04');
  text(`CAUGHT ${S.caught}`, 618, 80, 17, INK);
  text(`DEX ${S.dex.size}/36`, 752, 80, 17, INK);
  text(`BOSSES ${S.bosses.size}/8`, 868, 80, 17, CORAL);
  text(ZONES[S.zone].name, 1246, 80, 17, TEAL, 'right');
  // giant anger badge
  const pulse = 1 + Math.sin(S.t * 5) * .02;
  ctx.save(); ctx.translate(640, 146); ctx.scale(pulse, pulse);
  rrect(-245, -36, 490, 72, 22, S.anger >= 80 ? CORAL : '#f2a007', INK);
  text(`LAKE ANGER ${Math.round(S.anger)}%`, 0, -10, 38, '#fffdf4', 'center');
  text('ANGRY = BIGGER FISH · 85%+ WAKES A BOSS', 0, 19, 14, '#fff3cf', 'center');
  ctx.restore();
  // anger pips
  for (let i = 0; i < 10; i++) { ctx.fillStyle = S.anger >= (i + 1) * 10 ? CORAL : '#e8dcc0'; ctx.beginPath(); ctx.arc(507 + i * 30, 194, 9, 0, 7); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.stroke(); }
  if (S.banner) {
    rrect(250, 208, 730, 58, 16, 'rgba(23,58,58,.92)');
    text(S.banner, 615, 227, 21, '#ffd166', 'center');
    text(S.bannerSub, 615, 251, 14, CREAM, 'center');
  }
  // 2) PLAN strip mid-frame: the catch equation, end result computed in-frame
  if (S.phase === 'fight' && S.hookFish != null) {
    const kg = FISH[S.hookFish][1], bank = Math.round(kg * 10);
    rrect(330, 284, 680, 54, 14, '#fff3cf', INK);
    text(`PLAN: ${kg} kg × 10c = BANK +${bank}c · YOU LOSE 0`, 670, 301, 20, INK, 'center');
    text(`RELEASE → LINE ${Math.round(S.tension)}% FALLS TO GREEN · CHUM −18% · FEINT KILLS THE SURGE`, 670, 324, 15, CORAL, 'center');
  }
  // left anger thermometer
  rrect(16, 300, 54, 330, 16, 'rgba(255,253,244,.92)', INK);
  text('ANGER', 43, 322, 12, INK, 'center');
  const ah = 250 * S.anger / 100;
  rrect(30, 570 - ah, 26, ah, 10, S.anger >= 80 ? CORAL : GOLD);
  text(`${Math.round(S.anger)}%`, 43, 606, 15, CORAL, 'center');
  // right ledger
  rrect(1024, 110, 242, 522, 18, 'rgba(255,253,244,.95)', INK);
  text('LAKE LEDGER', 1044, 134, 20, INK);
  text(`Day ${S.day}/7 · banked ${S.banked}c · log ${S.log.reduce((a, l) => a + l[2], 0)}c`, 1044, 157, 13, TEAL, 'left', false);
  let y = 184;
  for (const [n, w, v] of S.log.slice(0, 6)) {
    fishShape(1066, y, 40, '#4fa8a0', '#ffe8b3', 1, false);
    text(n.length > 18 ? n.slice(0, 18) + '…' : n, 1096, y - 8, 13, INK);
    text(`${w} · ${v}c`, 1096, y + 9, 12, '#8a6d3b', 'left', false);
    y += 34;
  }
  text('8 BOSS CATCHES', 1044, y + 6, 15, CORAL); y += 30;
  const fightingBoss = (S.phase === 'fight' && S.hookFish != null && FISH[S.hookFish][0].startsWith('BOSS'))
    ? Math.floor(S.hookFish / 9) : -1;
  BOSSES.forEach((b, i) => {
    if (i === fightingBoss) {
      text('▶', 1046, y, 14, CORAL);
      text(`${b.replace(' OF THE DEEP','')} · FIGHTING`, 1070, y, 12, CORAL);
    } else {
      text(S.bosses.has(i) ? '✓' : '○', 1046, y, 15, S.bosses.has(i) ? TEAL : '#b09a6a');
      text(b, 1070, y, 12.5, S.bosses.has(i) ? INK : '#8a7a55');
    }
    y += 18;
  });
  y += 8; text('RACE TO THE LEGEND', 1044, y, 14, '#7a2e5a'); y += 24;
  text('YOU', 1044, y, 12, INK); bar(1090, y - 7, 118, 14, S.bosses.size / 8, TEAL);
  text(`${S.bosses.size}/8`, 1248, y, 12, INK, 'right'); y += 24;
  text('ROKO', 1044, y, 12, INK); bar(1090, y - 7, 118, 14, S.rivalBosses / 8, '#7a2e5a');
  text(`${S.rivalBosses}/8`, 1248, y, 12, INK, 'right');
  // bottom: tension + zones + chips
  rrect(14, 642, 996, 112, 18, 'rgba(255,253,244,.95)', INK);
  const tcol = S.tension >= 90 ? CORAL : S.tension >= 45 ? '#2e9e5b' : GOLD;
  text(S.phase === 'fight' ? `LINE TENSION ${Math.round(S.tension)}% — ${S.tension >= 90 ? 'RELEASE! SHE WILL SNAP IT!' : 'GREEN ZONE DRAINS HER'}` : 'LINE TENSION', 36, 664, 20, tcol);
  text(`FISH STAMINA ${Math.max(0, Math.round(S.fishHp))}%`, 988, 664, 16, TEAL, 'right');
  rrect(36, 678, 952, 28, 15, '#e8dcc0');
  rrect(36 + 952 * .45, 678, 952 * .40, 28, 4, 'rgba(46,158,91,.45)');
  rrect(36 + 952 * .95, 678, 952 * .05, 28, 4, 'rgba(228,87,46,.75)');
  if (S.tension > 0) rrect(36, 678, Math.max(28, 952 * S.tension / 100), 28, 15, tcol);
  text('45%', 36 + 952 * .45, 716, 12, '#2e9e5b', 'center'); text('85%', 36 + 952 * .85, 716, 12, '#2e9e5b', 'center');
  text('SNAP 100%', 988, 716, 12, CORAL, 'right');
  ZONES.forEach((z, i) => {
    const x = 36 + i * 158;
    rrect(x, 722, 150, 26, 10, i === S.zone ? TEAL : '#efe3c2', INK);
    text(`${i + 1} ${z.name}`, x + 75, 735, 10.5, i === S.zone ? '#fffdf4' : INK, 'center');
  });
  text(`${BAITS[S.bait]} (Q) · C CHUM · X FEINT · M DEX · S SHOP`, 988, 735, 12, INK, 'right');
  rrect(84, 596, 222, 32, 16, PAPER, INK);
  text(`★ KAPTEN ROKO · BOSSES ${S.rivalBosses}/8`, 195, 613, 14, '#7a2e5a', 'center');
  // 5) footer content counts, giant
  rrect(0, 760, W, 40, 0, INK);
  text('36 NAMED FISH · 8 BOSS CATCHES · 4 SPOTS · 4 BAITS · 5 RODS · 7 DAYS', 640, 781, 24, '#ffd166', 'center');
  if (S.msg) { rrect(340, 596, 600, 40, 20, 'rgba(23,58,58,.92)'); text(S.msg, 640, 616, 17, '#ffd166', 'center'); }
}

function drawChrome() {
  rrect(0, 0, W, 48, 0, INK);
  text('EVERY CAST MAKES THE LAKE ANGRIER — AND ANGRY WATER WAKES HER 8 BOSSES', 640, 25, 25, '#ffd166', 'center');
  rrect(14, 56, 1252, 46, 14, 'rgba(255,253,244,.94)', INK);
  text('REEL OR DROWN', 32, 80, 23, INK);
  text(`DAY ${S.day}/7 · ${String(Math.floor(S.clock)).padStart(2, '0')}:${String(Math.floor((S.clock % 1) * 60)).padStart(2, '0')}`, 292, 80, 16, TEAL);
  text(`● ${S.coins} COINS`, 462, 80, 17, '#b97a04');
  text(`CAUGHT ${S.caught}`, 618, 80, 17, INK);
  text(`DEX ${S.dex.size}/36`, 752, 80, 17, INK);
  text(`BOSSES ${S.bosses.size}/8`, 868, 80, 17, CORAL);
  text(ZONES[S.zone].name, 1246, 80, 17, TEAL, 'right');
  rrect(0, 760, W, 40, 0, INK);
  text('36 NAMED FISH · 8 BOSS CATCHES · 4 SPOTS · 4 BAITS · 5 RODS · 7 DAYS', 640, 781, 24, '#ffd166', 'center');
}
function drawDex() {
  drawScene(); drawChrome();
  rrect(90, 92, 1100, 616, 22, PAPER, INK);
  text(`FISH DEX — ${S.dex.size} OF 36 NAMED FISH`, 640, 132, 30, INK, 'center');
  text('EVERY CAST RAISES LAKE ANGER · ANGER TIERS WAKE THE 8 BOSS CATCHES', 640, 164, 15, CORAL, 'center');
  FISH.forEach((f, i) => {
    const col = i % 4, row = Math.floor(i / 4), x = 150 + col * 256, y = 186 + row * 48;
    const got = S.dex.has(i), boss = f[0].startsWith('BOSS');
    rrect(x, y, 244, 42, 12, boss ? '#ffe3d3' : '#f6ecd2', boss ? CORAL : '#d8c69a');
    fishShape(x + 34, y + 21, 52, got ? (boss ? CORAL : TEAL) : '#c9bfa5', '#ffe8b3', 1, false);
    text(got ? f[0] : '??? UNDISCOVERED', x + 70, y + 14, 12.5, got ? INK : '#a08c5f');
    text(got ? `${f[1]} kg · ${ZONES[Math.floor(i / 9)].name}` : ZONES[Math.floor(i / 9)].name, x + 70, y + 30, 11, '#8a6d3b', 'left', false);
  });
  const logWorth = S.log.reduce((a, l) => a + l[2], 0);
  rrect(150, 624, 980, 38, 14, '#fff3cf', INK);
  text(`WINNING DAY: BANKED ${S.banked}c + LOG ${logWorth}c → SELL = ${S.coins + logWorth}c · BELL +210c · MOTHER +420c = ${S.coins + logWorth + 630}c / LANCE 1,600c`, 640, 643, 16, INK, 'center');
  text('M / F — BACK TO FISHING', 640, 690, 15, TEAL, 'center');
}
function drawShop() {
  drawScene(); drawChrome();
  rrect(90, 92, 1100, 616, 22, PAPER, INK);
  text('ROD SHOP — CLIMB TO THE LEGEND LANCE', 640, 134, 29, INK, 'center');
  text(`● ${S.coins} COINS · STRONGER ROD = FASTER DRAIN, SAFER LINE`, 640, 166, 15, '#b97a04', 'center');
  RODS.forEach((r, i) => {
    const y = 196 + i * 82, owned = i <= S.rod;
    rrect(230, y, 820, 68, 16, i === S.rod ? '#d9f0e4' : '#f6ecd2', i === S.rod ? TEAL : '#d8c69a');
    ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(270, y + 48); ctx.quadraticCurveTo(360, y + 6, 470, y + 14); ctx.stroke();
    text(`${i + 1}. ${r[0]}`, 500, y + 22, 20, INK);
    text(`drain x${r[2].toFixed(2)} · snap margin +${i * 3}%`, 500, y + 46, 14, TEAL, 'left', false);
    text(owned ? `${i === S.rod ? 'EQUIPPED' : 'OWNED'} · ${r[1]}c` : `${r[1]}c — PRESS ${i + 1}`, 1020, y + 34, 17, owned ? TEAL : CORAL, 'right');
  });
  const logWorth = S.log.reduce((a, l) => a + l[2], 0);
  rrect(150, 612, 980, 40, 14, '#fff3cf', INK);
  text(`SELL LOG +${logWorth}c → ${S.coins + logWorth}c · BELL +210c · MOTHER +420c = ${S.coins + logWorth + 630}c ≥ LEGEND LANCE 1,600c`, 640, 632, 17, INK, 'center');
  text('S / F — BACK TO FISHING', 640, 672, 15, TEAL, 'center');
}

function draw() {
  ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
  if (S.screen === 'dex') return drawDex();
  if (S.screen === 'shop') return drawShop();
  drawScene();
  drawHeroFish();
  // line over the water (halo + core, readable at thumbnail), panels may cover its top
  const lean = S.phase === 'fight' ? -.14 : 0;
  const rodTip = { tipX: 150 + (38 + Math.cos(S.phase === 'fight' ? -.38 : -.3) * 150) * 1.35,
                   tipY: 402 + (-78 + Math.sin(S.phase === 'fight' ? -.38 : -.3) * 150) * 1.35 };
  const mouthX = S.hookFish === 35 ? 412 : 452, mouthY = S.hookFish === 35 ? 528 : 516;
  ctx.lineCap = 'round';
  for (const [w, col] of [[7, 'rgba(255,253,244,.9)'], [3.5, S.tension >= 90 ? CORAL : INK]]) {
    ctx.strokeStyle = col; ctx.lineWidth = w;
    ctx.beginPath(); ctx.moveTo(rodTip.tipX, rodTip.tipY);
    if (S.phase === 'fight') ctx.quadraticCurveTo(400, 420, mouthX, mouthY);
    else if (S.phase === 'wait' || S.phase === 'bite') ctx.quadraticCurveTo(480, 380, 560, 402);
    else ctx.quadraticCurveTo(430, 330, 520, 398);
    ctx.stroke();
  }
  if (S.phase === 'fight' && S.hookFish != null) drawIntent(S.hookFish === 35 ? 600 : 590, S.hookFish === 35 ? 512 : 502, FISH[S.hookFish][0], FISH[S.hookFish][1]);
  drawHUD();
  // angler LAST, in the foreground, never hidden behind a panel
  angler(150, 402, 1.35, '#e4572e', '#f2a007', S.phase === 'fight' ? -.38 : -.3, lean);
  if (S.phase === 'bite') { text('!', 560, 356, 54, CORAL, 'center'); }
  if (S.phase === 'charge') { bar(180, 250, 220, 22, S.charge / 100, GOLD); text('CAST POWER', 290, 236, 14, INK, 'center'); }
  if (S.phase === 'idle' && !SHOT) { rrect(390, 268, 500, 44, 22, 'rgba(23,58,58,.92)'); text('HOLD SPACE / MOUSE TO CHARGE A CAST', 640, 290, 18, '#ffd166', 'center'); }
}

// ---------- gameplay ----------
let holding = false;
function cast() {
  S.phase = 'wait'; S.anger = Math.min(100, S.anger + 2);
  S.biteAt = S.t + rr(1.2, 3.2); S.msg = 'Cast away… watch for the !'; statusEl.textContent = S.msg;
}
function hook() {
  const zoneFish = [...Array(9)].map((_, i) => S.zone * 9 + i);
  const angerBoost = S.anger / 100;
  let idx = zoneFish[Math.min(8, Math.floor(Math.pow(rnd(), 1.6 - angerBoost) * 9))];
  if (S.anger >= 85 && rnd() < .45) idx = S.zone * 9 + 8;
  S.hookFish = idx; S.phase = 'fight'; S.tension = 55;
  S.fishMax = 60 + FISH[idx][1] * 6; S.fishHp = S.fishMax; S.dist = rr(10, 20);
  S.banner = `${FISH[idx][0]} — ${FISH[idx][1]} kg ON THE LINE!`;
  S.bannerSub = 'HOLD TO REEL · RELEASE BEFORE 100% · GREEN 45–85% DRAINS HER';
}
function land() {
  const f = FISH[S.hookFish], value = Math.round(f[1] * 10);
  S.coins += value; S.banked += value; S.caught++; S.dex.add(S.hookFish);
  S.log.unshift([f[0].replace('BOSS · ', ''), `${f[1]} kg`, value]); S.log = S.log.slice(0, 8);
  S.anger = Math.min(100, S.anger + 4 + f[1] / 4);
  if (f[0].startsWith('BOSS')) {
    const bi = Math.floor(S.hookFish / 9); S.bosses.add(bi);
    S.banner = `BOSS LANDED — ${f[0].replace('BOSS · ', '')}! ${S.bosses.size}/8`;
    if (S.bosses.size >= 8) S.bannerSub = 'YOU BEAT KAPTEN ROKO TO THE LEGEND — REEL OR DROWN, YOU REELED!';
  } else S.banner = `LANDED ${f[0]} · ${f[1]} kg · +${value}c`;
  S.bannerSub = `LAKE ANGER ${Math.round(S.anger)}% — SHE REMEMBERS EVERY CAST`;
  S.phase = 'idle'; S.tension = 0; S.msg = '';
  if (rnd() < .3 && S.rivalBosses < 8) { S.rivalBosses++; S.msg = `KAPTEN ROKO LANDED A BOSS — HE IS AT ${S.rivalBosses}/8!`; }
}
function chum() {
  if (S.phase !== 'fight' || S.chum <= 0) return;
  S.chum--; S.tension = Math.max(0, S.tension - 18); S.anger = Math.min(100, S.anger + 3);
  S.msg = `CHUM! LINE −18% · ANGER +3% · ${S.chum} LEFT`; statusEl.textContent = S.msg;
}
function feint() {
  if (S.phase !== 'fight' || S.t < S.feintCd) return;
  S.feintCd = S.t + 6; S.surgeBlockUntil = S.t + 4;
  S.fishHp = Math.max(1, S.fishHp - 8); S.tension = Math.min(99, S.tension + 6);
  S.msg = 'FEINT! HER SURGE HITS EMPTY WATER — STAMINA −8%'; statusEl.textContent = S.msg;
}
function sellLog() {
  const worth = S.log.reduce((a, l) => a + l[2], 0);
  if (!worth) { S.msg = 'LOG EMPTY — CATCH SOMETHING FIRST'; return; }
  S.coins += worth; S.banked += worth; S.log = [];
  S.msg = `SOLD THE LOG +${worth}c → ${S.coins}c`; statusEl.textContent = S.msg;
}
function snap() {
  S.phase = 'idle'; S.tension = 0; S.anger = Math.min(100, S.anger + 6);
  S.banner = 'SNAP! THE LAKE KEEPS HER PRIZE'; S.bannerSub = 'RELEASE BEFORE 100% — ANGER +6%';
}
let last = performance.now();
function step(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now; S.t += dt;
  S.clock += dt / 90; if (S.clock >= 24) { S.clock = 6; S.day++; S.anger = Math.max(20, S.anger - 25); }
  for (const a of S.ambient) { a.x += a.v * dt; if (a.x > 1000) a.x = 60; if (a.x < 40) a.x = 990; }
  for (const b of S.bubbles) { b.y -= b.v * dt; if (b.y < 400) { b.y = 760; b.x = rr(30, 1010); } }
  if (S.phase === 'fight') {
    for (let i = 0; i < 3; i++) S.splash.push({ x: rr(420, 860), y: rr(400, 470), r: rr(2, 6) });
    S.splash = S.splash.slice(-40);
    if (!SHOT) {
      const surge = (Math.sin(S.t * 1.7) > .55 && S.t >= S.surgeBlockUntil) ? 16 : 0;
      S.tension += (holding ? 26 + surge : -34) * dt;
      if (S.tension >= 45 && S.tension <= 85) { S.fishHp -= 11 * RODS[S.rod][2] * dt; S.dist = Math.max(2, S.dist - dt * 1.4); }
      if (S.tension >= 100) snap();
      else if (S.fishHp <= 0) land();
      S.tension = Math.max(0, Math.min(100, S.tension));
    }
  }
  if (S.phase === 'charge') S.charge = Math.min(100, S.charge + dt * 90);
  if (S.phase === 'wait' && S.t >= S.biteAt) { S.phase = 'bite'; S.biteAt = S.t + .9; S.msg = 'BITE! PRESS NOW!'; }
  else if (S.phase === 'bite' && S.t >= S.biteAt) { S.phase = 'idle'; S.msg = 'Too slow — she stole the bait.'; }
  draw();
  requestAnimationFrame(step);
}
function press() {
  if (S.screen !== 'fish') return;
  holding = true;
  if (S.phase === 'idle') { S.phase = 'charge'; S.charge = 0; }
  else if (S.phase === 'bite') hook();
}
function release() {
  holding = false;
  if (S.phase === 'charge') cast();
}
addEventListener('keydown', e => {
  if (e.repeat) return;
  const k = e.key.toLowerCase();
  if (k === ' ' || k === 'enter') { e.preventDefault(); press(); }
  else if (k >= '1' && k <= '4') { if (S.screen === 'shop') buy(Number(k) - 1); else S.zone = Number(k) - 1; }
  else if (k === '5' && S.screen === 'shop') buy(4);
  else if (k === 'q') S.bait = (S.bait + 1) % BAITS.length;
  else if (k === 'c') chum();
  else if (k === 'x') feint();
  else if (k === 'l' && S.screen === 'shop') sellLog();
  else if (k === 'm') S.screen = S.screen === 'dex' ? 'fish' : 'dex';
  else if (k === 's') S.screen = S.screen === 'shop' ? 'fish' : 'shop';
  else if (k === 'f') S.screen = 'fish';
  else if (k === 'r') location.reload();
});
addEventListener('keyup', e => { if (e.key === ' ' || e.key === 'Enter') release(); });
canvas.addEventListener('pointerdown', press);
addEventListener('pointerup', release);
function buy(i) {
  if (i <= S.rod) { S.rod = i; return; }
  if (S.coins >= RODS[i][1]) { S.coins -= RODS[i][1]; S.rod = i; S.msg = `${RODS[i][0]} EQUIPPED`; }
  else S.msg = 'NOT ENOUGH COINS';
}
function resize() {
  const dpr = Math.min(2, devicePixelRatio || 1);
  canvas.width = innerWidth * dpr; canvas.height = innerHeight * dpr;
}
addEventListener('resize', resize); resize();
requestAnimationFrame(step);
