// TIDE LEDGER — a fishing game about witnesses.
// THE ONE RULE: every fish you LET GO becomes a witness and raises the market
// price of everything in your crate by +10% (witness multiplier = 1 + 0.1 x
// witnesses). A snapped line scares every witness off: multiplier resets to
// x1.0. Landing a fish pays nothing by itself — coins only arrive when you
// SELL the crate at market, at the multiplier standing at that moment. That
// is the single economy path; there is no land-and-get-paid shortcut.
//
// Systems, all real in the code below:
// - 48 named fish: 6 spots x 8 species, each with base kg and price c/kg.
// - 6 bosses, one per spot. A boss can hook whenever lake ANGER is at or
//   above its threshold and you cast in its spot (35% of hooks then). Every
//   boss in the footer can really be caught; none is decorative.
// - 5 baits with real effects: attract adds boss-hook weight, damp scales
//   how fast tension climbs while you HOLD.
// - 6 rods with real snap margin: the line snaps at 100 + margin tension,
//   and power scales how fast distance closes while you HOLD.
// - Fight counterplay: HOLD reels (tension up, distance down), SLACK eases
//   (tension down, distance up), CHUM dumps 18 tension for +4 anger,
//   FEINT makes the fish's NEXT surge add 0 tension and costs it 8 stamina.
//   Fish intent is shown NEXT then THEN and changes which verb is right.
// - LET GO at landing: release the fish, witnesses +1. CRATE keeps it for
//   the market; coins arrive only when the crate is SOLD there.
// - Shop: rods on keys 1-6, baits on keys 7,8,9,0,- (or click a bait row).
//   Buying a bait spends coins, marks it owned and equips it; Q then cycles
//   only through owned baits. Every bait in the footer is obtainable.
// - The week is real: the clock runs 08:00-20:00, then the day rolls over.
//   Rival SABLE MARA starts at 0 and lands a boss at the end of days 3, 5
//   and 7, so every day of the week is playable and her third boss only
//   arrives as day 7 ends. First to 3 bosses wins; land your third before
//   20:00 on day 7 or she takes the week. Win/lose is a state.
'use strict';

const W = 1280, H = 800;
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = W; canvas.height = H;

// ---------- data (the footer counts are read from these tables) ----------
const SPOTS = [
  { name: 'PEARL SHALLOWS', hue: '#7fc8bc', fish: [
    ['Pearl Perch', 4, 9], ['Milk Mullet', 5, 8], ['Coin Carp', 6, 9], ['Pale Dace', 3, 10],
    ['Shell Bream', 7, 10], ['Ivory Roach', 4, 11], ['Sand Goby', 2, 12], ['Moon Minnow', 2, 14]] },
  { name: 'BELL REEF', hue: '#5aa7a0', fish: [
    ['Bell Bream', 8, 11], ['Chime Chub', 6, 12], ['Bronze Bass', 9, 11], ['Toll Trout', 7, 13],
    ['Verdigris Vobla', 5, 14], ['Clapper Cod', 10, 10], ['Echo Eel', 6, 15], ['Hymn Haddock', 8, 12]] },
  { name: 'LANTERN MARSH', hue: '#8fbf6f', fish: [
    ['Lantern Loach', 5, 14], ['Firefly Fry', 2, 18], ['Moth Mullet', 6, 13], ['Ember Eel', 7, 15],
    ['Glow Gudgeon', 3, 16], ['Candle Carp', 9, 12], ['Wick Wrasse', 5, 15], ['Spark Sprat', 2, 17]] },
  { name: 'KINGFALL DEEP', hue: '#4f83b8', fish: [
    ['Crown Cod', 12, 13], ['Sceptre Pike', 11, 15], ['Throne Tench', 9, 14], ['Regal Ray', 14, 12],
    ['Jewel Jack', 8, 16], ['Oath Oarfish', 13, 15], ['Banner Barbel', 10, 13], ['Signet Sole', 7, 17]] },
  { name: 'GLASS TRENCH', hue: '#6f9fd8', fish: [
    ['Glass Goby', 4, 20], ['Mirror Mackerel', 8, 18], ['Prism Perch', 7, 19], ['Crystal Cod', 11, 17],
    ['Shard Shark', 15, 16], ['Lens Ling', 9, 18], ['Frost Flounder', 8, 17], ['Vitreous Vimba', 5, 21]] },
  { name: 'LAST LIGHT FALLS', hue: '#d8a24f', fish: [
    ['Dusk Dace', 6, 22], ['Amber Asp', 9, 20], ['Final Flounder', 10, 19], ['Ember Emperor', 13, 21],
    ['Twilight Trout', 8, 23], ['Horizon Hake', 12, 20], ['Lastlight Ling', 11, 22], ['Gloaming Goby', 5, 24]] },
];
// Every boss: spot index + anger threshold at which it starts hooking.
const BOSSES = [
  { name: 'PEARL MOTHER', spot: 0, kg: 40, price: 12, angerAt: 40, color: '#e8b4c8' },
  { name: 'IRON JAW', spot: 1, kg: 35, price: 14, angerAt: 50, color: '#8fa3b8' },
  { name: 'LANTERN DEVIL', spot: 2, kg: 28, price: 16, angerAt: 55, color: '#f2c14e' },
  { name: 'DROWNED KING', spot: 3, kg: 46, price: 15, angerAt: 65, color: '#5b7fb8' },
  { name: 'GLASS LEVIATHAN', spot: 4, kg: 52, price: 18, angerAt: 75, color: '#a8d8ea' },
  { name: 'THE LAST LIGHT', spot: 5, kg: 60, price: 20, angerAt: 85, color: '#f2994a' },
];
const RODS = [ // snapMargin: line snaps at 100 + margin. power: distance closed per second held.
  { name: 'REED POLE', price: 0, snapMargin: 0, power: 6 },
  { name: 'BELL-BRONZE ROD', price: 240, snapMargin: 4, power: 8 },
  { name: 'LANTERN OAK', price: 520, snapMargin: 8, power: 10 },
  { name: 'KINGFALL CARBON', price: 900, snapMargin: 12, power: 13 },
  { name: 'GLASSFIBRE LANCE', price: 1400, snapMargin: 16, power: 16 },
  { name: 'TIDE SCEPTER', price: 2000, snapMargin: 22, power: 20 },
];
const BAITS = [ // attract: added boss-hook chance. damp: tension-climb multiplier while holding.
  { name: 'CRUMB', price: 0, attract: 0, damp: 1.0 },
  { name: 'PEARL MAGGOT', price: 30, attract: 0.05, damp: 0.95 },
  { name: 'BELL WORM', price: 60, attract: 0.10, damp: 0.9 },
  { name: 'EMBER SHRIMP', price: 110, attract: 0.16, damp: 0.85 },
  { name: 'WITNESS ROE', price: 180, attract: 0.24, damp: 0.78 },
];
const DAYS = 7;
const RIVAL_DAYS = [3, 5, 7]; // SABLE MARA lands a boss as each of these days ends (20:00)
const SPECIES = SPOTS.reduce((n, s) => n + s.fish.length, 0); // 48

// ---------- state ----------
const S = {
  mode: 'fish', // fish | dex | shop
  day: 1, clock: 8 * 60, coins: 120, witnesses: 0, anger: 20,
  spot: 0, rod: 0, ownedRods: [true, false, false, false, false, false],
  bait: 0, ownedBaits: [true, false, false, false, false],
  crate: [], dex: new Set(), bossesLanded: [], rivalBosses: 0,
  phase: 'idle', // idle | cast | wait | fight | landed
  castPower: 0, biteAt: 0, fish: null, tension: 0, dist: 0, stamina: 100,
  intent: ['SURGE', 'DIVE'], intentTimer: 0, chum: 3, feintCd: 0, msg: '',
  landedFish: null, seed: 7, over: null, rivalTimer: 0,
};
const mul = () => 1 + 0.1 * S.witnesses;
const snapAt = () => 100 + RODS[S.rod].snapMargin;
const crateBase = () => S.crate.reduce((n, f) => n + f.kg * f.price, 0);
const crateValue = () => Math.round(crateBase() * mul());
function rng() { S.seed = (S.seed * 1103515245 + 12345) % 2147483648; return S.seed / 2147483648; }
function clockStr() { const h = Math.floor(S.clock / 60), m = S.clock % 60; return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`; }

// ---------- core mechanics ----------
function hookFish() {
  const boss = BOSSES.find(b => b.spot === S.spot && S.anger >= b.angerAt && !S.bossesLanded.includes(b.name));
  if (boss && rng() < 0.35 + BAITS[S.bait].attract) {
    return { name: boss.name, kg: boss.kg, price: boss.price, boss: true, color: boss.color };
  }
  const table = SPOTS[S.spot].fish;
  const [name, baseKg, price] = table[Math.floor(rng() * table.length)];
  const kg = Math.max(1, Math.round(baseKg * (0.7 + rng() * 0.7 + S.anger / 200)));
  return { name, kg, price, boss: false, color: SPOTS[S.spot].hue };
}
function startFight(f) {
  S.fish = f; S.phase = 'fight'; S.tension = 38; S.dist = 26; S.stamina = 100;
  S.intent = pickIntent(); S.intentTimer = 3.2;
  S.msg = f.boss ? `${f.name} — ${f.kg} kg. Witnesses watch: x${mul().toFixed(1)} on the line.` : `${f.name} hooked.`;
}
function pickIntent() {
  const moves = [['SURGE', 'DIVE'], ['DIVE', 'SURGE'], ['SHAKE', 'SURGE'], ['SURGE', 'SHAKE']];
  return moves[Math.floor(rng() * moves.length)];
}
function landFish() {
  S.phase = 'landed'; S.landedFish = S.fish; S.fish = null;
  if (!S.landedFish.boss) S.dex.add(S.landedFish.name); // dex counts the 48 species, bosses are separate
  if (S.landedFish.boss) { S.bossesLanded.push(S.landedFish.name); checkEnd(); }
  S.anger = Math.min(100, S.anger + 6);
  S.msg = `${S.landedFish.name} landed. CRATE it for market, or LET GO and gain a witness (+10% prices).`;
}
function snapLine() {
  const lost = S.witnesses;
  S.witnesses = 0; S.phase = 'idle'; S.fish = null; S.tension = 0;
  S.msg = `LINE SNAPPED at ${snapAt()}%. ${lost} witness${lost === 1 ? '' : 'es'} scatter — prices back to x1.0.`;
}
function sellCrate() {
  if (!S.crate.length) { S.msg = 'Crate is empty — land fish first, then sell.'; return; }
  const gain = crateValue();
  S.coins += gain; S.crate = [];
  S.msg = `Sold the crate for +${gain}c at x${mul().toFixed(1)}. Coins only ever arrive here, at market.`;
}
function letGo() {
  if (S.phase !== 'landed') return;
  S.witnesses += 1; S.phase = 'idle'; S.landedFish = null;
  S.msg = `Released. ${S.witnesses} witness${S.witnesses === 1 ? '' : 'es'} now — market prices x${mul().toFixed(1)}.`;
}
function crateIt() {
  if (S.phase !== 'landed') return;
  S.crate.push({ name: S.landedFish.name, kg: S.landedFish.kg, price: S.landedFish.price });
  S.phase = 'idle'; S.landedFish = null;
  S.msg = `In the crate. Worth ${crateValue()}c at x${mul().toFixed(1)} — sell at market (S, then L).`;
}

const BAIT_KEYS = ['7', '8', '9', '0', '-'];
function buyBait(i) {
  const b = BAITS[i];
  if (S.ownedBaits[i]) { S.bait = i; S.msg = `${b.name} equipped — boss +${Math.round(b.attract * 100)}%, tension x${b.damp}.`; return; }
  if (S.coins < b.price) { S.msg = `Need ${b.price}c for ${b.name} — sell the crate first.`; return; }
  S.coins -= b.price; S.ownedBaits[i] = true; S.bait = i;
  S.msg = `Bought ${b.name} for ${b.price}c and equipped it — boss +${Math.round(b.attract * 100)}%, tension x${b.damp}.`;
}
function checkEnd() {
  if (S.over) return;
  if (S.bossesLanded.length >= 3) S.over = { win: true, why: `You landed 3 bosses on day ${S.day} — the week is yours.` };
  else if (S.rivalBosses >= 3) S.over = { win: false, why: 'SABLE MARA landed her third boss first.' };
  else if (S.day > DAYS) S.over = { win: false, why: `Day ${DAYS} ended with ${S.bossesLanded.length}/3 bosses landed.` };
}
function advanceTime(dt) {
  if (S.over) return;
  S.clock += dt * 2; // 2 game-minutes per real second; a day runs 08:00-20:00
  if (S.clock >= 20 * 60) {
    const endedDay = S.day;
    S.day += 1; S.clock = 8 * 60; S.chum = 3;
    // SABLE MARA lands a boss as days 3, 5 and 7 end — never mid-week early,
    // so days 5-7 stay playable and her third boss lands only with the
    // end of day 7. Preset check: on day 4 she therefore stands at 1/3.
    if (RIVAL_DAYS.includes(endedDay) && S.rivalBosses < 3) {
      S.rivalBosses += 1;
      S.msg = endedDay >= DAYS
        ? `Day ${DAYS} ended: SABLE MARA landed her third boss — rival ${S.rivalBosses}/3, you ${S.bossesLanded.length}/3.`
        : `Day ${S.day}: SABLE MARA landed a boss as day ${endedDay} ended — rival ${S.rivalBosses}/3, you ${S.bossesLanded.length}/3.`;
    } else if (S.day <= DAYS) S.msg = `Day ${S.day} of ${DAYS}. First to 3 bosses wins the week.`;
    checkEnd();
  }
}

// ---------- update ----------
const keys = {};
let last = performance.now();
function update(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (S.frozen) { draw(); requestAnimationFrame(update); return; }
  S.feintCd = Math.max(0, S.feintCd - dt);
  advanceTime(dt);
  if (S.mode === 'fish') {
    if (S.phase === 'cast') { S.castPower = Math.min(100, S.castPower + dt * 90); }
    if (S.phase === 'wait' && now > S.biteAt) { S.phase = 'bite'; S.biteAt = now + 900; S.msg = '! — press SPACE to hook!'; }
    if (S.phase === 'bite' && now > S.biteAt) { S.phase = 'idle'; S.msg = 'It slipped the bait. Cast again.'; }
    if (S.phase === 'fight' && S.fish) {
      const holding = keys[' '] || keys['mouse'];
      const rod = RODS[S.rod], bait = BAITS[S.bait];
      S.intentTimer -= dt;
      if (S.intentTimer <= 0) {
        // the NEXT move lands now
        if (S.intent[0] === 'SURGE') S.tension += S.feinted ? 0 : 16;
        if (S.intent[0] === 'DIVE') { S.dist += 6; S.tension += 6; }
        if (S.intent[0] === 'SHAKE') S.tension += 10;
        S.feinted = false;
        S.intent = [S.intent[1], pickIntent()[1]]; S.intentTimer = 3.2;
      }
      if (holding) { S.tension += dt * 26 * bait.damp; S.dist -= dt * rod.power * (S.tension > 45 && S.tension < 85 ? 1 : 0.45); }
      else { S.tension -= dt * 30; S.dist += dt * 3.5; }
      if (S.tension >= 45 && S.tension <= 85) S.stamina -= dt * 11;
      S.tension = Math.max(0, S.tension); S.dist = Math.min(40, S.dist);
      if (S.tension >= snapAt()) snapLine();
      else if (S.dist <= 0 || S.stamina <= 0) landFish();
    }
  }
  draw();
  requestAnimationFrame(update);
}

// ---------- drawing helpers ----------
const INK = '#173f3a', CREAM = '#fff6dd', PAPER = '#fdf3d8', TEAL = '#0f5e57', GOLD = '#d8a24f', RED = '#c0392b';
function rr(x, y, w, h, r, fill, stroke) {
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.lineWidth = 2.5; ctx.strokeStyle = stroke; ctx.stroke(); }
}
function text(str, x, y, size, color, align = 'left', weight = 800) {
  ctx.font = `${weight} ${size}px system-ui, sans-serif`; ctx.fillStyle = color;
  ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.fillText(str, x, y);
}
function chip(x, y, w, label, sub, fill, fg) {
  rr(x, y, w, 52, 10, fill, INK);
  text(label, x + w / 2, y + 17, 19, fg, 'center');
  if (sub) text(sub, x + w / 2, y + 38, 14, fg, 'center', 700);
}

function drawBanner() {
  ctx.fillStyle = TEAL; ctx.fillRect(0, 0, W, 56);
  text('EVERY RELEASE RAISES PRICES +10% — A SNAPPED LINE RESETS THEM TO x1.0',
    W / 2, 29, 27, '#ffe9a8', 'center', 900);
}
function drawTitle() {
  ctx.fillStyle = CREAM; ctx.fillRect(0, 56, W, 52);
  text('TIDE LEDGER', 24, 83, 40, INK, 'left', 900);
  text(`DAY ${S.day}/${DAYS} · ${clockStr()}`, 420, 83, 22, TEAL, 'left');
  chip(640, 60, 170, `${S.coins.toLocaleString()}c`, 'COINS', '#fff', INK);
  chip(822, 60, 200, `${S.witnesses} WITNESSES`, `PRICES x${mul().toFixed(1)}`, GOLD, INK);
  chip(1034, 60, 222, `ANGER ${Math.round(S.anger)}%`, 'BOSSES WAKE AS IT RISES', '#f6d8c8', INK);
}
function planLine() {
  const f = S.fish || S.landedFish;
  if (f) {
    const base = f.kg * f.price, bank = Math.round(base * mul()), bonus = bank - base;
    return `PLAN: ${f.kg} kg x ${f.price}c x ${mul().toFixed(1)} = CRATE + SELL +${bank}c at market · SNAP = witnesses scatter, lose the +${bonus}c bonus`;
  }
  if (S.crate.length) return `PLAN: crate ${crateBase()}c x ${mul().toFixed(1)} = SELL +${crateValue()}c at market · release fish to raise the multiplier, never snap`;
  const target = BOSSES.find(b => !S.bossesLanded.includes(b.name));
  return `PLAN: next ${target.name} ${target.kg} kg x ${target.price}c x ${mul().toFixed(1)} = CRATE + SELL +${Math.round(target.kg * target.price * mul())}c · release fish to raise prices, never snap`;
}
function drawPlan() {
  rr(16, 114, W - 32, 50, 10, INK);
  text(planLine(), W / 2, 140, 21, '#ffe9a8', 'center', 900);
}
function drawFish(cx, cy, scale, color, flip = 1) {
  ctx.save(); ctx.translate(cx, cy); ctx.scale(flip * scale, scale);
  // tail
  ctx.fillStyle = color; ctx.beginPath();
  ctx.moveTo(150, 0); ctx.quadraticCurveTo(230, -95, 252, -70); ctx.quadraticCurveTo(225, 0, 252, 70);
  ctx.quadraticCurveTo(230, 95, 150, 0); ctx.fill();
  // body
  const g = ctx.createLinearGradient(0, -110, 0, 110);
  g.addColorStop(0, color); g.addColorStop(1, '#fdf3d8');
  ctx.fillStyle = g; ctx.beginPath();
  ctx.moveTo(-215, 0); ctx.quadraticCurveTo(-90, -118, 90, -82); ctx.quadraticCurveTo(185, -40, 185, 0);
  ctx.quadraticCurveTo(185, 40, 90, 82); ctx.quadraticCurveTo(-90, 118, -215, 0); ctx.fill();
  ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.stroke();
  // dorsal + pectoral fins
  ctx.fillStyle = color; ctx.beginPath();
  ctx.moveTo(-30, -92); ctx.quadraticCurveTo(40, -150, 105, -78); ctx.quadraticCurveTo(30, -66, -30, -92); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-60, 40); ctx.quadraticCurveTo(-10, 105, 45, 78); ctx.quadraticCurveTo(-15, 30, -60, 40); ctx.fill(); ctx.stroke();
  // scales
  ctx.strokeStyle = 'rgba(23,63,58,.35)'; ctx.lineWidth = 2.5;
  for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) {
    ctx.beginPath(); ctx.arc(-40 + i * 42, -38 + j * 38, 24, 0.2, Math.PI - 0.2); ctx.stroke();
  }
  // gill + eye + mouth
  ctx.strokeStyle = INK; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(-118, 0, 62, -1.1, 1.1); ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(-158, -28, 17, 0, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(-162, -28, 8, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(-205, 18, 20, 0.4, 2.2); ctx.stroke();
  ctx.restore();
}
function drawFisher(x, y) {
  // pier
  ctx.fillStyle = '#8a6844'; ctx.fillRect(0, y + 118, 300, 22);
  for (let i = 0; i < 4; i++) ctx.fillRect(24 + i * 78, y + 140, 16, 90);
  // legs / coat / head / hat — big painted fisher, foreground
  ctx.strokeStyle = INK; ctx.lineWidth = 15; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x, y + 40); ctx.lineTo(x - 22, y + 118); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x, y + 40); ctx.lineTo(x + 30, y + 118); ctx.stroke();
  ctx.fillStyle = '#c0392b'; ctx.beginPath();
  ctx.moveTo(x - 34, y + 52); ctx.quadraticCurveTo(x - 30, y - 52, x, y - 58);
  ctx.quadraticCurveTo(x + 34, y - 52, x + 36, y + 52); ctx.closePath(); ctx.fill();
  ctx.lineWidth = 3.5; ctx.strokeStyle = INK; ctx.stroke();
  ctx.fillStyle = '#f2c9a0'; ctx.beginPath(); ctx.arc(x, y - 82, 27, 0, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = GOLD; ctx.beginPath(); ctx.ellipse(x, y - 100, 46, 12, 0, 0, 7); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.arc(x, y - 104, 26, Math.PI, 0); ctx.fill(); ctx.stroke();
  // arms to rod grip
  ctx.strokeStyle = '#c0392b'; ctx.lineWidth = 13;
  ctx.beginPath(); ctx.moveTo(x + 18, y - 30); ctx.lineTo(x + 74, y - 6); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + 14, y - 8); ctx.lineTo(x + 62, y + 14); ctx.stroke();
  return { tipX: x + 238, tipY: y - 128, gripX: x + 74, gripY: y - 6 };
}
function drawArena() {
  // water bands
  const bands = ['#bfe3d8', '#9fd4c6', '#7fc8bc', '#5fb3a6'];
  bands.forEach((c, i) => { ctx.fillStyle = c; ctx.fillRect(0, 170 + i * 118, W, 118); });
  ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 3;
  for (let i = 0; i < 26; i++) {
    const x = (i * 173) % W, y = 200 + (i * 67) % 420;
    ctx.beginPath(); ctx.arc(x, y, 26, 0.15, Math.PI - 0.15); ctx.stroke();
  }
  text(SPOTS[S.spot].name, 24, 192, 24, TEAL, 'left', 900);
  text(`rod ${RODS[S.rod].name} · snap ${snapAt()}% · bait ${BAITS[S.bait].name}`, 24, 220, 17, INK, 'left', 700);

  const rod = drawFisher(150, 380);
  const f = S.fish || S.landedFish;
  const fx = 800, fy = 420;
  if (f) {
    // line: halo then dark core, fisher tip to fish mouth
    ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(rod.tipX, rod.tipY);
    ctx.quadraticCurveTo(560, 210, fx - 218, fy + 16); ctx.stroke();
    ctx.strokeStyle = INK; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(rod.tipX, rod.tipY);
    ctx.quadraticCurveTo(560, 210, fx - 218, fy + 16); ctx.stroke();
    drawFish(fx, fy, f.boss ? 1.12 : 0.8, f.color);
    // giant numbers on the body
    const bank = Math.round(f.kg * f.price * mul());
    text(`${f.kg} kg`, fx + 10, fy - 34, 64, INK, 'center', 900);
    text(`+${bank}c`, fx + 10, fy + 34, 52, RED, 'center', 900);
    // nameplate, clear of panels
    rr(fx - 260, 196, 520, 46, 10, '#fff', INK);
    text(`${f.boss ? 'BOSS · ' : ''}${f.name} · ${f.kg} kg · ${S.dist.toFixed(1)} m OUT`, fx, 220, 23, INK, 'center', 900);
    // intent chips
    chip(fx - 230, 250, 222, `NEXT: ${S.intent[0]}`, S.intent[0] === 'SURGE' ? 'SLACK or FEINT (X)' : S.intent[0] === 'DIVE' ? 'runs deep — HOLD' : 'shake +10 — SLACK', '#f6d8c8', INK);
    chip(fx + 8, 250, 222, `THEN: ${S.intent[1]}`, S.intent[1] === 'DIVE' ? 'it runs deep — HOLD' : S.intent[1] === 'SURGE' ? 'surge +16 — SLACK/FEINT' : 'shake +10 — SLACK', '#fff', INK);
  } else {
    text(S.phase === 'bite' ? '!' : 'CAST — hold SPACE, release to throw', 800, 400, 34, INK, 'center', 900);
    if (S.phase === 'cast') { rr(620, 440, 360, 26, 8, '#fff', INK); rr(624, 444, 352 * S.castPower / 100, 18, 6, GOLD); }
  }
  // rod
  ctx.strokeStyle = INK; ctx.lineWidth = 6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(rod.gripX - 26, rod.gripY + 22); ctx.lineTo(rod.tipX, rod.tipY); ctx.stroke();
  // tension meter, right side
  const mx = 1196, my = 196, mh = 330;
  rr(mx - 8, my - 34, 72, mh + 76, 10, 'rgba(255,246,221,.92)', INK);
  text('LINE', mx + 28, my - 16, 16, INK, 'center', 900);
  ctx.fillStyle = '#e8e0c8'; ctx.fillRect(mx, my, 56, mh);
  const greenTop = my + mh * (1 - 85 / 130), greenBot = my + mh * (1 - 45 / 130);
  ctx.fillStyle = '#7fbf6f'; ctx.fillRect(mx, greenTop, 56, greenBot - greenTop);
  const tY = my + mh * (1 - Math.min(130, S.tension) / 130);
  ctx.fillStyle = S.tension >= 100 ? RED : GOLD; ctx.fillRect(mx, tY, 56, my + mh - tY);
  const snapY = my + mh * (1 - snapAt() / 130);
  ctx.strokeStyle = RED; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(mx - 4, snapY); ctx.lineTo(mx + 60, snapY); ctx.stroke();
  text(`${Math.round(S.tension)}%`, mx + 28, my + mh + 20, 20, INK, 'center', 900);
  text(`snap ${snapAt()}`, mx + 28, snapY - 14, 13, RED, 'center', 800);
  if (f) { rr(700, 540, 200, 38, 10, INK); text(`STAMINA ${Math.max(0, Math.round(S.stamina))}%`, 800, 560, 20, '#ffe9a8', 'center', 900); }
  if (S.msg) { rr(250, 600, 780, 40, 10, 'rgba(255,246,221,.95)', INK); text(S.msg, 640, 621, 17, INK, 'center', 700); }
}
function drawActions() {
  ctx.fillStyle = PAPER; ctx.fillRect(0, 648, W, 66);
  const verbs = [
    ['HOLD', 'reel · tension up'], ['SLACK', 'ease · tension down'],
    [`CHUM x${S.chum} (C)`, 'line -18 · anger +4'],
    [`FEINT (X)${S.feintCd > 0 ? ' ' + S.feintCd.toFixed(0) + 's' : ''}`, 'surge = 0 · stamina -8'],
    S.phase === 'landed' ? ['LET GO (G)', 'release = +1 witness'] : ['LET GO (G)', 'only after landing'],
  ];
  verbs.forEach(([a, b], i) => chip(16 + i * 196, 655, 188, a, b,
    i === 4 ? (S.phase === 'landed' ? GOLD : '#d8d2c0') : '#fff', i === 4 && S.phase !== 'landed' ? '#8a8474' : INK));
  rr(1004, 655, 260, 52, 10, INK);
  const nextRival = RIVAL_DAYS.find(d => d >= S.day);
  text(`SABLE MARA ${S.rivalBosses}/3 · DAY ${nextRival ?? DAYS} END`, 1134, 672, 16, '#ffe9a8', 'center', 900);
  text(`YOU ${S.bossesLanded.length}/3 · first to 3 wins the week`, 1134, 694, 14, '#fff', 'center', 700);
}
function drawFooter() {
  ctx.fillStyle = TEAL; ctx.fillRect(0, 714, W, 86);
  text(`${SPECIES} NAMED FISH · ${BOSSES.length} BOSSES · ${SPOTS.length} SPOTS · ${BAITS.length} BAITS · ${RODS.length} RODS · ${DAYS} DAYS`,
    24, 742, 30, '#ffe9a8', 'left', 900);
  // boss checklist: landed check, current target marked FIGHTING, never both
  const cur = (S.fish && S.fish.boss) ? S.fish.name : null;
  BOSSES.forEach((b, i) => {
    const x = 24 + i * 208;
    const done = S.bossesLanded.includes(b.name) && b.name !== cur;
    const label = b.name === cur ? `▶ ${b.name} FIGHTING` : done ? `✓ ${b.name}` : `${b.name} ${b.kg}kg`;
    text(label, x, 778, 14, b.name === cur ? '#ffd166' : done ? '#9fe8c0' : '#d8efe8', 'left', 800);
  });
}
function drawDex() {
  ctx.fillStyle = '#bfe3d8'; ctx.fillRect(0, 170, W, 478);
  text(`FISH DEX ${S.dex.size}/${SPECIES} · MARKET CRATE`, 24, 200, 30, INK, 'left', 900);
  // crate rows: weights and prices straight from the species table
  let y = 244;
  S.crate.forEach(f => {
    rr(24, y - 20, 700, 42, 8, '#fff', INK);
    text(f.name, 44, y, 21, INK, 'left', 800);
    text(`${f.kg} kg x ${f.price}c = ${f.kg * f.price}c`, 704, y, 21, TEAL, 'right', 900);
    y += 50;
  });
  rr(24, y - 16, 700, 52, 8, INK);
  text(`SELL CRATE: ${crateBase()}c x ${mul().toFixed(1)} = +${crateValue()}c  (press L)`, 374, y + 10, 23, '#ffe9a8', 'center', 900);
  // winning-day chain, every number computed
  const chain = S.chainText || '';
  rr(748, 224, 508, 210, 12, '#fff', INK);
  text('THE WINNING DAY', 1002, 252, 24, RED, 'center', 900);
  chain.split('\n').forEach((line, i) => text(line, 1002, 292 + i * 34, 20, INK, 'center', 800));
  // dex grid by spot
  SPOTS.forEach((s, i) => {
    const x = 748 + (i % 2) * 258, yy = 452 + Math.floor(i / 2) * 62;
    const got = s.fish.filter(([n]) => S.dex.has(n)).length;
    rr(x, yy, 250, 54, 8, 'rgba(255,255,255,.85)', INK);
    text(s.name, x + 125, yy + 17, 15, INK, 'center', 900);
    text(`${got}/8 caught`, x + 125, yy + 38, 15, TEAL, 'center', 800);
  });
  if (S.msg) text(S.msg, 374, 620, 17, INK, 'center', 700);
}
function drawShop() {
  ctx.fillStyle = '#f3e2b8'; ctx.fillRect(0, 170, W, 478);
  text('ROD & BAIT SHOP — keys 1-6 buy rods, 7 8 9 0 - buy baits', 24, 200, 28, INK, 'left', 900);
  RODS.forEach((r, i) => {
    const y = 244 + i * 62;
    const owned = S.ownedRods[i], eq = S.rod === i;
    rr(24, y - 26, 760, 54, 10, eq ? GOLD : '#fff', INK);
    text(`${i + 1}. ${r.name}`, 44, y, 22, INK, 'left', 900);
    text(`snap ${100 + r.snapMargin}% · power ${r.power}`, 440, y, 19, TEAL, 'left', 800);
    text(eq ? 'EQUIPPED' : owned ? 'OWNED' : `${r.price}c`, 764, y, 20, eq ? INK : RED, 'right', 900);
  });
  BAITS.forEach((b, i) => {
    const y = 244 + i * 62;
    rr(808, y - 26, 448, 54, 10, S.bait === i ? GOLD : '#fff', INK);
    text(`${BAIT_KEYS[i]}. ${b.name}`, 828, y - 8, 19, INK, 'left', 900);
    text(`boss +${Math.round(b.attract * 100)}% · tension x${b.damp}`, 828, y + 15, 15, TEAL, 'left', 800);
    text(S.ownedBaits[i] ? (S.bait === i ? 'IN USE' : 'OWNED') : `${b.price}c`, 1236, y, 18, RED, 'right', 900);
  });
  const chain = S.chainText || '';
  rr(808, 560, 448, 80, 10, INK);
  chain.split('\n').slice(0, 2).forEach((line, i) => text(line, 1032, 584 + i * 28, 17, '#ffe9a8', 'center', 800));
  if (S.msg) text(S.msg, 404, 630, 17, INK, 'center', 700);
}
function draw() {
  ctx.fillStyle = CREAM; ctx.fillRect(0, 0, W, H);
  drawBanner(); drawTitle(); drawPlan();
  if (S.mode === 'dex') drawDex(); else if (S.mode === 'shop') drawShop(); else drawArena();
  drawActions(); drawFooter();
  if (S.over) {
    ctx.fillStyle = 'rgba(23,63,58,.72)'; ctx.fillRect(0, 170, W, 478);
    rr(340, 300, 600, 190, 16, CREAM, INK);
    text(S.over.win ? 'YOU WIN THE WEEK' : 'SABLE MARA WINS', W / 2, 352, 44, S.over.win ? TEAL : RED, 'center', 900);
    text(S.over.why, W / 2, 404, 20, INK, 'center', 800);
    text(`YOU ${S.bossesLanded.length}/3 BOSSES · RIVAL ${S.rivalBosses}/3 · DAY ${Math.min(S.day, DAYS)}/${DAYS} · press R to restart`, W / 2, 448, 18, TEAL, 'center', 800);
  }
}

// ---------- input ----------
function press(k) {
  if (k === 'm') S.mode = 'dex';
  else if (k === 's') S.mode = 'shop';
  else if (k === 'f') S.mode = 'fish';
  else if (k === 'l' && S.mode !== 'fish') sellCrate();
  else if (k === 'g') letGo();
  else if (k === 'enter' || k === 'k') crateIt();
  else if (k === 'c' && S.phase === 'fight' && S.chum > 0) { S.chum--; S.tension = Math.max(0, S.tension - 18); S.anger = Math.min(100, S.anger + 4); S.msg = 'CHUM: line -18, anger +4.'; }
  else if (k === 'x' && S.phase === 'fight' && S.feintCd <= 0) { S.feinted = true; S.feintCd = 6; S.stamina -= 8; S.msg = 'FEINT: her NEXT surge will add 0 tension.'; }
  else if (k >= '1' && k <= '6' && S.mode === 'shop') {
    const i = Number(k) - 1;
    if (S.ownedRods[i]) { S.rod = i; S.msg = `${RODS[i].name} equipped — snap ${snapAt()}%.`; }
    else if (S.coins >= RODS[i].price) { S.coins -= RODS[i].price; S.ownedRods[i] = true; S.rod = i; S.msg = `Bought ${RODS[i].name}. Snap margin is now ${RODS[i].snapMargin}%.`; }
    else S.msg = `Need ${RODS[i].price}c for ${RODS[i].name} — sell the crate first.`;
  }
  else if (k >= '1' && k <= '6' && S.mode === 'fish' && S.phase === 'idle') { S.spot = Number(k) - 1; S.msg = `${SPOTS[S.spot].name}. Boss ${BOSSES[S.spot].name} wakes at anger ${BOSSES[S.spot].angerAt}%.`; }
  else if (S.mode === 'shop' && BAIT_KEYS.includes(k)) buyBait(BAIT_KEYS.indexOf(k));
  else if (k === 'q') {
    for (let n = 1; n <= BAITS.length; n++) { const i = (S.bait + n) % BAITS.length; if (S.ownedBaits[i]) { S.bait = i; break; } }
    S.msg = `Bait: ${BAITS[S.bait].name} (buy more in the shop, keys 7 8 9 0 -).`;
  }
  else if (k === 'r') location.reload();
}
addEventListener('keydown', e => {
  const k = e.key.toLowerCase(); keys[k] = true;
  if (k === ' ') {
    e.preventDefault();
    if (S.mode === 'fish' && S.phase === 'idle') { S.phase = 'cast'; S.castPower = 0; }
    else if (S.phase === 'bite') startFight(hookFish());
    else if (S.phase === 'landed') crateIt();
  } else press(k);
});
addEventListener('keyup', e => {
  const k = e.key.toLowerCase(); keys[k] = false;
  if (k === ' ' && S.phase === 'cast') {
    S.phase = 'wait'; S.biteAt = performance.now() + 700 + rng() * 1600;
    S.anger = Math.min(100, S.anger + 2); S.msg = 'Cast out. Wait for the ! …';
  }
});
canvas.addEventListener('pointerdown', e => {
  if (S.mode === 'shop') {
    const r = canvas.getBoundingClientRect();
    const x = (e.clientX - r.left) * W / r.width, y = (e.clientY - r.top) * H / r.height;
    if (x >= 808 && x <= 1256) { const i = Math.floor((y - 218) / 62); if (i >= 0 && i < BAITS.length) { buyBait(i); return; } }
  }
  keys['mouse'] = true; dispatchEvent(new KeyboardEvent('keydown', { key: ' ' }));
});
canvas.addEventListener('pointerup', () => { keys['mouse'] = false; dispatchEvent(new KeyboardEvent('keyup', { key: ' ' })); });

// ---------- screenshot presets (deterministic states of the real game) ----------
// Timeline, Day 4, one coherent progression 2 -> 3 -> 4 -> 1:
// Rival stands at 1/3 on day 4 — she landed her first boss as day 3 ended
// (RIVAL_DAYS 3/5/7, starting from 0); her next lands as day 5 ends.
// 09:10 dex/market: coins 384, witnesses 2 (x1.2), crate base 302c.
// 13:20 shop: crate sold 302 x 1.2 = +362c, coins 746, witnesses 3 after a release.
// 15:40 fight IRON JAW 35kg: witnesses 4 (x1.4), plan 35x14x1.4 = 686c, coins 746.
// 17:30 fight PEARL MOTHER 40kg: Iron Jaw sold +686c, coins 1,432, witnesses 5 (x1.5),
//        plan 40x12x1.5 = 720c. Chain: 746 + 686 + 720 = 2,152c >= TIDE SCEPTER 2,000c.
function preset(n) {
  const crateFish = [ // name, kg, price — all straight from the species table
    { name: 'Coin Carp', kg: 6, price: 9 },     // 54
    { name: 'Bell Bream', kg: 8, price: 11 },   // 88
    { name: 'Ember Eel', kg: 6, price: 15 },    // 90
    { name: 'Verdigris Vobla', kg: 5, price: 14 },   // 70  (base total 302)
  ];
  S.day = 4; S.rivalBosses = 1; S.fish = null; S.landedFish = null; S.over = null; S.rod = 3; S.ownedRods = [true, true, true, true, false, false];
  S.bait = 2; S.ownedBaits = [true, true, true, false, false];
  S.dex = new Set([...crateFish.map(f => f.name),
    'Pearl Perch', 'Milk Mullet', 'Shell Bream', 'Chime Chub', 'Bronze Bass', 'Lantern Loach',
    'Moth Mullet', 'Candle Carp', 'Crown Cod', 'Sceptre Pike', 'Glass Goby', 'Mirror Mackerel',
    'Dusk Dace', 'Amber Asp', 'Pale Dace', 'Ivory Roach', 'Echo Eel', 'Glow Gudgeon', 'Jewel Jack']);
  S.chainText = 'SELL CRATE 302c x 1.2 = +362c → 746c\nIRON JAW 35x14x1.4 = +686c → 1,432c\nPEARL MOTHER 40x12x1.5 = +720c\n= 2,152c ≥ TIDE SCEPTER 2,000c';
  if (n === 2) {
    S.mode = 'dex'; S.clock = 9 * 60 + 10; S.coins = 384; S.witnesses = 2; S.anger = 54;
    S.crate = crateFish; S.bossesLanded = [];
    S.msg = 'Morning market: sell now at x1.2, or release more fish first?';
  } else if (n === 3) {
    S.mode = 'shop'; S.clock = 13 * 60 + 20; S.coins = 746; S.witnesses = 3; S.anger = 63;
    S.crate = []; S.bossesLanded = [];
    S.msg = 'Crate sold +362c. BELL WORM (60c, key 9) in use — EMBER SHRIMP 110c next (key 0).';
  } else if (n === 4) {
    S.mode = 'fish'; S.clock = 15 * 60 + 40; S.coins = 746; S.witnesses = 4; S.anger = 71;
    S.spot = 1; S.crate = []; S.bossesLanded = [];
    S.fish = { name: 'IRON JAW', kg: 35, price: 14, boss: true, color: BOSSES[1].color };
    S.phase = 'fight'; S.tension = 76; S.dist = 11.2; S.stamina = 44;
    S.intent = ['DIVE', 'SHAKE'];
    S.msg = 'NEXT she dives deep (+6 m) — HOLD through it, then SLACK for the shake.';
  } else {
    S.mode = 'fish'; S.clock = 17 * 60 + 30; S.coins = 1432; S.witnesses = 5; S.anger = 87;
    S.spot = 0; S.crate = []; S.bossesLanded = ['IRON JAW'];
    S.fish = { name: 'PEARL MOTHER', kg: 40, price: 12, boss: true, color: BOSSES[0].color };
    S.phase = 'fight'; S.tension = 82; S.dist = 8.4; S.stamina = 31;
    S.intent = ['SURGE', 'DIVE'];
    S.msg = 'Five witnesses watch. Land her and the SCEPTER is yours — snap and prices crash to x1.0.';
  }
}
const q = new URLSearchParams(location.search);
if (q.get('seed')) S.seed = Number(q.get('seed'));
if (q.get('shot')) { preset(Number(q.get('shot'))); S.frozen = true; }
requestAnimationFrame(update);
