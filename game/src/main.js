// The Sunken Ledger — an original roguelike deckbuilder.
// You are Wren, last archivist of a library the tide swallowed. Climb nine
// flooded floors, build a deck of ink-and-tide cards, and face the Cataloguer
// who stamps every soul "OVERDUE". Static files only: no network, no library.
const cv = document.getElementById('game'), ctx = cv.getContext('2d');
const statusEl = document.getElementById('status');
const W = 1280, H = 720;
let scale = 1, ox = 0, oy = 0;
function resize() {
  cv.width = innerWidth * devicePixelRatio; cv.height = innerHeight * devicePixelRatio;
  scale = Math.min(cv.width / W, cv.height / H);
  ox = (cv.width - W * scale) / 2; oy = (cv.height - H * scale) / 2;
}
addEventListener('resize', resize); resize();

// ---------- seeded rng ----------
const q = new URLSearchParams(location.search);
let seed = (parseInt(q.get('seed') || '0', 10) >>> 0) || (Math.random() * 2 ** 31) >>> 0;
function rnd() { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; seed >>>= 0; return seed / 2 ** 32; }
const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));
const pick = a => a[Math.floor(rnd() * a.length)];
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1));[a[i], a[j]] = [a[j], a[i]]; } return a; }

// ---------- cards ----------
// fx: dmg, hits, block, draw, energy, vuln (takes +50%), weak (deals -25%), soak (poison-like), heal, strength, all
const CARDS = {
  slash:    { n:'Ink Slash',      c:1, t:'atk', r:'common',   g:'🖋', col:'#7fd4ff', fx:{dmg:7},               d:'Deal 7 damage.' },
  guard:    { n:'Tide Guard',     c:1, t:'skl', r:'common',   g:'🌊', col:'#5eead4', fx:{block:6},             d:'Gain 6 Block.' },
  jab:      { n:'Quill Jab',      c:0, t:'atk', r:'common',   g:'🪶', col:'#a5f3fc', fx:{dmg:4},               d:'Deal 4 damage.' },
  blot:     { n:'Blot',           c:1, t:'atk', r:'common',   g:'💧', col:'#93c5fd', fx:{dmg:5,soak:3},        d:'Deal 5. Apply 3 Soak.' },
  brace:    { n:'Brace the Door', c:1, t:'skl', r:'common',   g:'🚪', col:'#5eead4', fx:{block:9},             d:'Gain 9 Block.' },
  footnote: { n:'Footnote',       c:1, t:'skl', r:'common',   g:'✳', col:'#fde68a', fx:{draw:2},              d:'Draw 2 cards.' },
  marginal: { n:'Marginalia',     c:1, t:'atk', r:'common',   g:'✎', col:'#fda4af', fx:{dmg:6,vuln:2},        d:'Deal 6. Apply 2 Vulnerable.' },
  hush:     { n:'Hush',           c:1, t:'skl', r:'common',   g:'🤫', col:'#c4b5fd', fx:{weak:2,block:4},      d:'Apply 2 Weak. Gain 4 Block.' },
  surge:    { n:'Undertow',       c:1, t:'atk', r:'uncommon', g:'🌀', col:'#38bdf8', fx:{dmg:5,hits:2},        d:'Deal 5 damage twice.' },
  deluge:   { n:'Deluge',         c:2, t:'atk', r:'uncommon', g:'🌧', col:'#60a5fa', fx:{dmg:9,all:1},         d:'Deal 9 to ALL enemies.' },
  lantern:  { n:'Lantern Oil',    c:0, t:'skl', r:'uncommon', g:'🏮', col:'#fbbf24', fx:{energy:1},            d:'Gain 1 Energy.' },
  rewrite:  { n:'Rewrite',        c:1, t:'skl', r:'uncommon', g:'📝', col:'#fde68a', fx:{draw:3},              d:'Draw 3 cards.' },
  soak2:    { n:'Saturate',       c:1, t:'skl', r:'uncommon', g:'🧽', col:'#93c5fd', fx:{soak:6},              d:'Apply 6 Soak.' },
  harpoon:  { n:'Bookmark Harpoon',c:2,t:'atk', r:'uncommon', g:'🔖', col:'#fb7185', fx:{dmg:16},              d:'Deal 16 damage.' },
  bulwark:  { n:'Book Bulwark',   c:2, t:'skl', r:'uncommon', g:'📚', col:'#34d399', fx:{block:14},            d:'Gain 14 Block.' },
  riposte:  { n:'Riposte',        c:1, t:'atk', r:'uncommon', g:'⚔', col:'#fda4af', fx:{dmg:8,block:5},       d:'Deal 8. Gain 5 Block.' },
  tea:      { n:'Salt Tea',       c:1, t:'skl', r:'uncommon', g:'🍵', col:'#86efac', fx:{heal:6},              d:'Heal 6 HP.' },
  crescendo:{ n:'Crescendo',      c:2, t:'pow', r:'rare',     g:'🎼', col:'#e879f9', fx:{strength:2},          d:'Gain 2 Strength.' },
  maelstrom:{ n:'Maelstrom',      c:3, t:'atk', r:'rare',     g:'🌪', col:'#818cf8', fx:{dmg:13,all:1,soak:4}, d:'Deal 13 to ALL. Apply 4 Soak.' },
  epitaph:  { n:'Epitaph',        c:2, t:'atk', r:'rare',     g:'🪦', col:'#e2e8f0', fx:{dmg:24},              d:'Deal 24 damage.' },
  palimpsest:{n:'Palimpsest',     c:1, t:'skl', r:'rare',     g:'📜', col:'#fbbf24', fx:{draw:2,energy:1},     d:'Draw 2. Gain 1 Energy.' },
  aegis:    { n:'Aegis of Shelves',c:2,t:'skl', r:'rare',     g:'🛡', col:'#2dd4bf', fx:{block:18,draw:1},     d:'Gain 18 Block. Draw 1.' },
  drown:    { n:'Drown the Index',c:2, t:'atk', r:'rare',     g:'🗂', col:'#38bdf8', fx:{dmg:10,vuln:3,weak:2},d:'Deal 10. 3 Vulnerable, 2 Weak.' },
  echo:     { n:'Echoing Verse',  c:1, t:'atk', r:'uncommon', g:'🎵', col:'#c4b5fd', fx:{dmg:3,hits:3},        d:'Deal 3 damage 3 times.' },
};
const POOL = Object.keys(CARDS).filter(k => !['slash','guard'].includes(k));
const RARITY_COL = { common:'#94a3b8', uncommon:'#38bdf8', rare:'#fbbf24' };
let uid = 1;
const mkCard = id => ({ id, uid: uid++, up: false });
function cardFx(c) { // upgraded: +3 dmg/block/heal, +2 soak, else +1 draw/energy-ish
  const base = CARDS[c.id], fx = { ...base.fx };
  if (c.up) { if (fx.dmg) fx.dmg += 3; if (fx.block) fx.block += 3; if (fx.heal) fx.heal += 3; if (fx.soak) fx.soak += 2; if (!fx.dmg && !fx.block && !fx.heal && !fx.soak && fx.draw) fx.draw += 1; if (fx.strength) fx.strength += 1; }
  return fx;
}
function cardText(c) {
  const fx = cardFx(c), p = [];
  if (fx.dmg) p.push(`Deal ${fx.dmg}${fx.hits ? ' ×' + fx.hits : ''}${fx.all ? ' to ALL' : ''}.`);
  if (fx.block) p.push(`Gain ${fx.block} Block.`);
  if (fx.soak) p.push(`Apply ${fx.soak} Soak.`);
  if (fx.vuln) p.push(`Apply ${fx.vuln} Vulnerable.`);
  if (fx.weak) p.push(`Apply ${fx.weak} Weak.`);
  if (fx.draw) p.push(`Draw ${fx.draw}.`);
  if (fx.energy) p.push(`Gain ${fx.energy} Energy.`);
  if (fx.heal) p.push(`Heal ${fx.heal} HP.`);
  if (fx.strength) p.push(`Gain ${fx.strength} Strength.`);
  return p.join(' ');
}

// ---------- enemies ----------
const FOES = {
  silt:   { n:'Silt Imp',        hp:26, col:'#a3e635', kind:'imp',    moves:[['atk',6],['atk',8],['buff',2]] },
  eel:    { n:'Footnote Eel',    hp:32, col:'#22d3ee', kind:'eel',    moves:[['atk',5],['multi',4],['atk',9]] },
  crab:   { n:'Binding Crab',    hp:44, col:'#fb923c', kind:'crab',   moves:[['atk',8],['block',10],['atk',11]] },
  ghost:  { n:'Marginal Ghost',  hp:36, col:'#e2e8f0', kind:'ghost',  moves:[['weak',2],['atk',10],['atk',7]] },
  moth:   { n:'Lamp Moth',       hp:30, col:'#fde68a', kind:'moth',   moves:[['atk',7],['multi',3],['buff',2]] },
  warden: { n:'Shelf Warden',    hp:58, col:'#f472b6', kind:'warden', moves:[['atk',12],['block',14],['atk',9]] },
  oracle: { n:'Drowned Oracle',  hp:52, col:'#a78bfa', kind:'oracle', moves:[['vuln',2],['atk',13],['heal',8]] },
  catalog:{ n:'THE CATALOGUER',  hp:150,col:'#f43f5e', kind:'boss',   moves:[['atk',14],['multi',6],['buff',3],['atk',18],['block',18]] },
};
const RELICS = [
  { n:'Brass Bookmark', g:'🔖', d:'Start each combat with 6 Block.' },
  { n:'Inkwell Heart',  g:'🖤', d:'+8 Max HP, heal 8.' },
  { n:'Tide Compass',   g:'🧭', d:'Draw 1 extra card on turn 1.' },
  { n:'Gilded Margin',  g:'✨', d:'Gain 40 gold now.' },
  { n:'Wax Seal',       g:'🕯', d:'+1 Energy on turn 1.' },
  { n:'Iron Spine',     g:'📕', d:'Start each combat with 1 Strength.' },
];

// ---------- run state ----------
const S = {
  screen: 'title', hp: 72, maxhp: 72, gold: 60, deck: [], relics: [], floor: 0,
  map: [], cur: null, battle: null, reward: null, shop: null, msg: '', msgT: 0,
  floats: [], parts: [], shake: 0, showDeck: false, log: [], kills: 0, turns: 0,
};
function say(m) { S.msg = m; S.msgT = 3.2; statusEl.textContent = m; }
function newRun() {
  S.hp = S.maxhp = 72; S.gold = 60; S.relics = []; S.floor = 0; S.kills = 0; S.turns = 0; S.log = [];
  S.deck = ['slash','slash','slash','slash','guard','guard','guard','guard','jab','blot'].map(mkCard);
  genMap(); S.cur = null; S.screen = 'map';
  say('Choose a room. Reach the Cataloguer on floor 9.');
}
function genMap() {
  // 9 rows; row 8 is the boss. Nodes link to the next row within one column.
  const kinds = ['battle','battle','battle','event','shop','rest','elite'];
  S.map = [];
  for (let r = 0; r < 8; r++) {
    const n = r === 0 ? 3 : ri(2, 4), row = [];
    for (let i = 0; i < n; i++) {
      let k = r === 0 ? 'battle' : pick(kinds);
      if (r === 3 && i === 0) k = 'rest';
      if (r === 6 && i === 0) k = 'elite';
      if (r === 7) k = i === 0 ? 'rest' : 'battle';
      row.push({ r, i, kind: k, x: 0, y: 0, done: false, links: [] });
    }
    S.map.push(row);
  }
  S.map.push([{ r: 8, i: 0, kind: 'boss', x: 0, y: 0, done: false, links: [] }]);
  for (let r = 0; r < 8; r++) for (const nd of S.map[r]) {
    const next = S.map[r + 1];
    const c = next.length === 1 ? [0] : [...new Set([Math.min(next.length - 1, Math.max(0, Math.round(nd.i * (next.length - 1) / Math.max(1, S.map[r].length - 1)) + ri(-1, 1))), ri(0, next.length - 1)])];
    nd.links = c;
  }
  // ensure every node reachable-ish: give orphan next-row nodes an incoming link
  for (let r = 1; r < 9; r++) S.map[r].forEach((nd, i) => {
    if (!S.map[r - 1].some(p => p.links.includes(i))) pick(S.map[r - 1]).links.push(i);
  });
  for (const row of S.map) row.forEach((nd, i) => {
    nd.x = 640 + (i - (row.length - 1) / 2) * 190 + ri(-24, 24);
    nd.y = 656 - nd.r * 60;
  });
}
const reachable = nd => !S.cur ? nd.r === 0 : (nd.r === S.cur.r + 1 && S.cur.links.includes(nd.i));
function enterNode(nd) {
  S.cur = nd; S.floor = nd.r + 1;
  if (nd.kind === 'battle' || nd.kind === 'elite' || nd.kind === 'boss') startBattle(nd.kind);
  else if (nd.kind === 'rest') S.screen = 'rest';
  else if (nd.kind === 'shop') { genShop(); S.screen = 'shop'; }
  else { S.screen = 'event'; S.event = pick(EVENTS); }
}
const EVENTS = [
  { t:'A Reading Room, Still Dry', b:'One shelf survived the flood. A card glows between two atlases.',
    a:'Take the glowing card', b2:'Rest among the atlases (heal 12)',
    fa:() => { const c = mkCard(pick(POOL)); S.deck.push(c); return `Added ${CARDS[c.id].n} to your deck.`; },
    fb:() => { S.hp = Math.min(S.maxhp, S.hp + 12); return 'You wake rested. +12 HP.'; } },
  { t:'The Drowned Jukebox', b:'It plays a song only the tide remembers. Coins glitter in its tray.',
    a:'Pry out the coins (+45 gold)', b2:'Listen to the whole song (upgrade a random card)',
    fa:() => { S.gold += 45; return '+45 gold.'; },
    fb:() => { const c = pick(S.deck.filter(x => !x.up)) || pick(S.deck); c.up = true; return `${CARDS[c.id].n} upgraded!`; } },
  { t:'A Door Marked STAFF ONLY', b:'Behind it: something scratching, and the smell of hot ink.',
    a:'Open it (fight an elite, better reward)', b2:'Walk away quietly',
    fa:() => { startBattle('elite'); return ''; },
    fb:() => 'The scratching fades behind you.' },
];

// ---------- battle ----------
function foe(id, scaleHp = 1) {
  const f = FOES[id];
  return { id, n: f.n, kind: f.kind, col: f.col, hp: Math.round(f.hp * scaleHp), maxhp: Math.round(f.hp * scaleHp),
    block: 0, vuln: 0, weak: 0, soak: 0, str: 0, intent: null, x: 0, y: 0, flash: 0, dead: false };
}
function rollIntent(e) {
  const m = pick(FOES[e.id].moves);
  e.intent = { type: m[0], val: m[1] + (m[0] === 'atk' || m[0] === 'multi' ? e.str : 0) };
}
function startBattle(kind) {
  const f = S.floor;
  let foes;
  if (kind === 'boss') foes = [foe('catalog')];
  else if (kind === 'elite') foes = [foe(pick(['warden','oracle']), 1.15), foe(pick(['silt','moth']))];
  else {
    const table = f <= 2 ? [['silt'],['eel'],['silt','moth']] : f <= 5 ? [['crab'],['ghost','silt'],['eel','moth'],['warden']] : [['oracle'],['crab','ghost'],['warden','eel'],['ghost','ghost']];
    foes = pick(table).map(id => foe(id, 1 + f * 0.04));
  }
  foes.forEach((e, i) => { e.x = 880 + (i - (foes.length - 1) / 2) * 230; e.y = 306; rollIntent(e); });
  const B = S.battle = {
    kind, foes, draw: shuffle(S.deck.slice()), hand: [], discard: [], exhaust: [],
    energy: 3, maxEnergy: 3, block: 0, strength: 0, turn: 1, sel: -1, busy: 0, over: false,
  };
  if (S.relics.includes(0)) B.block += 6;
  if (S.relics.includes(5)) B.strength += 1;
  if (S.relics.includes(4)) B.energy += 1;
  drawCards(5 + (S.relics.includes(2) ? 1 : 0));
  S.screen = 'battle';
  say(kind === 'boss' ? 'THE CATALOGUER rises. Every soul, overdue.' : `${foes.map(e => e.n).join(' and ')} blocks the stacks!`);
}
function drawCards(n) {
  const B = S.battle;
  for (let i = 0; i < n; i++) {
    if (!B.draw.length) { if (!B.discard.length) return; B.draw = shuffle(B.discard); B.discard = []; }
    if (B.hand.length < 10) B.hand.push(B.draw.pop());
  }
}
function float(x, y, txt, col = '#fff', big = false) { S.floats.push({ x, y, txt, col, t: 0, big }); }
function burst(x, y, col, n = 16) { for (let i = 0; i < n; i++) S.parts.push({ x, y, vx: (rnd() - .5) * 340, vy: -rnd() * 260 - 40, t: 0, col, r: ri(2, 5) }); }
function damageFoe(e, amt) {
  if (e.dead) return;
  let d = Math.round(amt * (e.vuln > 0 ? 1.5 : 1));
  const blocked = Math.min(e.block, d); e.block -= blocked; d -= blocked;
  e.hp -= d; e.flash = 0.25; S.shake = Math.max(S.shake, d > 12 ? 7 : 3);
  float(e.x + ri(-30, 30), e.y - 110, blocked && !d ? 'BLOCKED' : '-' + d, d > 12 ? '#fbbf24' : '#fff', d > 12);
  burst(e.x, e.y - 40, e.col, d > 0 ? 14 : 5); sfx(d > 0 ? 180 : 90, 0.08, 'square');
  if (e.hp <= 0) { e.dead = true; S.kills++; burst(e.x, e.y - 40, '#fde68a', 34); float(e.x, e.y - 150, 'SHELVED!', '#fde68a', true); }
}
function damagePlayer(amt) {
  const B = S.battle; let d = amt;
  const blocked = Math.min(B.block, d); B.block -= blocked; d -= blocked;
  S.hp -= d; S.shake = Math.max(S.shake, 6);
  float(300, 210, d ? '-' + d : 'BLOCKED', d ? '#fb7185' : '#5eead4', d > 10);
  burst(300, 300, '#fb7185', d ? 16 : 6); sfx(120, 0.12, 'sawtooth');
  if (S.hp <= 0) { S.hp = 0; B.over = true; setTimeout(() => S.screen = 'over', 900); }
}
function playCard(idx, target) {
  const B = S.battle, c = B.hand[idx]; if (!c) return;
  const def = CARDS[c.id], fx = cardFx(c);
  if (def.c > B.energy) { say('Not enough Energy.'); sfx(70, 0.1, 'square'); return; }
  const needsTarget = (fx.dmg && !fx.all) || (fx.soak && !fx.all) || fx.vuln || fx.weak;
  if (needsTarget && !target) { B.sel = idx; say(`Choose a target for ${def.n}.`); return; }
  B.energy -= def.c; B.hand.splice(idx, 1); B.discard.push(c); B.sel = -1;
  const targets = fx.all ? B.foes.filter(e => !e.dead) : target ? [target] : [];
  for (const e of targets) {
    if (fx.dmg) for (let h = 0; h < (fx.hits || 1); h++) damageFoe(e, fx.dmg + B.strength);
    if (fx.soak) { e.soak += fx.soak; float(e.x, e.y - 140, `💧${e.soak}`, '#7dd3fc'); }
    if (fx.vuln) e.vuln += fx.vuln;
    if (fx.weak) e.weak += fx.weak;
  }
  if (fx.block) { B.block += fx.block; float(300, 190, `🛡 +${fx.block}`, '#5eead4'); sfx(320, 0.07, 'triangle'); }
  if (fx.draw) drawCards(fx.draw);
  if (fx.energy) B.energy += fx.energy;
  if (fx.heal) { S.hp = Math.min(S.maxhp, S.hp + fx.heal); float(300, 170, `+${fx.heal} HP`, '#86efac', true); }
  if (fx.strength) { B.strength += fx.strength; float(300, 170, `💪 +${fx.strength}`, '#e879f9', true); }
  if (B.foes.every(e => e.dead) && !B.over) { B.over = true; setTimeout(winBattle, 800); }
}
function endTurn() {
  const B = S.battle; if (!B || B.over || B.busy > 0) return;
  B.discard.push(...B.hand); B.hand = []; B.sel = -1; B.busy = 0.55; S.turns++;
  setTimeout(() => {
    for (const e of B.foes) {
      if (e.dead || S.hp <= 0) continue;
      if (e.soak > 0) { e.hp -= e.soak; float(e.x, e.y - 130, `💧-${e.soak}`, '#7dd3fc'); e.soak = Math.max(0, e.soak - 1); if (e.hp <= 0) { e.dead = true; S.kills++; continue; } }
      const it = e.intent;
      if (it.type === 'atk') damagePlayer(Math.round(it.val * (e.weak > 0 ? 0.75 : 1)));
      else if (it.type === 'multi') { damagePlayer(Math.round(it.val * (e.weak > 0 ? 0.75 : 1))); damagePlayer(Math.round(it.val * (e.weak > 0 ? 0.75 : 1))); }
      else if (it.type === 'block') { e.block += it.val; float(e.x, e.y - 130, `🛡 +${it.val}`, '#5eead4'); }
      else if (it.type === 'buff') { e.str += it.val; float(e.x, e.y - 130, `💪 +${it.val}`, '#e879f9'); }
      else if (it.type === 'heal') { e.hp = Math.min(e.maxhp, e.hp + it.val); float(e.x, e.y - 130, `+${it.val}`, '#86efac'); }
      else if (it.type === 'weak') say(`${e.n} dims your lantern… your next attacks weaken.`), B.strength = Math.max(0, B.strength - 0);
      else if (it.type === 'vuln') say(`${e.n} marks your page. Guard well!`);
      if (e.vuln > 0) e.vuln--; if (e.weak > 0) e.weak--;
      rollIntent(e);
    }
    if (B.foes.every(e => e.dead) && !B.over) { B.over = true; setTimeout(winBattle, 500); return; }
    B.turn++; B.block = 0; B.energy = B.maxEnergy; drawCards(5); B.busy = 0;
  }, 420);
}
function winBattle() {
  const B = S.battle;
  if (B.kind === 'boss') { S.screen = 'win'; sfx(660, 0.4, 'triangle'); return; }
  const gold = B.kind === 'elite' ? ri(38, 55) : ri(14, 26);
  S.gold += gold;
  const opts = shuffle(POOL.slice()).slice(0, 3).map(mkCard);
  if (B.kind === 'elite' && rnd() < 0.85) { const r = ri(0, RELICS.length - 1); if (!S.relics.includes(r)) { S.relics.push(r); applyRelic(r); S.rewardRelic = r; } }
  S.reward = { opts, gold };
  S.screen = 'reward'; sfx(523, 0.25, 'triangle');
}
function applyRelic(r) {
  if (r === 1) { S.maxhp += 8; S.hp = Math.min(S.maxhp, S.hp + 8); }
  if (r === 3) S.gold += 40;
}
function genShop() {
  S.shop = { cards: shuffle(POOL.slice()).slice(0, 4).map(id => ({ card: mkCard(id), price: CARDS[id].r === 'rare' ? 95 : CARDS[id].r === 'uncommon' ? 65 : 45, sold: false })),
    relic: ri(0, RELICS.length - 1), relicPrice: 120, relicSold: false, removePrice: 60, removed: false };
}

// ---------- audio ----------
let AC = null;
function sfx(freq, dur = 0.1, type = 'sine', vol = 0.06) {
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    const o = AC.createOscillator(), g = AC.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(vol, AC.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, AC.currentTime + dur);
    o.connect(g).connect(AC.destination); o.start(); o.stop(AC.currentTime + dur);
  } catch (e) { /* silent */ }
}

// ---------- drawing helpers ----------
let T = 0, mouse = { x: 0, y: 0 }, buttons = [];
function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
function txt(s, x, y, size = 18, col = '#e2e8f0', align = 'center', bold = false) {
  ctx.fillStyle = col; ctx.font = `${bold ? '700 ' : ''}${size}px Georgia, 'Times New Roman', serif`;
  ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.fillText(s, x, y);
}
function wrap(s, x, y, maxW, size, col, lh = 20) {
  ctx.font = `${size}px Georgia, serif`; const words = s.split(' '); let line = '', yy = y;
  for (const w of words) { if (ctx.measureText(line + w).width > maxW && line) { txt(line.trim(), x, yy, size, col); line = ''; yy += lh; } line += w + ' '; }
  txt(line.trim(), x, yy, size, col); return yy;
}
function button(x, y, w, h, label, fn, col = '#0e7490', size = 20) {
  const hov = mouse.x > x && mouse.x < x + w && mouse.y > y && mouse.y < y + h;
  ctx.fillStyle = hov ? col : '#123043'; rr(x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = hov ? '#fde68a' : '#2dd4bf'; ctx.lineWidth = hov ? 3 : 2; ctx.stroke();
  txt(label, x + w / 2, y + h / 2, size, '#f8fafc', 'center', true);
  buttons.push({ x, y, w, h, fn });
}
function background(dim = 0) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#0a1f33'); g.addColorStop(0.55, '#0d2b3f'); g.addColorStop(1, '#06202e');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // arched windows with moonlight
  for (let i = 0; i < 5; i++) {
    const x = 110 + i * 265;
    const wg = ctx.createLinearGradient(0, 40, 0, 430);
    wg.addColorStop(0, 'rgba(125,211,252,.34)'); wg.addColorStop(1, 'rgba(125,211,252,.02)');
    ctx.fillStyle = wg; ctx.beginPath();
    ctx.moveTo(x - 62, 430); ctx.lineTo(x - 62, 150); ctx.quadraticCurveTo(x, 30, x + 62, 150); ctx.lineTo(x + 62, 430); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(45,212,191,.35)'; ctx.lineWidth = 3; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x, 62); ctx.lineTo(x, 430); ctx.stroke();
  }
  // bookshelves silhouettes
  for (const sx of [18, 1146]) {
    ctx.fillStyle = 'rgba(4,18,28,.88)'; ctx.fillRect(sx, 90, 116, 430);
    for (let s = 0; s < 5; s++) for (let b = 0; b < 7; b++) {
      ctx.fillStyle = ['#7f1d3a','#14532d','#713f12','#1e3a5f','#4a044e','#134e4a'][(s * 7 + b) % 6];
      ctx.fillRect(sx + 8 + b * 15, 112 + s * 84 + ((b * 13 + s * 7) % 9), 11, 62 - ((b * 13 + s * 7) % 9));
    }
    ctx.fillStyle = 'rgba(4,18,28,.9)';
    for (let s = 0; s < 6; s++) ctx.fillRect(sx, 100 + s * 84, 116, 8);
  }
  // flooded floor
  const fg = ctx.createLinearGradient(0, 470, 0, H);
  fg.addColorStop(0, 'rgba(14,116,144,.55)'); fg.addColorStop(1, 'rgba(4,47,66,.92)');
  ctx.fillStyle = fg; ctx.fillRect(0, 470, W, H - 470);
  ctx.strokeStyle = 'rgba(125,211,252,.4)'; ctx.lineWidth = 2;
  for (let i = 0; i < 14; i++) {
    const y = 486 + i * 17, off = Math.sin(T * 1.4 + i * 1.7) * 26;
    ctx.beginPath();
    for (let x = 0; x <= W; x += 64) ctx.lineTo(x, y + Math.sin(x / 90 + T * 2 + i) * 3 + off * 0.04);
    ctx.globalAlpha = 0.16 + 0.1 * Math.sin(T + i); ctx.stroke(); ctx.globalAlpha = 1;
  }
  // drifting motes / bubbles
  ctx.fillStyle = 'rgba(253,230,138,.7)';
  for (let i = 0; i < 36; i++) {
    const x = (i * 173 + Math.sin(T * 0.6 + i) * 22) % W, y = (i * 97 + T * (9 + i % 7)) % 520;
    ctx.globalAlpha = 0.25 + 0.4 * Math.abs(Math.sin(T + i)); ctx.beginPath(); ctx.arc(x, y, 2, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
  if (dim) { ctx.fillStyle = `rgba(3,10,18,${dim})`; ctx.fillRect(0, 0, W, H); }
}
function drawWren(x, y, s = 1) {
  const bob = Math.sin(T * 2.2) * 5;
  ctx.save(); ctx.translate(x, y + bob); ctx.scale(s, s);
  // lantern glow
  const lg = ctx.createRadialGradient(58, -58, 4, 58, -58, 150);
  lg.addColorStop(0, 'rgba(251,191,36,.55)'); lg.addColorStop(1, 'rgba(251,191,36,0)');
  ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(58, -58, 150, 0, 7); ctx.fill();
  // cloak
  ctx.fillStyle = '#0f766e'; ctx.beginPath();
  ctx.moveTo(-42, 92); ctx.quadraticCurveTo(-52, -30, -20, -78); ctx.quadraticCurveTo(0, -104, 24, -78);
  ctx.quadraticCurveTo(52, -26, 44, 92); ctx.quadraticCurveTo(0, 76, -42, 92); ctx.fill();
  ctx.fillStyle = '#115e59'; ctx.beginPath(); ctx.moveTo(-42, 92); ctx.quadraticCurveTo(-52, -30, -20, -78); ctx.lineTo(-6, 84); ctx.closePath(); ctx.fill();
  // hood + face
  ctx.fillStyle = '#134e4a'; ctx.beginPath(); ctx.arc(2, -74, 34, 0, 7); ctx.fill();
  ctx.fillStyle = '#fcd9b8'; ctx.beginPath(); ctx.arc(6, -70, 23, 0, 7); ctx.fill();
  ctx.fillStyle = '#78350f'; ctx.beginPath(); ctx.arc(2, -86, 24, Math.PI, 0); ctx.fill(); // hair cap
  ctx.fillStyle = '#1f2937'; ctx.beginPath(); ctx.arc(14, -70, 3.4, 0, 7); ctx.fill();
  ctx.strokeStyle = '#b45309'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.arc(13, -58, 7, 0.2, 2.4); ctx.stroke();
  // scarf + satchel of cards
  ctx.fillStyle = '#f59e0b'; rr(-16, -48, 44, 13, 6); ctx.fill();
  ctx.fillStyle = '#92400e'; rr(-52, 6, 34, 42, 6); ctx.fill();
  ctx.fillStyle = '#fef3c7'; ctx.save(); ctx.translate(-36, 2); ctx.rotate(-0.24); ctx.fillRect(-11, -20, 22, 30); ctx.restore();
  ctx.fillStyle = '#e0f2fe'; ctx.save(); ctx.translate(-28, 0); ctx.rotate(0.18); ctx.fillRect(-11, -20, 22, 30); ctx.restore();
  // arm + lantern
  ctx.strokeStyle = '#0f766e'; ctx.lineWidth = 15; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(26, -26); ctx.lineTo(54, -44); ctx.stroke();
  ctx.strokeStyle = '#78350f'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(54, -44); ctx.lineTo(58, -74); ctx.stroke();
  ctx.fillStyle = '#451a03'; rr(44, -76, 29, 38, 5); ctx.fill();
  ctx.fillStyle = '#fbbf24'; rr(49, -70, 19, 26, 4); ctx.fill();
  ctx.fillStyle = '#fff7ed'; ctx.beginPath(); ctx.arc(58, -57, 6 + Math.sin(T * 9) * 1.4, 0, 7); ctx.fill();
  ctx.restore();
}
function drawFoe(e) {
  const bob = Math.sin(T * 2.6 + e.x) * 6, flash = e.flash > 0;
  ctx.save(); ctx.translate(e.x, e.y + bob); if (e.dead) ctx.globalAlpha = 0.22;
  const body = flash ? '#ffffff' : e.col, dark = flash ? '#e2e8f0' : '#0b2536';
  ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.ellipse(0, 108 - bob, 74, 15, 0, 0, 7); ctx.fill();
  if (e.kind === 'imp' || e.kind === 'moth') {
    if (e.kind === 'moth') { ctx.fillStyle = 'rgba(253,230,138,.75)';
      for (const d of [-1, 1]) { ctx.save(); ctx.rotate(d * (0.5 + Math.sin(T * 14) * 0.22)); ctx.beginPath(); ctx.ellipse(d * 62, -52, 58, 26, d * -0.5, 0, 7); ctx.fill(); ctx.restore(); } }
    ctx.fillStyle = body; ctx.beginPath(); ctx.ellipse(0, 0, 52, 66, 0, 0, 7); ctx.fill();
    ctx.fillStyle = dark; for (const d of [-1, 1]) { ctx.beginPath(); ctx.moveTo(d * 26, -56); ctx.lineTo(d * 52, -104); ctx.lineTo(d * 6, -70); ctx.fill(); }
  } else if (e.kind === 'eel') {
    ctx.strokeStyle = body; ctx.lineWidth = 40; ctx.lineCap = 'round'; ctx.beginPath();
    ctx.moveTo(-70, 70); ctx.quadraticCurveTo(-30, -70 + Math.sin(T * 4) * 14, 22, -18); ctx.quadraticCurveTo(58, 18, 42, -62); ctx.stroke();
    ctx.fillStyle = body; ctx.beginPath(); ctx.arc(42, -70, 34, 0, 7); ctx.fill();
  } else if (e.kind === 'crab') {
    ctx.strokeStyle = body; ctx.lineWidth = 13; ctx.lineCap = 'round';
    for (const d of [-1, 1]) for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(d * 52, 34 + i * 16); ctx.lineTo(d * (96 + i * 8), 78 + i * 12); ctx.stroke(); }
    ctx.fillStyle = body; ctx.beginPath(); ctx.ellipse(0, 0, 82, 58, 0, 0, 7); ctx.fill();
    for (const d of [-1, 1]) { ctx.beginPath(); ctx.arc(d * 104, -44 + Math.sin(T * 5 + d) * 7, 30, 0, 7); ctx.fill();
      ctx.fillStyle = dark; ctx.beginPath(); ctx.moveTo(d * 104, -44); ctx.lineTo(d * 132, -66); ctx.lineTo(d * 126, -30); ctx.fill(); ctx.fillStyle = body; }
    ctx.fillStyle = '#fef3c7'; ctx.fillRect(-34, -20, 68, 44); ctx.fillStyle = '#92400e'; ctx.fillRect(-3, -20, 6, 44);
  } else if (e.kind === 'ghost' || e.kind === 'oracle') {
    ctx.fillStyle = body; ctx.globalAlpha *= 0.92; ctx.beginPath();
    ctx.moveTo(-50, 86); ctx.quadraticCurveTo(-58, -40, 0, -84); ctx.quadraticCurveTo(58, -40, 50, 86);
    for (let i = 0; i < 5; i++) ctx.quadraticCurveTo(38 - i * 20, 62 + Math.sin(T * 5 + i) * 8, 28 - i * 20, 86);
    ctx.fill(); ctx.globalAlpha = e.dead ? 0.22 : 1;
    if (e.kind === 'oracle') { ctx.fillStyle = '#7c3aed'; ctx.beginPath(); ctx.arc(0, 6, 27, 0, 7); ctx.fill();
      ctx.fillStyle = '#ddd6fe'; ctx.beginPath(); ctx.arc(-8, -3, 9, 0, 7); ctx.fill(); }
  } else { // warden / boss: towering shelf-golem
    const s = e.kind === 'boss' ? 1.32 : 1; ctx.scale(s, s);
    ctx.fillStyle = dark; rr(-62, -88, 124, 186, 10); ctx.fill();
    ctx.strokeStyle = body; ctx.lineWidth = 5; rr(-62, -88, 124, 186, 10); ctx.stroke();
    for (let sh = 0; sh < 3; sh++) { for (let b = 0; b < 6; b++) {
      ctx.fillStyle = ['#7f1d3a','#14532d','#713f12','#1e3a5f','#4a044e','#134e4a'][(sh * 6 + b + (e.kind === 'boss' ? 2 : 0)) % 6];
      ctx.fillRect(-52 + b * 18, -72 + sh * 58, 14, 44); }
      ctx.fillStyle = dark; ctx.fillRect(-62, -26 + sh * 58, 124, 7); }
    ctx.strokeStyle = body; ctx.lineWidth = 17; ctx.lineCap = 'round';
    for (const d of [-1, 1]) { ctx.beginPath(); ctx.moveTo(d * 60, -44); ctx.lineTo(d * 98, 26 + Math.sin(T * 3 + d) * 9); ctx.stroke(); }
    if (e.kind === 'boss') { ctx.fillStyle = '#f43f5e'; ctx.save(); ctx.translate(0, -112); ctx.rotate(-0.09);
      rr(-74, -20, 148, 40, 6); ctx.fill(); txt('OVERDUE', 0, 1, 27, '#fff1f2', 'center', true); ctx.restore(); }
  }
  // eyes
  const ey = e.kind === 'eel' ? -78 : e.kind === 'crab' ? -34 : e.kind === 'boss' || e.kind === 'warden' ? -96 : -30;
  const ex = e.kind === 'eel' ? 48 : 0;
  for (const d of [-1, 1]) { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(ex + d * 17, ey, 10, 0, 7); ctx.fill();
    ctx.fillStyle = '#111827'; ctx.beginPath(); ctx.arc(ex + d * 17 - 3, ey + 1, 5, 0, 7); ctx.fill(); }
  ctx.restore();
}
function hpBar(x, y, w, hp, max, col = '#f43f5e') {
  ctx.fillStyle = 'rgba(2,12,20,.82)'; rr(x - w / 2, y, w, 21, 9); ctx.fill();
  ctx.fillStyle = col; if (hp > 0) { rr(x - w / 2 + 2, y + 2, (w - 4) * Math.max(0, hp / max), 17, 8); ctx.fill(); }
  txt(`${Math.max(0, hp)} / ${max}`, x, y + 11, 14, '#fff', 'center', true);
}
function drawCard(c, x, y, w, h, opts = {}) {
  const def = CARDS[c.id], hov = opts.hover, dim = opts.dim;
  ctx.save(); ctx.translate(x, y); if (opts.rot) ctx.rotate(opts.rot);
  if (hov) ctx.translate(0, -26);
  ctx.shadowColor = 'rgba(0,0,0,.55)'; ctx.shadowBlur = hov ? 26 : 12; ctx.shadowOffsetY = 8;
  const g = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
  g.addColorStop(0, '#fdf6e3'); g.addColorStop(1, '#e7d8b7');
  ctx.fillStyle = dim ? '#9aa5ad' : g; rr(-w / 2, -h / 2, w, h, 14); ctx.fill();
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0; ctx.shadowColor = 'transparent';
  ctx.strokeStyle = opts.sel ? '#fbbf24' : RARITY_COL[def.r]; ctx.lineWidth = opts.sel ? 5 : 3.4; rr(-w / 2, -h / 2, w, h, 14); ctx.stroke();
  // art window
  const ag = ctx.createLinearGradient(0, -h / 2 + 34, 0, -6);
  ag.addColorStop(0, def.col); ag.addColorStop(1, '#0c2b3e');
  ctx.fillStyle = ag; rr(-w / 2 + 9, -h / 2 + 36, w - 18, h * 0.36, 9); ctx.fill();
  ctx.font = `${Math.round(w * 0.42)}px serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(def.g, 0, -h / 2 + 36 + h * 0.18 + 3);
  txt(def.n + (c.up ? '+' : ''), 0, -h / 2 + 19, w > 150 ? 17 : 14.5, '#1c2b33', 'center', true);
  txt(def.t === 'atk' ? 'ATTACK' : def.t === 'pow' ? 'POWER' : 'SKILL', 0, h * 0.06, 11, RARITY_COL[def.r], 'center', true);
  wrap(cardText(c), 0, h * 0.17, w - 22, w > 150 ? 15.5 : 13.5, '#26343c', 19);
  // cost orb
  ctx.fillStyle = '#0e7490'; ctx.beginPath(); ctx.arc(-w / 2 + 4, -h / 2 + 4, 19, 0, 7); ctx.fill();
  ctx.strokeStyle = '#fde68a'; ctx.lineWidth = 2.6; ctx.stroke();
  txt(String(def.c), -w / 2 + 4, -h / 2 + 5, 21, '#fff', 'center', true);
  if (opts.key) { ctx.fillStyle = 'rgba(8,30,44,.85)'; rr(w / 2 - 30, h / 2 - 27, 24, 21, 6); ctx.fill(); txt(opts.key, w / 2 - 18, h / 2 - 16, 13, '#fde68a', 'center', true); }
  ctx.restore();
}
function hud() {
  ctx.fillStyle = 'rgba(4,20,32,.88)'; ctx.fillRect(0, 0, W, 52);
  ctx.strokeStyle = 'rgba(45,212,191,.5)'; ctx.beginPath(); ctx.moveTo(0, 52); ctx.lineTo(W, 52); ctx.stroke();
  txt('📖 THE SUNKEN LEDGER', 24, 27, 19, '#fde68a', 'left', true);
  txt(`❤ ${S.hp}/${S.maxhp}`, 330, 27, 19, S.hp <= 18 ? '#fb7185' : '#fda4af', 'left', true);
  txt(`🪙 ${S.gold}`, 462, 27, 19, '#fbbf24', 'left', true);
  txt(`🃏 Deck ${S.deck.length}  (D)`, 552, 27, 18, '#bae6fd', 'left');
  txt(`Floor ${Math.max(1, S.floor)} / 9`, 742, 27, 18, '#a7f3d0', 'left', true);
  S.relics.forEach((r, i) => { txt(RELICS[r].g, 900 + i * 40, 27, 24); });
  txt('M mute', 1216, 27, 14, '#94a3b8', 'right');
  if (S.msgT > 0 && S.msg) {
    ctx.fillStyle = 'rgba(4,20,32,.82)'; const w = Math.min(920, 40 + S.msg.length * 9.4);
    rr(640 - w / 2, 60, w, 36, 18); ctx.fill();
    txt(S.msg, 640, 79, 17, '#fef3c7');
  }
}

// ---------- screens ----------
function scrTitle() {
  background();
  drawWren(300, 400, 1.55);
  const demo = [mkCard('maelstrom'), mkCard('harpoon'), mkCard('aegis')];
  demo.forEach((c, i) => drawCard(c, 880 + (i - 1) * 168, 392 + Math.abs(i - 1) * 16, 158, 228, { rot: (i - 1) * 0.09 }));
  txt('THE SUNKEN', 640, 118, 74, '#fde68a', 'center', true);
  txt('LEDGER', 640, 190, 92, '#7dd3fc', 'center', true);
  txt('a roguelike deckbuilder in a drowned library', 640, 248, 23, '#ccfbf1');
  wrap('Climb 9 flooded floors. Draft ink-and-tide cards, read enemy intents, and face the Cataloguer who stamps every soul OVERDUE. Death reshuffles the run.', 640, 282, 760, 18, '#cbd5e1', 25);
  button(490, 580, 300, 62, '▶  BEGIN THE CLIMB', () => { sfx(440, 0.15, 'triangle'); newRun(); }, '#0f766e', 23);
  txt('Click a card, then a target  •  Space ends turn  •  1–9 play cards  •  D views deck', 640, 678, 16, '#94a3b8');
}
const NODE_STYLE = { battle:['⚔','#38bdf8','Battle'], elite:['☠','#f43f5e','Elite'], rest:['🔥','#f59e0b','Rest'], shop:['🪙','#fbbf24','Shop'], event:['❓','#a78bfa','Event'], boss:['📕','#fb7185','THE CATALOGUER'] };
function scrMap() {
  background(0.25); hud();
  txt('THE FLOODED STACKS', 640, 92, 34, '#fde68a', 'center', true);
  txt(S.cur ? 'Choose your next room — every path ends at the Cataloguer.' : 'Choose a starting room on floor 1.', 640, 124, 18, '#ccfbf1');
  for (const row of S.map) for (const nd of row) for (const li of nd.links) {
    const t = S.map[nd.r + 1][li];
    ctx.strokeStyle = nd === S.cur ? 'rgba(251,191,36,.95)' : 'rgba(125,211,252,.34)';
    ctx.lineWidth = nd === S.cur ? 4 : 2.4; ctx.setLineDash([7, 7]); ctx.lineDashOffset = -T * 26;
    ctx.beginPath(); ctx.moveTo(nd.x, nd.y); ctx.quadraticCurveTo((nd.x + t.x) / 2, (nd.y + t.y) / 2 - 12, t.x, t.y); ctx.stroke(); ctx.setLineDash([]);
  }
  for (const row of S.map) for (const nd of row) {
    const [g, col, label] = NODE_STYLE[nd.kind], can = reachable(nd), cur = nd === S.cur;
    const pulse = can ? 1 + Math.sin(T * 5) * 0.09 : 1, R = (nd.kind === 'boss' ? 40 : 30) * pulse;
    ctx.fillStyle = nd.done ? 'rgba(30,41,59,.92)' : 'rgba(8,34,52,.94)';
    ctx.beginPath(); ctx.arc(nd.x, nd.y, R, 0, 7); ctx.fill();
    ctx.strokeStyle = cur ? '#fde68a' : can ? col : 'rgba(100,116,139,.65)'; ctx.lineWidth = can || cur ? 4 : 2; ctx.stroke();
    ctx.font = `${nd.kind === 'boss' ? 36 : 27}px serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.globalAlpha = nd.done && !cur ? 0.45 : 1; ctx.fillText(g, nd.x, nd.y + 1); ctx.globalAlpha = 1;
    if (can || nd.kind === 'boss') txt(label, nd.x, nd.y + R + 15, 14, can ? '#fef3c7' : '#fda4af', 'center', true);
    txt(String(nd.r + 1), nd.x - R - 12, nd.y, 13, '#7dd3fc', 'center', true);
    if (can) buttons.push({ x: nd.x - R, y: nd.y - R, w: R * 2, h: R * 2, fn: () => enterNode(nd) });
  }
  drawWren(S.cur ? S.cur.x + 58 : 150, S.cur ? S.cur.y - 8 : 620, 0.52);
}
function intentLabel(e) {
  const it = e.intent; if (!it) return '';
  return { atk:`⚔ ${it.val}`, multi:`⚔ ${it.val}×2`, block:`🛡 ${it.val}`, buff:`💪 +${it.val}`, heal:`✚ ${it.val}`, weak:'🕯 dims', vuln:'🔖 marks' }[it.type];
}
function scrBattle() {
  const B = S.battle; background(); hud();
  txt(B.kind === 'boss' ? '☠ FINAL FLOOR' : B.kind === 'elite' ? '☠ ELITE — FLOOR ' + S.floor : 'FLOOR ' + S.floor + ' — TURN ' + B.turn, 430, 122, 20, '#fde68a', 'center', true);
  drawWren(300, 348, 1.22);
  txt('Wren, Archivist', 300, 470, 17, '#ccfbf1', 'center', true);
  hpBar(300, 480, 190, S.hp, S.maxhp, '#e11d48');
  if (B.block > 0) { ctx.fillStyle = '#0e7490'; ctx.beginPath(); ctx.arc(196, 436, 27, 0, 7); ctx.fill();
    ctx.strokeStyle = '#5eead4'; ctx.lineWidth = 3; ctx.stroke(); txt('🛡' + B.block, 196, 437, 18, '#fff', 'center', true); }
  if (B.strength > 0) txt(`💪 Strength ${B.strength}`, 300, 514, 16, '#e879f9', 'center', true);
  for (const e of B.foes) {
    drawFoe(e);
    if (!e.dead) {
      // intent bubble — the decision the whole turn turns on
      const label = intentLabel(e), danger = e.intent.type === 'atk' || e.intent.type === 'multi';
      ctx.fillStyle = danger ? 'rgba(127,29,29,.94)' : 'rgba(30,41,59,.94)';
      rr(e.x - 52, e.y - 196, 104, 40, 20); ctx.fill();
      ctx.strokeStyle = danger ? '#fb7185' : '#7dd3fc'; ctx.lineWidth = 2.6; ctx.stroke();
      txt(label, e.x, e.y - 175, 21, '#fff', 'center', true);
      txt(e.n, e.x, e.y + 128, 18, '#f8fafc', 'center', true);
      hpBar(e.x, e.y + 140, 176, e.hp, e.maxhp);
      const st = [e.block && `🛡${e.block}`, e.soak && `💧${e.soak}`, e.vuln && `🔖Vuln ${e.vuln}`, e.weak && `🕯Weak ${e.weak}`, e.str && `💪+${e.str}`].filter(Boolean).join('   ');
      if (st) txt(st, e.x, e.y + 176, 15, '#bae6fd', 'center', true);
      buttons.push({ x: e.x - 95, y: e.y - 150, w: 190, h: 290, fn: () => { if (B.sel >= 0) playCard(B.sel, e); } });
    }
  }
  // energy orb + piles
  const eg = ctx.createRadialGradient(92, 596, 6, 92, 596, 62);
  eg.addColorStop(0, '#fef08a'); eg.addColorStop(0.6, '#f59e0b'); eg.addColorStop(1, '#92400e');
  ctx.fillStyle = eg; ctx.beginPath(); ctx.arc(92, 596, 54, 0, 7); ctx.fill();
  ctx.strokeStyle = '#fde68a'; ctx.lineWidth = 3.4; ctx.stroke();
  txt(`${B.energy}/${B.maxEnergy}`, 92, 590, 32, '#451a03', 'center', true);
  txt('ENERGY', 92, 622, 13, '#451a03', 'center', true);
  for (const [x, n, label] of [[196, B.draw.length, 'DRAW'], [1152, B.discard.length, 'DISCARD']]) {
    ctx.fillStyle = '#123043'; rr(x - 40, 556, 80, 108, 10); ctx.fill();
    ctx.strokeStyle = '#2dd4bf'; ctx.lineWidth = 2.4; ctx.stroke();
    txt('📖', x, 592, 34); txt(String(n), x, 628, 22, '#fde68a', 'center', true); txt(label, x, 650, 11, '#94a3b8', 'center', true);
  }
  // hand
  const n = B.hand.length, cw = 146, ch = 204, spread = Math.min(158, 880 / Math.max(1, n));
  B.hand.forEach((c, i) => {
    const x = 640 + (i - (n - 1) / 2) * spread, y = 612 + Math.abs(i - (n - 1) / 2) * 7;
    const hov = mouse.x > x - cw / 2 && mouse.x < x + cw / 2 && mouse.y > y - ch / 2 - 30 && mouse.y < y + ch / 2;
    drawCard(c, x, y, cw, ch, { rot: (i - (n - 1) / 2) * 0.035, hover: hov || B.sel === i, sel: B.sel === i, dim: CARDS[c.id].c > B.energy, key: String(i + 1) });
    buttons.push({ x: x - cw / 2, y: y - ch / 2 - 26, w: cw, h: ch, fn: () => {
      const def = CARDS[c.id], fx = cardFx(c);
      const needs = (fx.dmg && !fx.all) || fx.vuln || fx.weak || (fx.soak && !fx.all);
      if (needs && B.foes.filter(e => !e.dead).length > 1) { B.sel = B.sel === i ? -1 : i; if (B.sel >= 0) say(`Choose a target for ${def.n}.`); }
      else playCard(i, B.foes.find(e => !e.dead));
    } });
  });
  button(1086, 452, 168, 56, 'END TURN ⏭', endTurn, '#9a3412', 20);
  txt('Space', 1170, 524, 13, '#94a3b8');
  if (B.sel >= 0) txt('▼ choose a target ▼', 640, 452, 20, '#fbbf24', 'center', true);
}
function panelTitle(t, sub) {
  background(0.42); hud();
  txt(t, 640, 130, 44, '#fde68a', 'center', true);
  if (sub) wrap(sub, 640, 176, 860, 19, '#ccfbf1', 26);
}
function scrReward() {
  panelTitle('VICTORY — CHOOSE A CARD', `The stacks yield +${S.reward.gold} gold. Add one card to your deck, or skip to keep it lean.`);
  if (S.rewardRelic !== undefined && S.rewardRelic !== null) {
    txt(`Relic found: ${RELICS[S.rewardRelic].g} ${RELICS[S.rewardRelic].n} — ${RELICS[S.rewardRelic].d}`, 640, 224, 20, '#fbbf24', 'center', true);
  }
  S.reward.opts.forEach((c, i) => {
    const x = 640 + (i - 1) * 240, y = 420;
    const hov = Math.abs(mouse.x - x) < 95 && Math.abs(mouse.y - y) < 140;
    drawCard(c, x, y, 190, 274, { hover: hov });
    buttons.push({ x: x - 95, y: y - 150, w: 190, h: 300, fn: () => {
      S.deck.push(c); say(`Added ${CARDS[c.id].n}. Deck: ${S.deck.length} cards.`);
      S.rewardRelic = null; afterRoom();
    } });
  });
  button(540, 606, 200, 52, 'SKIP CARD', () => { S.rewardRelic = null; afterRoom(); }, '#334155');
}
function afterRoom() { if (S.cur) S.cur.done = true; S.screen = 'map'; }
function scrRest() {
  panelTitle('🔥 A DRY ALCOVE', 'A brazier still burns above the waterline. Rest, or sharpen a card by lantern light.');
  button(330, 330, 280, 120, 'REST  +22 HP', () => { S.hp = Math.min(S.maxhp, S.hp + 22); say(`Rested. HP ${S.hp}/${S.maxhp}.`); afterRoom(); }, '#9a3412', 24);
  button(670, 330, 280, 120, 'UPGRADE A CARD', () => { S.screen = 'upgrade'; }, '#0f766e', 24);
  drawWren(640, 580, 0.9);
}
function scrUpgrade() {
  panelTitle('UPGRADE WHICH CARD?', 'Upgraded cards deal more, block more, and soak deeper. Click one.');
  const list = S.deck.filter(c => !c.up).slice(0, 10);
  list.forEach((c, i) => {
    const x = 190 + (i % 5) * 225, y = 360 + Math.floor(i / 5) * 250;
    drawCard({ ...c, up: true }, x, y, 170, 240, { hover: Math.abs(mouse.x - x) < 85 && Math.abs(mouse.y - y) < 120 });
    buttons.push({ x: x - 85, y: y - 130, w: 170, h: 260, fn: () => { c.up = true; say(`${CARDS[c.id].n} upgraded!`); afterRoom(); } });
  });
  if (!list.length) { txt('Every card is already upgraded.', 640, 400, 22, '#cbd5e1'); button(540, 470, 200, 52, 'CONTINUE', afterRoom); }
}
function scrShop() {
  const sh = S.shop;
  panelTitle('🪙 THE FERRYMAN\'S STALL', `Gold: ${S.gold}. He accepts coin, never promises. Click to buy.`);
  sh.cards.forEach((it, i) => {
    const x = 250 + i * 260, y = 400;
    drawCard(it.card, x, y, 176, 254, { dim: it.sold || S.gold < it.price, hover: !it.sold && Math.abs(mouse.x - x) < 88 && Math.abs(mouse.y - y) < 127 });
    txt(it.sold ? 'SOLD' : `🪙 ${it.price}`, x, y + 152, 21, it.sold ? '#64748b' : S.gold >= it.price ? '#fbbf24' : '#fb7185', 'center', true);
    if (!it.sold) buttons.push({ x: x - 88, y: y - 140, w: 176, h: 300, fn: () => {
      if (S.gold < it.price) { say('Not enough gold.'); return; }
      S.gold -= it.price; it.sold = true; S.deck.push(it.card); say(`Bought ${CARDS[it.card.id].n}.`); sfx(880, 0.12, 'triangle');
    } });
  });
  const r = RELICS[sh.relic];
  button(210, 600, 400, 56, sh.relicSold ? 'RELIC SOLD' : `${r.g} ${r.n} — 🪙${sh.relicPrice}`, () => {
    if (sh.relicSold || S.gold < sh.relicPrice || S.relics.includes(sh.relic)) { say(S.relics.includes(sh.relic) ? 'You already own that relic.' : 'Not enough gold.'); return; }
    S.gold -= sh.relicPrice; sh.relicSold = true; S.relics.push(sh.relic); applyRelic(sh.relic); say(`${r.n}: ${r.d}`);
  }, '#713f12', 18);
  button(650, 600, 330, 56, sh.removed ? 'CARD REMOVED' : `✂ Remove a card — 🪙${sh.removePrice}`, () => {
    if (sh.removed || S.gold < sh.removePrice) { say('Not enough gold.'); return; }
    S.gold -= sh.removePrice; sh.removed = true;
    const idx = S.deck.findIndex(c => c.id === 'guard'); S.deck.splice(idx >= 0 ? idx : 0, 1);
    say(`A card dissolves into the tide. Deck: ${S.deck.length}.`);
  }, '#334155', 18);
  button(1010, 600, 170, 56, 'LEAVE ▶', afterRoom, '#0f766e');
}
function scrEvent() {
  const ev = S.event;
  panelTitle(ev.t.toUpperCase(), ev.b);
  drawWren(640, 430, 1.15);
  button(240, 570, 380, 66, ev.a, () => { const m = ev.fa(); if (S.screen === 'event') { say(m); afterRoom(); } }, '#0f766e', 17);
  button(660, 570, 380, 66, ev.b2, () => { const m = ev.fb(); say(m); afterRoom(); }, '#713f12', 17);
}
function scrEnd(win) {
  background(win ? 0.1 : 0.55); hud();
  txt(win ? '📖 THE LEDGER, REWRITTEN' : '🌊 OVERDUE', 640, 170, 58, win ? '#fde68a' : '#fb7185', 'center', true);
  wrap(win ? 'The Cataloguer stamps one final page — PAID IN FULL — and sinks, shelved at last. Dawn finds the library rising, dry and singing.'
           : 'The tide takes the lantern, then the satchel, then the name. Somewhere, a stamp comes down: OVERDUE.', 640, 240, 820, 20, '#e2e8f0', 28);
  drawWren(640, 440, 1.35);
  txt(`Floors climbed ${S.floor}/9   •   Foes shelved ${S.kills}   •   Turns ${S.turns}   •   Deck ${S.deck.length} cards   •   Relics ${S.relics.length}`, 640, 586, 19, '#bae6fd', 'center', true);
  button(490, 622, 300, 58, '↻  NEW RUN', () => newRun(), '#0f766e', 22);
}
function deckOverlay() {
  ctx.fillStyle = 'rgba(3,12,20,.93)'; ctx.fillRect(0, 0, W, H);
  txt(`YOUR DECK — ${S.deck.length} cards`, 640, 58, 34, '#fde68a', 'center', true);
  txt('Press D or click anywhere to close', 640, 94, 16, '#94a3b8');
  const counts = {};
  for (const c of S.deck) { const k = c.id + (c.up ? '+' : ''); counts[k] = counts[k] || { c, n: 0 }; counts[k].n++; }
  Object.values(counts).slice(0, 12).forEach((it, i) => {
    const x = 150 + (i % 6) * 196, y = 268 + Math.floor(i / 6) * 262;
    drawCard(it.c, x, y, 158, 226);
    ctx.fillStyle = '#0e7490'; ctx.beginPath(); ctx.arc(x + 66, y - 104, 20, 0, 7); ctx.fill();
    txt('×' + it.n, x + 66, y - 103, 17, '#fff', 'center', true);
  });
  buttons.push({ x: 0, y: 0, w: W, h: H, fn: () => S.showDeck = false });
}

// ---------- input + loop ----------
let muted = false;
const _sfx = sfx;
sfx = function (...a) { if (!muted) _sfx(...a); };
function toGame(ev) {
  const r = cv.getBoundingClientRect();
  mouse.x = ((ev.clientX - r.left) * devicePixelRatio - ox) / scale;
  mouse.y = ((ev.clientY - r.top) * devicePixelRatio - oy) / scale;
}
cv.addEventListener('pointermove', toGame);
cv.addEventListener('pointerdown', ev => {
  toGame(ev);
  for (let i = buttons.length - 1; i >= 0; i--) {
    const b = buttons[i];
    if (mouse.x >= b.x && mouse.x <= b.x + b.w && mouse.y >= b.y && mouse.y <= b.y + b.h) { b.fn(); return; }
  }
});
addEventListener('keydown', ev => {
  const k = ev.key.toLowerCase();
  if (k === 'm') muted = !muted;
  if (k === 'd') S.showDeck = !S.showDeck;
  if (S.screen === 'title' && (k === ' ' || k === 'enter')) newRun();
  else if (S.screen === 'battle') {
    if (k === ' ') { ev.preventDefault(); endTurn(); }
    const n = parseInt(k, 10);
    if (n >= 1 && n <= 9 && S.battle.hand[n - 1]) {
      const c = S.battle.hand[n - 1], fx = cardFx(c);
      const needs = (fx.dmg && !fx.all) || fx.vuln || fx.weak;
      if (needs && S.battle.foes.filter(e => !e.dead).length > 1) S.battle.sel = n - 1;
      else playCard(n - 1, S.battle.foes.find(e => !e.dead));
    }
    if (k === 'escape') S.battle.sel = -1;
  }
});
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now; T += dt;
  if (S.msgT > 0) S.msgT -= dt;
  if (S.shake > 0) S.shake = Math.max(0, S.shake - dt * 26);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#07121d'; ctx.fillRect(0, 0, cv.width, cv.height);
  ctx.setTransform(scale, 0, 0, scale, ox + (rnd() - .5) * S.shake * scale, oy + (rnd() - .5) * S.shake * scale);
  buttons = [];
  ({ title: scrTitle, map: scrMap, battle: scrBattle, reward: scrReward, rest: scrRest, upgrade: scrUpgrade,
     shop: scrShop, event: scrEvent, over: () => scrEnd(false), win: () => scrEnd(true) }[S.screen] || scrTitle)();
  if (S.battle) for (const e of S.battle.foes) if (e.flash > 0) e.flash -= dt;
  // particles + floating text
  S.parts = S.parts.filter(p => (p.t += dt) < 0.8);
  for (const p of S.parts) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 520 * dt;
    ctx.globalAlpha = 1 - p.t / 0.8; ctx.fillStyle = p.col; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill(); }
  ctx.globalAlpha = 1;
  S.floats = S.floats.filter(f => (f.t += dt) < 1.25);
  for (const f of S.floats) txt(f.txt, f.x, f.y - f.t * 56, f.big ? 34 : 24, f.col, 'center', true);
  if (S.showDeck) deckOverlay();
  requestAnimationFrame(frame);
}

// ---------- screenshot staging (?shot=battle|map|reward|boss) ----------
const shot = q.get('shot');
if (shot) {
  newRun();
  if (shot === 'map') { S.cur = S.map[2][0]; S.cur.done = true; S.floor = 3; S.hp = 54; S.gold = 132;
    S.deck.push(mkCard('deluge'), mkCard('harpoon'), mkCard('lantern')); S.relics = [0, 2]; S.screen = 'map'; }
  else if (shot === 'reward') { S.floor = 4; S.hp = 47; S.gold = 118; S.relics = [0];
    S.reward = { opts: [mkCard('maelstrom'), mkCard('palimpsest'), mkCard('echo')], gold: 24 }; S.rewardRelic = 2; S.screen = 'reward'; }
  else { // battle / boss: a rich mid-fight frame
    S.floor = shot === 'boss' ? 9 : 5; S.hp = shot === 'boss' ? 41 : 55; S.gold = 146; S.relics = [0, 2, 5];
    S.deck.push(mkCard('deluge'), mkCard('harpoon'), mkCard('crescendo'), mkCard('lantern'));
    S.cur = S.map[shot === 'boss' ? 8 : 4][0];
    startBattle(shot === 'boss' ? 'boss' : 'elite');
    const B = S.battle;
    B.hand = [mkCard('surge'), mkCard('guard'), mkCard('marginal'), mkCard('deluge'), mkCard('lantern')];
    B.hand[0].up = true; B.energy = 3; B.block = 9; B.strength = 1; B.turn = 3;
    B.draw = S.deck.slice(0, 7); B.discard = S.deck.slice(7, 10);
    B.foes[0].hp = Math.round(B.foes[0].maxhp * 0.62); B.foes[0].soak = 4; B.foes[0].vuln = 2;
    if (B.foes[1]) { B.foes[1].hp = Math.round(B.foes[1].maxhp * 0.8); B.foes[1].block = 6; }
    say(shot === 'boss' ? 'THE CATALOGUER intends to stamp you OVERDUE.' : 'Read the intents: block the big hit, soak the Warden.');
    S.msgT = 99;
  }
}
requestAnimationFrame(frame);
