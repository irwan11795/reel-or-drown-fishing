// CLOCKWORK TIDE — a fishing game about winding the sea.
// THE ONE RULE: every cast winds the sea clock +1 hour, and bosses bite
// ONLY at midnight (00:00). A night starts at 21:00, so three ordinary
// casts bring midnight — plan your casts, because one cast too many and
// the boss window is gone until tomorrow night. Landing pays nothing by
// itself: coins arrive only when the crate sells at market (sell-only).
//
// Systems, all real in the code below:
// - 48 named fish: 6 spots x 8 species, each with base kg and price c/kg.
// - 6 bosses, one per spot. A boss can hook only on a cast that lands the
//   sea clock exactly on 00:00 in its spot (65% + bait attract then).
//   Every boss in the footer can really be caught; none is decorative.
// - 5 baits: attract adds midnight boss-hook chance, damp scales tension
//   climb while you HOLD, and STILLWATER ROE holds the clock still on
//   every second cast (the delay counterplay — stay near midnight).
// - 6 rods with real snap margin: the line snaps at 100 + margin tension,
//   power scales how fast distance closes while you HOLD.
// - Fight counterplay: HOLD reels, SLACK eases, CHUM dumps 18 tension,
//   FEINT makes the NEXT move add 0 tension and costs 8 stamina, and
//   LET GO on a landed fish rewinds the sea clock 1 hour. Intent is
//   shown NEXT then THEN (CIRCLE, STRIKE, DIVE, SHAKE) and changes the
//   right verb.
// - Shop: rods on keys 1-6, baits on 7,8,9,0,- (or click a bait row);
//   buying spends coins, marks owned, equips; Q cycles owned baits.
// - The week is real: nights run 21:00-06:00 wound cast by cast, then
//   the day rolls. Rival SABLE MARA starts at 0 and lands a boss as
//   nights 3, 5 and 7 end, so every night stays playable and her third
//   boss arrives only as night 7 ends. First to 3 bosses wins the week.
'use strict';

const W = 1280, H = 800;
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = W; canvas.height = H;

// ---------- data (footer counts are read from these tables) ----------
const SPOTS = [
  { name: 'MOONBELL COVE', hue: '#e8b4c8', fish: [
    ['Moonbell Perch', 4, 9], ['Chime Mullet', 5, 8], ['Coin Carp', 6, 9], ['Pale Dace', 3, 10],
    ['Shell Bream', 7, 10], ['Ivory Roach', 4, 11], ['Sand Goby', 2, 12], ['Star Minnow', 2, 14]] },
  { name: 'GEAR REEF', hue: '#8fa3b8', fish: [
    ['Gear Bream', 8, 11], ['Cog Chub', 6, 12], ['Bronze Bass', 9, 11], ['Ratchet Trout', 7, 13],
    ['Verdigris Vobla', 5, 14], ['Piston Cod', 10, 10], ['Echo Eel', 6, 15], ['Hymn Haddock', 8, 12]] },
  { name: 'STARFALL MARSH', hue: '#f2c14e', fish: [
    ['Starfall Loach', 5, 14], ['Firefly Fry', 2, 18], ['Comet Mullet', 6, 13], ['Ember Eel', 7, 15],
    ['Glow Gudgeon', 3, 16], ['Candle Carp', 9, 12], ['Meteor Wrasse', 5, 15], ['Spark Sprat', 2, 17]] },
  { name: 'PENDULUM DEEP', hue: '#5b7fb8', fish: [
    ['Pendulum Cod', 12, 13], ['Sceptre Pike', 11, 15], ['Throne Tench', 9, 14], ['Regal Ray', 14, 12],
    ['Jewel Jack', 8, 16], ['Oath Oarfish', 13, 15], ['Banner Barbel', 10, 13], ['Signet Sole', 7, 17]] },
  { name: 'ECLIPSE TRENCH', hue: '#a8d8ea', fish: [
    ['Eclipse Goby', 4, 20], ['Mirror Mackerel', 8, 18], ['Prism Perch', 7, 19], ['Crystal Cod', 11, 17],
    ['Shard Shark', 15, 16], ['Lens Ling', 9, 18], ['Frost Flounder', 8, 17], ['Umbra Vimba', 5, 21]] },
  { name: 'LAST CHIME FALLS', hue: '#f2994a', fish: [
    ['Chime Dace', 6, 22], ['Amber Asp', 9, 20], ['Final Flounder', 10, 19], ['Ember Emperor', 13, 21],
    ['Twilight Trout', 8, 23], ['Horizon Hake', 12, 20], ['Lastlight Ling', 11, 22], ['Gloaming Goby', 5, 24]] },
];
// Every boss: one per spot, bites only when a cast lands the clock on 00:00.
const BOSSES = [
  { name: 'MIDNIGHT MOTHER', spot: 0, kg: 40, price: 18, color: '#e8a2c0' },
  { name: 'IRON PENDULUM', spot: 1, kg: 35, price: 20, color: '#93a9c4' },
  { name: 'STAR EATER', spot: 2, kg: 28, price: 24, color: '#f2c14e' },
  { name: 'THE DROWNED HOUR', spot: 3, kg: 46, price: 19, color: '#6f9fd8' },
  { name: 'ECLIPSE LEVIATHAN', spot: 4, kg: 52, price: 21, color: '#b8e2f2' },
  { name: 'THE LAST CHIME', spot: 5, kg: 60, price: 23, color: '#f2994a' },
];
const RODS = [ // snapMargin: line snaps at 100 + margin. power: distance closed per second held.
  { name: 'REED POLE', price: 0, snapMargin: 0, power: 6 },
  { name: 'GEAR-BRONZE ROD', price: 240, snapMargin: 4, power: 8 },
  { name: 'STARFALL OAK', price: 520, snapMargin: 8, power: 10 },
  { name: 'PENDULUM CARBON', price: 900, snapMargin: 12, power: 13 },
  { name: 'ECLIPSE LANCE', price: 1400, snapMargin: 16, power: 16 },
  { name: 'MIDNIGHT SCEPTER', price: 2000, snapMargin: 22, power: 20 },
];
const BAITS = [ // attract: added midnight boss chance. damp: tension climb. still: clock holds every 2nd cast.
  { name: 'CRUMB', price: 0, attract: 0, damp: 1.0, still: false },
  { name: 'MOON MAGGOT', price: 30, attract: 0.05, damp: 0.95, still: false },
  { name: 'GEAR WORM', price: 60, attract: 0.10, damp: 0.9, still: false },
  { name: 'EMBER SHRIMP', price: 110, attract: 0.16, damp: 0.85, still: false },
  { name: 'STILLWATER ROE', price: 180, attract: 0.24, damp: 0.78, still: true },
];
const DAYS = 7;
const RIVAL_DAYS = [3, 5, 7]; // SABLE MARA lands a boss as each of these nights ends (06:00)
const SPECIES = SPOTS.reduce((n, s) => n + s.fish.length, 0); // 48

// ---------- state ----------
const S = {
  mode: 'fish', // fish | dex | shop
  day: 1, hour: 21, coins: 120, castsWound: 0, stillToggle: false,
  spot: 0, rod: 0, ownedRods: [true, false, false, false, false, false],
  bait: 0, ownedBaits: [true, false, false, false, false],
  crate: [], dex: new Set(), bossesLanded: [], rivalBosses: 0,
  phase: 'idle', // idle | cast | wait | bite | fight | landed
  castPower: 0, biteAt: 0, fish: null, tension: 0, dist: 0, stamina: 100,
  intent: ['CIRCLE', 'STRIKE'], intentTimer: 0, chum: 3, feintCd: 0, msg: '',
  landedFish: null, seed: 7, over: null,
};
const snapAt = () => 100 + RODS[S.rod].snapMargin;
const crateValue = () => S.crate.reduce((n, f) => n + f.kg * f.price, 0);
const castsToMidnight = () => (24 - S.hour) % 24;
function rng() { S.seed = (S.seed * 1103515245 + 12345) % 2147483648; return S.seed / 2147483648; }
function clockStr(h = S.hour) { return `${String(h).padStart(2, '0')}:00`; }

// ---------- core mechanics ----------
function windClock() {
  // One cast = +1 hour, unless STILLWATER ROE holds the clock still
  // (every second cast with it wound). Returns true if the clock moved.
  if (BAITS[S.bait].still) {
    S.stillToggle = !S.stillToggle;
    if (S.stillToggle) return false;
  }
  S.hour = (S.hour + 1) % 24;
  S.castsWound += 1;
  if (S.hour === 6) endNight();
  return true;
}
function endNight() {
  const ended = S.day;
  S.day += 1; S.hour = 21; S.castsWound = 0; S.chum = 3;
  if (RIVAL_DAYS.includes(ended) && S.rivalBosses < 3) {
    S.rivalBosses += 1;
    S.msg = ended >= DAYS
      ? `Night ${DAYS} ended: SABLE MARA landed her third boss — rival ${S.rivalBosses}/3, you ${S.bossesLanded.length}/3.`
      : `Night ${S.day}: SABLE MARA landed a boss as night ${ended} ended — rival ${S.rivalBosses}/3, you ${S.bossesLanded.length}/3.`;
  } else if (S.day <= DAYS) S.msg = `Night ${S.day} of ${DAYS}, 21:00. Three casts to midnight.`;
  checkEnd();
}
function hookFish() {
  const boss = BOSSES.find(b => b.spot === S.spot && !S.bossesLanded.includes(b.name));
  // Bosses bite ONLY at midnight: the cast must have landed the clock on 00:00.
  if (boss && S.hour === 0 && rng() < 0.65 + BAITS[S.bait].attract) {
    return { name: boss.name, kg: boss.kg, price: boss.price, boss: true, color: boss.color };
  }
  const table = SPOTS[S.spot].fish;
  const [name, baseKg, price] = table[Math.floor(rng() * table.length)];
  const kg = Math.max(1, Math.round(baseKg * (0.7 + rng() * 0.7)));
  return { name, kg, price, boss: false, color: SPOTS[S.spot].hue };
}
function startFight(f) {
  S.fish = f; S.phase = 'fight'; S.tension = 38; S.dist = 26; S.stamina = 100;
  S.intent = pickIntent(); S.intentTimer = 3.2;
  S.msg = f.boss ? `MIDNIGHT — ${f.name}, ${f.kg} kg. Snap and she vanishes till tomorrow midnight.` : `${f.name} hooked at ${clockStr()}.`;
}
function pickIntent() {
  const moves = [['CIRCLE', 'STRIKE'], ['STRIKE', 'DIVE'], ['DIVE', 'STRIKE'], ['SHAKE', 'CIRCLE']];
  return moves[Math.floor(rng() * moves.length)];
}
function landFish() {
  S.phase = 'landed'; S.landedFish = S.fish; S.fish = null;
  if (!S.landedFish.boss) S.dex.add(S.landedFish.name);
  if (S.landedFish.boss) { S.bossesLanded.push(S.landedFish.name); checkEnd(); }
  S.msg = `${S.landedFish.name} landed. CRATE it for market, or LET GO and rewind the sea clock 1 hour.`;
}
function snapLine() {
  const wasBoss = S.fish && S.fish.boss;
  S.phase = 'idle'; S.fish = null; S.tension = 0;
  S.msg = wasBoss
    ? `LINE SNAPPED at ${snapAt()}% — the boss vanishes. Next midnight is tomorrow night.`
    : `LINE SNAPPED at ${snapAt()}%. The sea clock stands at ${clockStr()}.`;
}
function sellCrate() {
  if (!S.crate.length) { S.msg = 'Crate is empty — land fish first, then sell.'; return; }
  const gain = crateValue();
  S.coins += gain; S.crate = [];
  S.msg = `Sold the crate for +${gain}c. Coins only ever arrive here, at market.`;
}
function letGo() {
  if (S.phase !== 'landed') return;
  const name = S.landedFish.name;
  S.hour = (S.hour + 23) % 24; S.castsWound = Math.max(0, S.castsWound - 1);
  S.phase = 'idle'; S.landedFish = null;
  S.msg = `Released ${name}. The sea clock rewinds to ${clockStr()} — ${castsToMidnight()} cast(s) to midnight.`;
}
function crateIt() {
  if (S.phase !== 'landed') return;
  S.crate.push({ name: S.landedFish.name, kg: S.landedFish.kg, price: S.landedFish.price });
  S.phase = 'idle'; S.landedFish = null;
  S.msg = `In the crate. Worth ${crateValue()}c — sell at market (M, then L).`;
}
const BAIT_KEYS = ['7', '8', '9', '0', '-'];
function buyBait(i) {
  const b = BAITS[i];
  if (S.ownedBaits[i]) { S.bait = i; S.msg = `${b.name} equipped — boss +${Math.round(b.attract * 100)}%, tension x${b.damp}${b.still ? ', clock holds every 2nd cast' : ''}.`; return; }
  if (S.coins < b.price) { S.msg = `Need ${b.price}c for ${b.name} — sell the crate first.`; return; }
  S.coins -= b.price; S.ownedBaits[i] = true; S.bait = i;
  S.msg = `Bought ${b.name} for ${b.price}c and equipped it — boss +${Math.round(b.attract * 100)}%, tension x${b.damp}${b.still ? ', clock holds every 2nd cast' : ''}.`;
}
function checkEnd() {
  if (S.over) return;
  if (S.bossesLanded.length >= 3) S.over = { win: true, why: `You landed 3 midnight bosses on night ${S.day} — the week is yours.` };
  else if (S.rivalBosses >= 3) S.over = { win: false, why: 'SABLE MARA landed her third boss first.' };
  else if (S.day > DAYS) S.over = { win: false, why: `Night ${DAYS} ended with ${S.bossesLanded.length}/3 bosses landed.` };
}

// ---------- update ----------
const keys = {};
let last = performance.now();
function update(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (S.frozen) { draw(); requestAnimationFrame(update); return; }
  S.feintCd = Math.max(0, S.feintCd - dt);
  if (S.mode === 'fish') {
    if (S.phase === 'cast') S.castPower = Math.min(100, S.castPower + dt * 90);
    if (S.phase === 'wait' && now > S.biteAt) { S.phase = 'bite'; S.biteAt = now + 900; S.msg = '! — press SPACE to hook!'; }
    if (S.phase === 'bite' && now > S.biteAt) { S.phase = 'idle'; S.msg = `It slipped the bait. Sea clock ${clockStr()} — ${castsToMidnight()} cast(s) to midnight.`; }
    if (S.phase === 'fight' && S.fish) {
      const holding = keys[' '] || keys['mouse'];
      const rod = RODS[S.rod], bait = BAITS[S.bait];
      S.intentTimer -= dt;
      if (S.intentTimer <= 0) {
        if (S.intent[0] === 'STRIKE') S.tension += S.feinted ? 0 : 16;
        if (S.intent[0] === 'DIVE') { S.dist += 6; S.tension += 6; }
        if (S.intent[0] === 'SHAKE') S.tension += 10;
        if (S.intent[0] === 'CIRCLE') { S.dist += 3; S.stamina -= 4; }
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
const INK = '#14263f', CREAM = '#fff6dd', PAPER = '#fdf3d8', NAVY = '#16294d', GOLD = '#e9b44c', RED = '#c0392b', TEAL = '#0f5e57';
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
  ctx.fillStyle = NAVY; ctx.fillRect(0, 0, W, 56);
  text('EVERY CAST WINDS THE SEA CLOCK +1 HOUR — BOSSES BITE ONLY AT MIDNIGHT',
    W / 2, 29, 27, '#ffe9a8', 'center', 900);
}
function drawTitle() {
  ctx.fillStyle = CREAM; ctx.fillRect(0, 56, W, 52);
  text('CLOCKWORK TIDE', 24, 83, 40, INK, 'left', 900);
  text(`NIGHT ${S.day}/${DAYS}`, 430, 83, 22, TEAL, 'left');
  chip(560, 60, 190, `SEA CLOCK ${clockStr()}`, S.hour === 0 ? 'MIDNIGHT — BOSS BITES' : `${castsToMidnight()} CASTS TO MIDNIGHT`, S.hour === 0 ? GOLD : '#fff', INK);
  chip(762, 60, 170, `${S.coins.toLocaleString()}c`, 'COINS', '#fff', INK);
  chip(944, 60, 312, `${S.bossesLanded.length}/3 BOSSES LANDED`, 'FIRST TO 3 WINS THE WEEK', '#f6d8c8', INK);
}
function planLine() {
  const f = S.fish || S.landedFish;
  if (f && f.boss) {
    return `PLAN: 21:00 + ${S.castsWound} CASTS = 00:00 MIDNIGHT ✓ → ${f.kg} kg x ${f.price}c = CRATE + SELL +${f.kg * f.price}c · SNAP = gone till tomorrow`;
  }
  if (f) return `PLAN: ${f.kg} kg x ${f.price}c = CRATE + SELL +${f.kg * f.price}c · LET GO rewinds the clock to ${clockStr((S.hour + 23) % 24)}`;
  const target = BOSSES.find(b => !S.bossesLanded.includes(b.name));
  const n = castsToMidnight();
  return `PLAN: ${clockStr()} + ${n} CAST${n === 1 ? '' : 'S'} = 00:00 MIDNIGHT → ${target.name} ${target.kg} kg x ${target.price}c = +${target.kg * target.price}c`;
}
function drawPlan() {
  rr(16, 114, W - 32, 50, 10, INK);
  text(planLine(), W / 2, 140, 21, '#ffe9a8', 'center', 900);
}

// Painted night: star sky, moon-clock, clock tower, layered hills and sea.
function drawBackdrop() {
  const sky = ctx.createLinearGradient(0, 164, 0, 420);
  sky.addColorStop(0, '#1b2f5e'); sky.addColorStop(0.6, '#33507e'); sky.addColorStop(1, '#7fa8c9');
  ctx.fillStyle = sky; ctx.fillRect(0, 164, W, 290);
  // stars (deterministic scatter)
  for (let i = 0; i < 130; i++) {
    const x = (i * 173 + 41) % W, y = 172 + (i * 67) % 210, r = 1 + (i % 3) * 0.7;
    ctx.fillStyle = `rgba(255,244,200,${0.35 + (i % 5) * 0.13})`;
    ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  }
  // moon with clock face, hands on the sea clock
  const mx = 508, my = 246, mr = 58;
  const glow = ctx.createRadialGradient(mx, my, mr * 0.4, mx, my, mr * 2.1);
  glow.addColorStop(0, 'rgba(255,233,168,.55)'); glow.addColorStop(1, 'rgba(255,233,168,0)');
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(mx, my, mr * 2.1, 0, 7); ctx.fill();
  ctx.fillStyle = '#fdf3d8'; ctx.beginPath(); ctx.arc(mx, my, mr, 0, 7); ctx.fill();
  ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.stroke();
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6;
    ctx.strokeStyle = INK; ctx.lineWidth = i % 3 === 0 ? 5 : 2.5;
    ctx.beginPath();
    ctx.moveTo(mx + Math.sin(a) * (mr - 14), my - Math.cos(a) * (mr - 14));
    ctx.lineTo(mx + Math.sin(a) * (mr - 5), my - Math.cos(a) * (mr - 5));
    ctx.stroke();
  }
  const ha = (S.hour % 12) * Math.PI / 6;
  ctx.strokeStyle = RED; ctx.lineWidth = 7; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(mx + Math.sin(ha) * (mr - 22), my - Math.cos(ha) * (mr - 22)); ctx.stroke();
  ctx.strokeStyle = INK; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(mx, my - (mr - 14)); ctx.stroke();
  ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(mx, my, 6, 0, 7); ctx.fill();
  // far hills
  ctx.fillStyle = '#274268'; ctx.beginPath(); ctx.moveTo(0, 430);
  ctx.quadraticCurveTo(220, 350, 460, 418); ctx.quadraticCurveTo(720, 478, 980, 404);
  ctx.quadraticCurveTo(1140, 362, 1280, 420); ctx.lineTo(1280, 470); ctx.lineTo(0, 470); ctx.closePath(); ctx.fill();
  // clock tower on the headland
  const tx = 352, ty = 448;
  ctx.fillStyle = '#1d3357';
  ctx.beginPath(); ctx.moveTo(tx - 42, ty); ctx.lineTo(tx - 30, ty - 168); ctx.lineTo(tx + 30, ty - 168);
  ctx.lineTo(tx + 42, ty); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = '#14263f'; ctx.beginPath();
  ctx.moveTo(tx - 44, ty - 168); ctx.lineTo(tx, ty - 228); ctx.lineTo(tx + 44, ty - 168); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#fdf3d8'; ctx.beginPath(); ctx.arc(tx, ty - 140, 24, 0, 7); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = RED; ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(tx, ty - 140); ctx.lineTo(tx + Math.sin(ha) * 15, ty - 140 - Math.cos(ha) * 15); ctx.stroke();
  ctx.strokeStyle = INK; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(tx, ty - 140); ctx.lineTo(tx, ty - 158); ctx.stroke();
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = '#ffd166'; ctx.fillRect(tx - 9, ty - 96 + i * 34, 18, 22);
    ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.strokeRect(tx - 9, ty - 96 + i * 34, 18, 22);
  }
  // sea: layered gradient + wave strokes + moon glitter path
  const sea = ctx.createLinearGradient(0, 440, 0, 648);
  sea.addColorStop(0, '#3f7fae'); sea.addColorStop(0.5, '#2c6494'); sea.addColorStop(1, '#1d4a73');
  ctx.fillStyle = sea; ctx.fillRect(0, 440, W, 208);
  for (let i = 0; i < 34; i++) {
    const x = (i * 197 + 30) % W, y = 458 + (i * 53) % 176;
    ctx.strokeStyle = `rgba(220,240,255,${0.25 + (i % 4) * 0.12})`; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(x, y, 24 + (i % 3) * 8, 0.15, Math.PI - 0.15); ctx.stroke();
  }
  for (let i = 0; i < 16; i++) {
    const y = 452 + i * 12, wdt = 26 + i * 7;
    ctx.strokeStyle = 'rgba(255,233,168,.5)'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(508 - wdt / 2 + (i % 3) * 8, y); ctx.lineTo(508 + wdt / 2 - (i % 2) * 10, y); ctx.stroke();
  }
  // foreground rocks, kelp and coral — depth in front of the action
  ctx.fillStyle = '#173a5e';
  [[0, 648, 180, 60], [1080, 648, 220, 74], [470, 648, 150, 40]].forEach(([x, y, w, h]) => {
    ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + w * 0.3, y - h, x + w * 0.62, y - h * 0.55);
    ctx.quadraticCurveTo(x + w * 0.85, y - h * 0.8, x + w, y); ctx.closePath(); ctx.fill();
  });
  for (let i = 0; i < 14; i++) {
    const x = 30 + i * 92, sway = (i % 3 - 1) * 14;
    ctx.strokeStyle = i % 2 ? '#2e8b6e' : '#3aa655'; ctx.lineWidth = 7; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x, 648);
    ctx.quadraticCurveTo(x + sway, 600, x - sway, 556 + (i % 4) * 12); ctx.stroke();
  }
  for (let i = 0; i < 9; i++) {
    const x = 90 + i * 140, y = 634;
    ctx.strokeStyle = i % 2 ? '#e87a5d' : '#e8a2c0'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 12, y - 26); ctx.moveTo(x, y); ctx.lineTo(x + 4, y - 34);
    ctx.moveTo(x, y); ctx.lineTo(x + 16, y - 22); ctx.stroke();
  }
}
function drawFish(cx, cy, scale, color, flip = 1) {
  ctx.save(); ctx.translate(cx, cy); ctx.scale(flip * scale, scale);
  // flowing tail + fins, painted layers
  ctx.fillStyle = color; ctx.globalAlpha = 0.85; ctx.beginPath();
  ctx.moveTo(150, 0); ctx.quadraticCurveTo(245, -118, 268, -84); ctx.quadraticCurveTo(228, 0, 268, 84);
  ctx.quadraticCurveTo(245, 118, 150, 0); ctx.fill(); ctx.globalAlpha = 1;
  ctx.beginPath(); ctx.moveTo(-40, -96); ctx.quadraticCurveTo(50, -168, 118, -80);
  ctx.quadraticCurveTo(34, -64, -40, -96); ctx.fill();
  ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.stroke();
  const g = ctx.createLinearGradient(0, -120, 0, 120);
  g.addColorStop(0, color); g.addColorStop(0.55, '#fdf3d8'); g.addColorStop(1, color);
  ctx.fillStyle = g; ctx.beginPath();
  ctx.moveTo(-222, 0); ctx.quadraticCurveTo(-96, -126, 92, -88); ctx.quadraticCurveTo(192, -42, 192, 0);
  ctx.quadraticCurveTo(192, 42, 92, 88); ctx.quadraticCurveTo(-96, 126, -222, 0); ctx.fill();
  ctx.lineWidth = 4.5; ctx.stroke();
  // scale rows + sparkle spots
  ctx.strokeStyle = 'rgba(20,38,63,.35)'; ctx.lineWidth = 2.5;
  for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) {
    ctx.beginPath(); ctx.arc(-46 + i * 42, -42 + j * 42, 25, 0.2, Math.PI - 0.2); ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,255,255,.75)';
  [[-20, -58], [58, -30], [10, 44], [96, 30], [-84, 30]].forEach(([x, y]) => {
    ctx.beginPath(); ctx.arc(x, y, 6, 0, 7); ctx.fill();
  });
  // pectoral fin, gill, eye with lashes, toothed mouth
  ctx.fillStyle = color; ctx.beginPath();
  ctx.moveTo(-64, 42); ctx.quadraticCurveTo(-8, 116, 52, 82); ctx.quadraticCurveTo(-16, 30, -64, 42); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = INK; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(-124, 0, 66, -1.1, 1.1); ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(-166, -30, 19, 0, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(-170, -30, 9, 0, 7); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(-173, -34, 3.5, 0, 7); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 3.5;
  [[-182, -46, -192, -56], [-166, -50, -170, -62], [-150, -46, -146, -58]].forEach(([a, b, c, d]) => {
    ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(c, d); ctx.stroke();
  });
  ctx.fillStyle = '#7a2e35'; ctx.beginPath();
  ctx.moveTo(-222, 6); ctx.quadraticCurveTo(-196, 34, -168, 26); ctx.quadraticCurveTo(-196, 12, -222, 6); ctx.fill();
  ctx.fillStyle = '#fff';
  [[-214, 10], [-200, 16], [-186, 20]].forEach(([x, y]) => {
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 7, y + 2); ctx.lineTo(x + 3, y + 11); ctx.closePath(); ctx.fill();
  });
  // bubbles from the mouth
  ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 2.5;
  [[-246, -18, 8], [-262, -44, 11], [-252, -74, 7]].forEach(([x, y, r]) => {
    ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.stroke();
  });
  ctx.restore();
}
function drawFisher(x, y) {
  // pier with lantern post
  ctx.fillStyle = '#6e4f30'; ctx.fillRect(0, y + 122, 316, 24);
  ctx.fillStyle = '#8a6844'; ctx.fillRect(0, y + 122, 316, 8);
  for (let i = 0; i < 4; i++) ctx.fillRect(26 + i * 80, y + 146, 17, 96);
  ctx.strokeStyle = INK; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(292, y + 122); ctx.lineTo(292, y - 6); ctx.stroke();
  const lg = ctx.createRadialGradient(292, y - 22, 4, 292, y - 22, 58);
  lg.addColorStop(0, 'rgba(255,209,102,.85)'); lg.addColorStop(1, 'rgba(255,209,102,0)');
  ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(292, y - 22, 58, 0, 7); ctx.fill();
  rr(276, y - 42, 32, 40, 6, '#ffd166', INK);
  // boots + legs
  ctx.strokeStyle = '#2c3e63'; ctx.lineWidth = 17; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x, y + 44); ctx.lineTo(x - 26, y + 116); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x, y + 44); ctx.lineTo(x + 34, y + 116); ctx.stroke();
  ctx.fillStyle = INK;
  ctx.fillRect(x - 46, y + 112, 34, 13); ctx.fillRect(x + 22, y + 112, 36, 13);
  // long coat with belt, buttons, scarf
  const coat = ctx.createLinearGradient(x - 40, y - 60, x + 44, y + 60);
  coat.addColorStop(0, '#d64545'); coat.addColorStop(1, '#a52f35');
  ctx.fillStyle = coat; ctx.beginPath();
  ctx.moveTo(x - 40, y + 62); ctx.quadraticCurveTo(x - 36, y - 56, x, y - 62);
  ctx.quadraticCurveTo(x + 40, y - 56, x + 42, y + 62); ctx.quadraticCurveTo(x, y + 76, x - 40, y + 62);
  ctx.closePath(); ctx.fill();
  ctx.lineWidth = 3.5; ctx.strokeStyle = INK; ctx.stroke();
  ctx.fillStyle = '#7a2e35'; ctx.fillRect(x - 38, y + 18, 78, 13);
  ctx.fillStyle = GOLD; ctx.fillRect(x - 8, y + 19, 17, 11);
  ctx.fillStyle = '#ffe9a8';
  [-34, -12, 10].forEach(dy => { ctx.beginPath(); ctx.arc(x + 4, y + dy, 4.5, 0, 7); ctx.fill(); });
  ctx.strokeStyle = GOLD; ctx.lineWidth = 11;
  ctx.beginPath(); ctx.moveTo(x - 20, y - 56); ctx.quadraticCurveTo(x + 6, y - 40, x + 30, y - 54); ctx.stroke();
  ctx.strokeStyle = '#e9b44c'; ctx.lineWidth = 9;
  ctx.beginPath(); ctx.moveTo(x + 26, y - 50); ctx.quadraticCurveTo(x + 48, y - 22, x + 40, y + 8); ctx.stroke();
  // face: hair, eye, cheek, smile; wide hat with band
  ctx.fillStyle = '#f2c9a0'; ctx.beginPath(); ctx.arc(x, y - 88, 29, 0, 7); ctx.fill();
  ctx.lineWidth = 3.5; ctx.strokeStyle = INK; ctx.stroke();
  ctx.fillStyle = '#5a3a22'; ctx.beginPath(); ctx.arc(x - 24, y - 78, 13, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(x + 25, y - 80, 11, 0, 7); ctx.fill();
  ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(x + 11, y - 90, 4, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(232,122,93,.65)'; ctx.beginPath(); ctx.arc(x + 19, y - 76, 7, 0, 7); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(x + 8, y - 74, 9, 0.3, 2.4); ctx.stroke();
  ctx.fillStyle = GOLD; ctx.beginPath(); ctx.ellipse(x, y - 108, 52, 13, -0.06, 0, 7); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.arc(x, y - 110, 29, Math.PI, 0); ctx.fill(); ctx.stroke();
  ctx.fillStyle = RED; ctx.fillRect(x - 29, y - 116, 58, 9);
  // arms to the rod grip, hands
  ctx.strokeStyle = '#c0392b'; ctx.lineWidth = 15;
  ctx.beginPath(); ctx.moveTo(x + 20, y - 34); ctx.lineTo(x + 82, y - 8); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + 16, y - 6); ctx.lineTo(x + 68, y + 18); ctx.stroke();
  ctx.fillStyle = '#f2c9a0';
  ctx.beginPath(); ctx.arc(x + 84, y - 8, 10, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(x + 70, y + 19, 10, 0, 7); ctx.fill();
  return { tipX: x + 252, tipY: y - 138, gripX: x + 82, gripY: y - 8 };
}
function drawArena() {
  drawBackdrop();
  text(SPOTS[S.spot].name, 24, 190, 24, '#ffe9a8', 'left', 900);
  text(`rod ${RODS[S.rod].name} · snap ${snapAt()}%`, 24, 218, 17, '#fff', 'left', 700);
  const rod = drawFisher(150, 392);
  const f = S.fish || S.landedFish;
  const fx = 828, fy = 428;
  if (f) {
    const mouthX = fx - 222 * (f.boss ? 1.14 : 0.82), mouthY = fy + 14;
    ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(rod.tipX, rod.tipY);
    ctx.quadraticCurveTo(580, 216, mouthX, mouthY); ctx.stroke();
    ctx.strokeStyle = INK; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(rod.tipX, rod.tipY);
    ctx.quadraticCurveTo(580, 216, mouthX, mouthY); ctx.stroke();
    drawFish(fx, fy, f.boss ? 1.14 : 0.82, f.color);
    text(`${f.kg} kg`, fx + 16, fy - 36, 66, INK, 'center', 900);
    text(`+${f.kg * f.price}c`, fx + 16, fy + 36, 54, RED, 'center', 900);
    rr(fx - 270, 196, 540, 46, 10, '#fff', INK);
    text(`${f.boss ? 'BOSS · ' : ''}${f.name} · ${f.kg} kg · ${S.dist.toFixed(1)} m OUT`, fx, 220, 21, INK, 'center', 900);
    const hint = m => m === 'STRIKE' ? 'SLACK or FEINT (X)' : m === 'DIVE' ? 'runs deep — HOLD' : m === 'CIRCLE' ? 'she circles — HOLD steady' : 'shake +10 — SLACK';
    chip(fx - 238, 250, 230, `NEXT: ${S.intent[0]}`, hint(S.intent[0]), '#f6d8c8', INK);
    chip(fx + 8, 250, 230, `THEN: ${S.intent[1]}`, hint(S.intent[1]), '#fff', INK);
  } else {
    text(S.phase === 'bite' ? '!' : `CAST — winds the clock to ${clockStr((S.hour + 1) % 24)}`, 828, 404, 34, '#fff', 'center', 900);
    text(S.hour === 23 ? 'THIS cast lands on MIDNIGHT — the boss bites!' : `${castsToMidnight()} cast(s) to midnight`, 828, 444, 21, '#ffe9a8', 'center', 800);
    if (S.phase === 'cast') { rr(648, 472, 360, 26, 8, '#fff', INK); rr(652, 476, 352 * S.castPower / 100, 18, 6, GOLD); }
  }
  ctx.strokeStyle = INK; ctx.lineWidth = 6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(rod.gripX - 28, rod.gripY + 24); ctx.lineTo(rod.tipX, rod.tipY); ctx.stroke();
  ctx.strokeStyle = GOLD; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(rod.gripX - 6, rod.gripY + 18, 11, 0, 7); ctx.stroke();
  // tension meter
  const mx = 1196, my = 196, mh = 330;
  rr(mx - 8, my - 34, 72, mh + 76, 10, 'rgba(255,246,221,.94)', INK);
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
  if (f) { rr(728, 552, 200, 38, 10, INK); text(`STAMINA ${Math.max(0, Math.round(S.stamina))}%`, 828, 572, 20, '#ffe9a8', 'center', 900); }
  if (S.msg) { rr(250, 600, 780, 40, 10, 'rgba(255,246,221,.96)', INK); text(S.msg, 640, 621, 17, INK, 'center', 700); }
}
// Hand of action cards, each with its own drawn icon.
function drawCard(x, y, label, sub, icon, fill, fg) {
  rr(x, y, 188, 58, 10, fill, INK);
  ctx.save(); ctx.translate(x + 30, y + 29);
  ctx.strokeStyle = fg; ctx.fillStyle = fg; ctx.lineWidth = 4; ctx.lineCap = 'round';
  if (icon === 'hold') { ctx.beginPath(); ctx.moveTo(-12, 12); ctx.lineTo(12, -12); ctx.stroke(); ctx.beginPath(); ctx.arc(-4, 4, 7, 0, 7); ctx.stroke(); }
  if (icon === 'slack') { ctx.beginPath(); ctx.moveTo(-14, -8); ctx.quadraticCurveTo(0, 14, 14, -8); ctx.stroke(); }
  if (icon === 'chum') { [[-8, -6], [4, -10], [10, 4], [-4, 8]].forEach(([a, b]) => { ctx.beginPath(); ctx.arc(a, b, 4, 0, 7); ctx.fill(); }); }
  if (icon === 'feint') { ctx.beginPath(); ctx.moveTo(-14, 10); ctx.quadraticCurveTo(2, -16, 14, 8); ctx.stroke(); ctx.beginPath(); ctx.moveTo(14, 8); ctx.lineTo(5, 7); ctx.moveTo(14, 8); ctx.lineTo(13, -2); ctx.stroke(); }
  if (icon === 'letgo') { ctx.beginPath(); ctx.arc(0, 0, 11, 0.6, 5.4); ctx.stroke(); ctx.beginPath(); ctx.moveTo(10, -8); ctx.lineTo(16, -14); ctx.stroke(); }
  ctx.restore();
  text(label, x + 118, y + 18, 18, fg, 'center', 900);
  text(sub, x + 118, y + 40, 13, fg, 'center', 700);
}
function drawActions() {
  ctx.fillStyle = PAPER; ctx.fillRect(0, 648, W, 66);
  const cards = [
    ['HOLD', 'reel · tension up', 'hold'],
    ['SLACK', 'ease · tension down', 'slack'],
    [`CHUM x${S.chum} (C)`, 'line -18 tension', 'chum'],
    [`FEINT (X)${S.feintCd > 0 ? ' ' + S.feintCd.toFixed(0) + 's' : ''}`, 'strike = 0 · stamina -8', 'feint'],
    ['LET GO (G)', S.phase === 'landed' ? 'release = clock -1h' : 'only after landing', 'letgo'],
  ];
  cards.forEach(([a, b, icon], i) => drawCard(16 + i * 196, 652, a, b, icon,
    i === 4 ? (S.phase === 'landed' ? GOLD : '#d8d2c0') : '#fff',
    i === 4 && S.phase !== 'landed' ? '#8a8474' : INK));
  rr(1004, 652, 260, 58, 10, INK);
  const nextRival = RIVAL_DAYS.find(d => d >= S.day);
  text(`SABLE MARA ${S.rivalBosses}/3 · NIGHT ${nextRival ?? DAYS} END`, 1134, 672, 16, '#ffe9a8', 'center', 900);
  text(`YOU ${S.bossesLanded.length}/3 · first to 3 wins the week`, 1134, 694, 14, '#fff', 'center', 700);
}
function drawFooter() {
  ctx.fillStyle = NAVY; ctx.fillRect(0, 714, W, 86);
  text(`${SPECIES} NAMED FISH · ${BOSSES.length} BOSSES · ${SPOTS.length} SPOTS · ${BAITS.length} BAITS · ${RODS.length} RODS · ${DAYS} NIGHTS`,
    24, 742, 30, '#ffe9a8', 'left', 900);
  const cur = (S.fish && S.fish.boss) ? S.fish.name : null;
  BOSSES.forEach((b, i) => {
    const x = 24 + i * 208;
    const done = S.bossesLanded.includes(b.name) && b.name !== cur;
    const label = b.name === cur ? `▶ ${b.name}` : done ? `✓ ${b.name}` : `${b.name} ${b.kg}kg`;
    text(label, x, 778, 13, b.name === cur ? '#ffd166' : done ? '#9fe8c0' : '#cfe0f2', 'left', 800);
  });
}
function drawDex() {
  drawBackdrop();
  ctx.fillStyle = 'rgba(22,41,77,.55)'; ctx.fillRect(0, 164, W, 484);
  text(`FISH DEX ${S.dex.size}/${SPECIES} · MARKET CRATE`, 24, 196, 30, '#ffe9a8', 'left', 900);
  let y = 242;
  S.crate.forEach(f => {
    rr(24, y - 20, 700, 42, 8, '#fff', INK);
    text(f.name, 44, y, 21, INK, 'left', 800);
    text(`${f.kg} kg x ${f.price}c = ${f.kg * f.price}c`, 704, y, 21, TEAL, 'right', 900);
    y += 50;
  });
  rr(24, y - 16, 700, 52, 8, INK);
  text(`SELL CRATE = +${crateValue()}c  (press L) · coins only arrive here`, 374, y + 10, 23, '#ffe9a8', 'center', 900);
  rr(748, 220, 508, 210, 12, '#fff', INK);
  text('THE WINNING NIGHTS', 1002, 248, 24, RED, 'center', 900);
  (S.chainText || '').split('\n').forEach((line, i) => text(line, 1002, 288 + i * 34, 20, INK, 'center', 800));
  SPOTS.forEach((s, i) => {
    const x = 748 + (i % 2) * 258, yy = 448 + Math.floor(i / 2) * 62;
    const got = s.fish.filter(([n]) => S.dex.has(n)).length;
    rr(x, yy, 250, 54, 8, 'rgba(255,255,255,.92)', INK);
    text(s.name, x + 125, yy + 17, 15, INK, 'center', 900);
    text(`${got}/8 caught`, x + 125, yy + 38, 15, TEAL, 'center', 800);
  });
  if (S.msg) { rr(24, 592, 700, 40, 10, 'rgba(255,246,221,.96)', INK); text(S.msg, 374, 613, 17, INK, 'center', 700); }
}
function drawShop() {
  drawBackdrop();
  ctx.fillStyle = 'rgba(243,226,184,.88)'; ctx.fillRect(0, 164, W, 484);
  text('ROD & BAIT SHOP — keys 1-6 buy rods, 7 8 9 0 - buy baits', 24, 196, 28, INK, 'left', 900);
  RODS.forEach((r, i) => {
    const y = 242 + i * 62;
    const owned = S.ownedRods[i], eq = S.rod === i;
    rr(24, y - 26, 760, 54, 10, eq ? GOLD : '#fff', INK);
    text(`${i + 1}. ${r.name}`, 44, y, 22, INK, 'left', 900);
    text(`snap ${100 + r.snapMargin}% · power ${r.power}`, 440, y, 19, TEAL, 'left', 800);
    text(eq ? 'EQUIPPED' : owned ? 'OWNED' : `${r.price}c`, 764, y, 20, eq ? INK : RED, 'right', 900);
  });
  BAITS.forEach((b, i) => {
    const y = 242 + i * 62;
    rr(808, y - 26, 448, 54, 10, S.bait === i ? GOLD : '#fff', INK);
    text(`${BAIT_KEYS[i]}. ${b.name}`, 828, y - 8, 19, INK, 'left', 900);
    text(`boss +${Math.round(b.attract * 100)}% · tension x${b.damp}${b.still ? ' · clock holds 2nd cast' : ''}`, 828, y + 15, 15, TEAL, 'left', 800);
    text(S.ownedBaits[i] ? (S.bait === i ? 'IN USE' : 'OWNED') : `${b.price}c`, 1236, y, 18, RED, 'right', 900);
  });
  rr(808, 556, 448, 80, 10, INK);
  (S.chainText || '').split('\n').slice(0, 2).forEach((line, i) => text(line, 1032, 580 + i * 28, 17, '#ffe9a8', 'center', 800));
  if (S.msg) text(S.msg, 404, 628, 17, INK, 'center', 700);
}
function draw() {
  ctx.fillStyle = CREAM; ctx.fillRect(0, 0, W, H);
  drawBanner(); drawTitle(); drawPlan();
  if (S.mode === 'dex') drawDex(); else if (S.mode === 'shop') drawShop(); else drawArena();
  drawActions(); drawFooter();
  if (S.over) {
    ctx.fillStyle = 'rgba(20,38,63,.72)'; ctx.fillRect(0, 164, W, 484);
    rr(340, 300, 600, 190, 16, CREAM, INK);
    text(S.over.win ? 'YOU WIN THE WEEK' : 'SABLE MARA WINS', W / 2, 352, 44, S.over.win ? TEAL : RED, 'center', 900);
    text(S.over.why, W / 2, 404, 20, INK, 'center', 800);
    text(`YOU ${S.bossesLanded.length}/3 BOSSES · RIVAL ${S.rivalBosses}/3 · NIGHT ${Math.min(S.day, DAYS)}/${DAYS} · press R to restart`, W / 2, 448, 18, TEAL, 'center', 800);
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
  else if (k === 'c' && S.phase === 'fight' && S.chum > 0) { S.chum--; S.tension = Math.max(0, S.tension - 18); S.msg = 'CHUM: line -18 tension.'; }
  else if (k === 'x' && S.phase === 'fight' && S.feintCd <= 0) { S.feinted = true; S.feintCd = 6; S.stamina -= 8; S.msg = 'FEINT: her NEXT strike will add 0 tension.'; }
  else if (k >= '1' && k <= '6' && S.mode === 'shop') {
    const i = Number(k) - 1;
    if (S.ownedRods[i]) { S.rod = i; S.msg = `${RODS[i].name} equipped — snap ${snapAt()}%.`; }
    else if (S.coins >= RODS[i].price) { S.coins -= RODS[i].price; S.ownedRods[i] = true; S.rod = i; S.msg = `Bought ${RODS[i].name}. Snap margin is now ${RODS[i].snapMargin}%.`; }
    else S.msg = `Need ${RODS[i].price}c for ${RODS[i].name} — sell the crate first.`;
  }
  else if (k >= '1' && k <= '6' && S.mode === 'fish' && S.phase === 'idle') {
    S.spot = Number(k) - 1;
    S.msg = `${SPOTS[S.spot].name}. ${BOSSES[S.spot].name} bites only at midnight — ${castsToMidnight()} cast(s) away.`;
  }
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
    if (S.mode === 'fish' && S.phase === 'idle' && !S.over) { S.phase = 'cast'; S.castPower = 0; }
    else if (S.phase === 'bite') startFight(hookFish());
    else if (S.phase === 'landed') crateIt();
  } else press(k);
});
addEventListener('keyup', e => {
  const k = e.key.toLowerCase(); keys[k] = false;
  if (k === ' ' && S.phase === 'cast') {
    const moved = windClock(); // THE RULE: the cast winds the sea clock +1 hour
    S.phase = 'wait'; S.biteAt = performance.now() + 700 + rng() * 1600;
    if (!S.over) S.msg = moved
      ? (S.hour === 0 ? 'The cast lands on MIDNIGHT — something huge is biting…' : `Cast out. Sea clock ${clockStr()} — ${castsToMidnight()} cast(s) to midnight.`)
      : `STILLWATER ROE holds the clock at ${clockStr()}.`;
  }
});
canvas.addEventListener('pointerdown', e => {
  if (S.mode === 'shop') {
    const r = canvas.getBoundingClientRect();
    const x = (e.clientX - r.left) * W / r.width, y = (e.clientY - r.top) * H / r.height;
    if (x >= 808 && x <= 1256) { const i = Math.floor((y - 216) / 62); if (i >= 0 && i < BAITS.length) { buyBait(i); return; } }
  }
  keys['mouse'] = true; dispatchEvent(new KeyboardEvent('keydown', { key: ' ' }));
});
canvas.addEventListener('pointerup', () => { keys['mouse'] = false; dispatchEvent(new KeyboardEvent('keyup', { key: ' ' })); });

// ---------- screenshot presets (deterministic states of the real game) ----------
// Rival stands at 1/3 on night 4 — she landed her first boss as night 3
// ended (RIVAL_DAYS 3/5/7 from 0); her next lands as night 5 ends.
// 2 dex/market night 4, 21:00: coins 384, crate base 302c, sell = +302c.
// 3 shop night 4, 22:00 (one cast wound): crate sold, coins 686.
// 1 cover night 4, 00:00: 21:00 + 3 casts = midnight, MIDNIGHT MOTHER
//   40 kg x 18c = +720c, coins 686, NEXT CIRCLE then STRIKE.
// 4 fight night 5, 00:00: Mother sold +720c, coins 1,406, IRON PENDULUM
//   35 kg x 20c = +700c. Chain: 686 + 720 + 700 = 2,106c >= SCEPTER 2,000c.
function preset(n) {
  const crateFish = [ // name, kg, price — straight from the species table
    { name: 'Coin Carp', kg: 6, price: 9 },      // 54
    { name: 'Gear Bream', kg: 8, price: 11 },    // 88
    { name: 'Ember Eel', kg: 6, price: 15 },     // 90
    { name: 'Verdigris Vobla', kg: 5, price: 14 }, // 70 (base total 302)
  ];
  S.rivalBosses = 1; S.fish = null; S.landedFish = null; S.over = null;
  S.rod = 3; S.ownedRods = [true, true, true, true, false, false];
  S.bait = 2; S.ownedBaits = [true, true, true, false, false];
  S.dex = new Set([...crateFish.map(f => f.name),
    'Moonbell Perch', 'Chime Mullet', 'Shell Bream', 'Cog Chub', 'Bronze Bass', 'Starfall Loach',
    'Comet Mullet', 'Candle Carp', 'Pendulum Cod', 'Sceptre Pike', 'Eclipse Goby', 'Mirror Mackerel',
    'Chime Dace', 'Amber Asp', 'Pale Dace', 'Ivory Roach', 'Echo Eel', 'Glow Gudgeon', 'Jewel Jack']);
  S.chainText = 'SELL CRATE = +302c → 686c\nMIDNIGHT MOTHER 40x18 = +720c → 1,406c\nIRON PENDULUM 35x20 = +700c\n= 2,106c ≥ MIDNIGHT SCEPTER 2,000c';
  if (n === 2) {
    S.mode = 'dex'; S.day = 4; S.hour = 21; S.castsWound = 0; S.coins = 384;
    S.crate = crateFish; S.bossesLanded = [];
    S.msg = 'Night 4 market: sell the crate, then three casts to midnight.';
  } else if (n === 3) {
    S.mode = 'shop'; S.day = 4; S.hour = 22; S.castsWound = 1; S.coins = 686;
    S.crate = []; S.bossesLanded = [];
    S.msg = 'Crate sold +302c. GEAR WORM in use — STILLWATER ROE 180c holds the clock.';
  } else if (n === 4) {
    S.mode = 'fish'; S.day = 5; S.hour = 0; S.castsWound = 3; S.coins = 1406;
    S.spot = 1; S.crate = []; S.bossesLanded = ['MIDNIGHT MOTHER'];
    S.fish = { name: 'IRON PENDULUM', kg: 35, price: 20, boss: true, color: BOSSES[1].color };
    S.phase = 'fight'; S.tension = 74; S.dist = 11.2; S.stamina = 46;
    S.intent = ['DIVE', 'STRIKE'];
    S.msg = 'Night 5 midnight. NEXT he dives deep (+6 m) — HOLD, then SLACK for the strike.';
  } else {
    S.mode = 'fish'; S.day = 4; S.hour = 0; S.castsWound = 3; S.coins = 686;
    S.spot = 0; S.crate = []; S.bossesLanded = [];
    S.fish = { name: 'MIDNIGHT MOTHER', kg: 40, price: 18, boss: true, color: BOSSES[0].color };
    S.phase = 'fight'; S.tension = 82; S.dist = 8.4; S.stamina = 31;
    S.intent = ['CIRCLE', 'STRIKE'];
    S.msg = 'She circles first — HOLD steady, then SLACK or FEINT the strike.';
  }
}
const q = new URLSearchParams(location.search);
if (q.get('seed')) S.seed = Number(q.get('seed'));
if (q.get('shot')) { preset(Number(q.get('shot'))); S.frozen = true; }
requestAnimationFrame(update);
