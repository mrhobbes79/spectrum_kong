// Self-check: node selfcheck.js [file.html]   (no dependencies, under a minute)
// Runs the game logic without a browser and exits 1 if something breaks.
const fs = require('fs'), vm = require('vm'), path = require('path');
const FILE = process.argv[2] || path.join(__dirname, 'spectrum_kong.html');
const SRC = fs.readFileSync(FILE, 'utf8').match(/<script>([\s\S]*)<\/script>/)[1] +
  '\n;globalThis.G = { LEVELS, game, player, keys, update, startGame, loadLevel, saveHighScore };';

function boot(blockStorage) {
  const any = () => new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? () => 0 : k in t ? t[k] : any(), set: () => true, apply: () => any(), construct: () => any() });
  const storage = () => { if (blockStorage) throw new Error('SecurityError'); return null; };
  const listeners = {}, on = (t, f) => { listeners[t] = f; };
  const box = {
    console, setTimeout: () => 0, clearTimeout() {}, requestAnimationFrame() {}, navigator: {},
    window: { AudioContext: function () { return { currentTime: 0, sampleRate: 1, createOscillator: any, createGain: any, createBuffer: () => ({ getChannelData: () => [] }), createBufferSource: any, createBiquadFilter: any }; }, addEventListener: on },
    document: { getElementById: any, addEventListener: on, documentElement: {} },
    localStorage: { getItem: storage, setItem: storage },
  };
  vm.runInNewContext(SRC, box);
  const g = box.G;
  g.start = l => { g.startGame(); g.game.currentLevel = l; g.loadLevel(l); };
  g.step = (...held) => { for (const k in g.keys) g.keys[k] = false; held.forEach(k => { g.keys[k] = true; }); g.update(); };
  // Run a frame with the player out of the way
  g.idle = () => {
    Object.assign(g.player, { x: 790, y: 60, vy: 0, dead: false, frozen: false, regulatoryHits: 0, lives: 3, hasLicensedSpectrum: false });
    g.game.invincibleTimer = 0; g.game.floatingTexts = []; g.step();
  };
  return g;
}

let failed = 0;
function check(name, ok, detail) { if (!ok) failed++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}: ${detail}`); }

// 1. Barrels cross every ladder and antenna on the way up, weather ones climb, nothing piles up
const ROUTES = {
  1: [[136, 460], [256, 360], [356, 360], [556, 260], [506, 260], [386, 160]],
  2: [[106, 470], [206, 380], [356, 280], [606, 280], [556, 190], [406, 190], [386, 110]],
  3: [[86, 480], [156, 400], [256, 310], [506, 310], [556, 230], [306, 230], [386, 150], [456, 150]],
};
for (const l of [1, 2, 3]) {
  const g = boot(); g.start(l);
  const hits = ROUTES[l].map(() => 0); let climbed = 0, most = 0; const last = new Map();
  for (let f = 0; f < 60 * 60 * 10; f++) {
    g.idle(); most = Math.max(most, g.game.barrels.length);
    for (const b of g.game.barrels) {
      if (b.type === 'BEAD') continue;
      ROUTES[l].forEach(([x, y], i) => { if (Math.abs(b.x + 8 - x) < 8 && b.y + 16 <= y + 1 && b.y + 16 > y - 20) hits[i]++; });
      if (!last.has(b)) last.set(b, 0);
      last.set(b, Math.max(last.get(b), b.y)); if (last.get(b) - b.y > 60) climbed++;
    }
  }
  check(`L${l} barrel routes, 10 min`, hits.every(n => n > 0) && most < 15 && (l === 1 || climbed > 0),
    `frames at each route point ${hits.join(' ')}, climbing ${climbed}, most alive ${most}`);
}

// 2. Top of the tower: holding E and jumping each barrel in time must install the backhaul
for (const l of [1, 2, 3]) {
  const g = boot(), p = g.player, N = 200; let wins = 0;
  for (let n = 0; n < N; n++) {
    g.start(l); g.game.tokens = []; g.game.antennaStates.forEach(a => { a.installed = true; });
    const top = g.LEVELS[l].platforms.at(-1).y, x = [355, 380, 405][n % 3];
    const crowded = () => g.game.barrels.some(b => Math.hypot(b.x - x, b.y - top + 16) < 90);
    for (let i = 0, warm = 900 + Math.random() * 300; i < warm || (i < 1800 && crowded()); i++) g.idle();
    Object.assign(p, { x, y: top - 24, vy: 0, dead: false, frozen: false });
    for (let i = 0; i < 1800 && !p.dead && g.game.state === 'PLAYING'; i++) {
      const jump = g.game.barrels.some(b => {
        const gap = b.vx > 0 ? p.x + 2 - (b.x + 16) : b.x - (p.x + 14);
        return b.vx && b.y + 16 > top - 60 && b.y + 16 < top + 14 && gap > -4 && gap <= Math.abs(b.vx) * 5 + 3;
      });
      g.step('KeyE', ...(jump ? ['Space'] : []));
    }
    if (g.game.state === 'LEVEL_CLEAR') wins++;
  }
  check(`L${l} top is winnable`, wins >= N * 0.93, `${wins}/${N}`);
}

// 3. Boss
{
  const g = boot(), p = g.player, G = g.game; g.start(4);
  for (let i = 0; i < 1200; i++) { G.barrels = []; G.invincibleTimer = 99; g.step('KeyX'); }
  check('boss needs licensed spectrum', G.bossHP === G.bossMaxHP, `HP ${G.bossHP}/${G.bossMaxHP} after 20 s of X`);
  let f = 0;
  while (!p.hasLicensedSpectrum && f++ < 3000) {
    const t = G.bossTokens.find(t => !t.collected);
    if (t) { p.x = t.x; p.y = t.y - 4; p.vy = 0; }
    G.barrels = []; G.invincibleTimer = 99; g.step();
  }
  check('boss license is obtainable', p.hasLicensedSpectrum, `${G.bossLicenseCollected} tokens`);
  const hit = () => { G.invincibleTimer = 0; G.barrels = [{ type: 'COMPETITOR', x: p.x, y: p.y, vx: 0, vy: 0, dir: 1, speed: 0, rotation: 0 }]; g.step(); };
  hit(); const first = !p.dead && !p.hasLicensedSpectrum; hit();
  check('boss shield lasts one hit', first && p.dead, `survives the first ${first}, dies on the second ${p.dead}`);
  g.start(4); p.hasLicensedSpectrum = true;
  for (let i = 0; i < 900 && !G.bossDefeated; i++) { G.barrels = []; G.invincibleTimer = 99; g.step('KeyX'); }
  p.hasLicensedSpectrum = false; G.invincibleTimer = 0;
  let safe = G.bossDefeated; for (let i = 0; i < 18000; i++) { g.step(); if (p.dead || G.lightningFlash > 10) safe = false; }
  check('boss falls to licensed waves, then no lightning', safe, `defeated ${G.bossDefeated}`);
}

// 4. Blocked storage must not trap the player at the initials screen
{
  const g = boot(true); g.start(1);
  g.player.score = 500; g.game.initials = 'ABC'; g.game.state = 'HIGH_SCORE_ENTRY';
  let err = ''; try { g.saveHighScore(); } catch (e) { err = e.message; }
  check('blocked storage', !err && g.game.state === 'TITLE', `state ${g.game.state} ${err}`);
}

// 5. Pausing stops the clocks; an abandoned initials screen returns to the title
{
  const g = boot(), G = g.game; g.start(1);
  G.invincibleTimer = 100; G.state = 'PAUSED'; const before = G.levelTimer;
  for (let i = 0; i < 600; i++) g.step();
  check('pause stops the clocks', G.levelTimer === before && G.invincibleTimer === 100, `levelTimer +${G.levelTimer - before}, invincibility ${G.invincibleTimer}/100`);
  g.player.score = 500; G.initials = ''; G.initialsIdle = 0; G.state = 'HIGH_SCORE_ENTRY';
  for (let i = 0; i < 1900; i++) g.step();
  check('abandoned initials screen', G.state === 'TITLE' && G.highScores[0]?.name === 'AAA', `state ${G.state}`);
}

// 6. CBRS clears every kind of barrel nearby, not the far ones
{
  const g = boot(), G = g.game, p = g.player; g.start(1); for (let i = 0; i < 30; i++) g.step();
  const at = (type, x) => ({ type, x, y: p.y, vx: 0, vy: 0, dir: 1, speed: 0, rotation: 0, life: 99 });
  G.barrels = [...['COMPETITOR', 'WEATHER', 'REGULATORY', 'STREAMING', 'BEAD'].map(t => at(t, p.x + 60)), at('COMPETITOR', p.x + 300)];
  G.tokens = [{ x: p.x, y: p.y, type: 'CBRS', collected: false }]; g.step();
  check('CBRS clears nearby barrels', G.barrels.length === 1, `${G.barrels.length} left of 6, 1 expected`);
}
process.exit(failed ? 1 : 0);
