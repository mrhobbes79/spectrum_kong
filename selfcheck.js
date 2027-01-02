// Self-check: node selfcheck.js [file.html]   (no dependencies, under a minute)
// Runs the game logic without a browser and exits 1 if something breaks.
const fs = require('fs'), vm = require('vm'), path = require('path'), assert = require('assert');
const FILE = process.argv[2] || path.join(__dirname, 'spectrum_kong.html');
const SRC = fs.readFileSync(FILE, 'utf8').match(/<script>([\s\S]*)<\/script>/)[1] +
  '\n;globalThis.G = { LEVELS, game, player, keys, update, startGame, loadLevel, saveHighScore, render, setLang, STRINGS, BIG, SMALL, MARKS, crt: () => crt, lang: () => lang, booth, boothGame, music: () => musicPlaying };';

function boot(blockStorage, saved = {}, search = '') {
  const any = () => new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? () => 0 : k in t ? t[k] : any(), set: () => true, apply: () => any(), construct: () => any() });
  const storage = () => { if (blockStorage) throw new Error('SecurityError'); };
  const listeners = {}, on = (t, f) => { listeners[t] = f; };
  const box = {
    console, URLSearchParams, location: { search }, setTimeout: () => 0, clearTimeout() {}, requestAnimationFrame() {}, navigator: { getGamepads: () => box.pads }, pads: [], ImageData: function () {},
    Date: class extends Date { constructor(...a) { super(...(a.length ? a : [box.today ?? Date.now()])); } }, KeyboardEvent: function (type, o) { return { type, preventDefault() {}, ...o }; },
    window: { AudioContext: function () { return { currentTime: 0, sampleRate: 1, createOscillator: any, createGain: any, createBuffer: () => ({ getChannelData: () => [] }), createBufferSource: any, createBiquadFilter: any, createDynamicsCompressor: any }; }, addEventListener: on, innerWidth: 800, innerHeight: 600, matchMedia: () => ({ matches: true }) },
    document: { getElementById: any, createElement: any, addEventListener: on, dispatchEvent: e => listeners[e.type](e), documentElement: { style: {} } },
    localStorage: { getItem: k => { storage(); return saved[k] ?? null; }, setItem: (k, v) => { storage(); saved[k] = v; } },
  };
  vm.runInNewContext(SRC, box);
  const g = box.G;
  g.page = box; g.fire = (type, e) => listeners[type]({ preventDefault() {}, ...e }); g.press = (code, key = '') => listeners.keydown({ code, key, preventDefault() {} });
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
  g.player.score = 500; G.initials = ''; G.state = 'HIGH_SCORE_ENTRY';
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

// 7. Texts, by drawing every screen in every language: inside the screen and their panel, not touching, every sign in the font
{
  const g = boot(), G = g.game, p = g.player, page = g.page, bad = new Set(); let where = '', texts, panels, drawn = 0;
  const complain = m => bad.add(`${where}: ${m}`);
  const missing = (s, big) => { for (const ch of s.toUpperCase().normalize('NFD')) if (ch !== ' ' && !g.MARKS[ch] && !(big ? g.BIG : g.SMALL)[ch]) complain(`no sign for "${ch}" in "${s}"`); };
  const panel = page.panel, tab = page.tab;
  page.panel = (x, y, w, h, c) => { panels.push([x + 5, y + 5, x + w - 5, y + h - 5]); panel(x, y, w, h, c); };
  page.tab = (x, y, w, h, ...rest) => { panels.push([x + 2, y + 1, x + w - 2, y + h - 1]); tab(x, y, w, h, ...rest); };
  page.text = (s, x, y, c, { big = false, align = 'left' } = {}) => {
    const w = page.layout(s, big).w, left = Math.round(align === 'center' ? x - w / 2 : align === 'right' ? x - w : x); y = Math.round(y);
    const [x0, y0, x1, y1] = panels.findLast(b => x >= b[0] && x < b[2] && y >= b[1] && y < b[3]) || [0, 0, 400, 300];
    if (left < x0 || left + w > x1 || y < y0 || y + 7 > y1) complain(`"${s}" leaves its box`);
    missing(s, big); drawn++;
    const b = page.bmp(w + 2, 15), dots = []; page.str(b, s, 0, 4, 'W', big); b.d.forEach((v, i) => { if (v) dots.push([left + i % b.w, y - 4 + Math.floor(i / b.w)]); });
    if (dots.some(d => d[1] < 0)) complain(`"${s}" is cut at the top`);
    for (const t of texts) if (!(t.s.startsWith(s) && t.left === left && t.y === y) && dots.some(([i, j]) => t.on.has(j * 400 + i) || t.on.has((j - 1) * 400 + i) || t.on.has((j + 1) * 400 + i))) complain(`"${s}" touches "${t.s}"`);
    texts.push({ s, left, y, on: new Set(dots.map(([i, j]) => j * 400 + i)) }); return w;
  };
  const notice = page.drawNotice; // a notice covers the texts of its band, and that band is never where the game is played
  page.drawNotice = top => {
    if (G.floatingTexts.some(f => page.layout(f.text, true).w > 60)) texts = texts.filter(t => t.y < top - 8 || t.y > top + 12);
    if (G.state === 'PLAYING' && top !== (G.currentLevel === 4 ? 20 : 288)) complain(`notice over the game, at ${top}`);
    return notice(top);
  };
  const draw = (name, state, set = {}) => { where = `${lang} ${name}`; texts = []; panels = []; Object.assign(G, { state, ...set }); g.render(); };
  const LEVELS = g.LEVELS; let lang; for (lang of ['EN', 'ES', 'PT']) {
    g.setLang(lang); g.start(1); G.highScores = []; p.score = 999999; const T = k => g.STRINGS[lang][k];
    for (const s of Object.values(g.STRINGS[lang])) if (s !== T('share')) { where = lang; missing(s, false); }
    draw('language', 'LANGUAGE_SELECT'); draw('title', 'TITLE');
    draw('short help', 'INSTRUCTIONS', { helpFromPause: false, helpShort: true }); draw('help', 'INSTRUCTIONS', { helpShort: false }); draw('help from pause', 'INSTRUCTIONS', { helpFromPause: true });
    draw('game over', 'GAME_OVER', { gameOverTimer: 200 }); draw('victory', 'VICTORY', { gameOverTimer: 200 }); draw('initials', 'HIGH_SCORE_ENTRY', { initials: 'A' });
    for (const l of [1, 2, 3, 4]) {
      g.start(l); p.score = 999999; p.lives = 3 + l;
      draw(`level ${l}`, 'PLAYING'); draw(`level ${l}, other credits`, 'PLAYING', { levelTimer: 480 }); draw('pause', 'PAUSED'); draw('clear', 'LEVEL_CLEAR', { levelClearTimer: 200, timeBonus: 99999 });
      p.x = G.antennaStates[0]?.x ?? 0; p.y = (G.antennaStates[0]?.y ?? 0) - 24; p.onGround = true; draw('hold E', 'PLAYING');
      const said = k => texts.some(t => t.s === k), all = G.antennaStates.length;
      if (l < 4) for (let left = all; left >= 0; left--) {
        G.antennaStates.forEach((a, i) => { a.installed = i >= left; }); p.x = LEVELS[l].backhaulSpot.x + 6; p.y = LEVELS[l].platforms.at(-1).y - 24; draw(`backhaul, ${left} left`, 'PLAYING');
        if (!said(left > 1 ? T('antennas_left').replace('%N%', left) : left ? T('antenna_left') : T('press_e'))) complain('the backhaul does not say what is missing');
      } else for (const n of [0, 1, 2]) { G.bossLicenseCollected = n; draw(`boss, ${n} shields`, 'PLAYING'); if (!said(`${T('boss_instruction')} ${n}/3`)) complain('no shield counter'); }
    }
    p.hasLicensedSpectrum = true; draw('boss, licensed', 'PLAYING'); G.bossDefeated = true; draw('boss down', 'PLAYING');
    for (const l of [1, 4]) { g.start(l); for (const s of [ 'instr_shoot', 'network_up', 'latency_msg', 'part96', 'spectrum_licensed', 'tower_load', 'license_suspended', 'barrel_regulatory', 'copied', 'copy_failed'].map(T).concat(T('site_survey') + ' +500', T('boss_instruction') + ' 2/3'))
      draw('notice', 'PLAYING', { floatingTexts: [{ x: 400, y: 300, text: s, color: '#FFF', life: 40, maxLife: 80 }] }); }
    draw('copied', 'GAME_OVER', { gameOverTimer: 200, floatingTexts: [{ x: 400, y: 400, text: T('copy_failed'), color: '#FFF', life: 40, maxLife: 60 }] }); G.floatingTexts = [];
  }
  check('texts fit, EN ES PT', drawn > 1000 && !bad.size, `${drawn} texts drawn, ${bad.size} problems${[...bad].map(m => '\n       ' + m).join('')}`);
}

// 8. CRT: on by default, switched from the title and from the pause menu, saved
{
  const saved = {}, now = () => boot(false, saved).crt(), first = now();
  let g = boot(false, saved); g.game.state = 'TITLE'; g.press('KeyC'); const title = !g.crt() && !now();
  g = boot(false, saved); g.start(1); g.press('KeyP'); g.press('ArrowDown'); g.press('ArrowDown'); g.press('Space'); const pause = g.crt() && now();
  const blocked = boot(true); blocked.game.state = 'TITLE'; blocked.press('KeyC');
  check('CRT setting is saved', first && title && pause && !blocked.crt(), `default ${first}, off from title ${title}, on from pause ${pause}, works with blocked storage ${!blocked.crt()}`);
}

// 9. Abandoned screens go back to the title and keep a good score; a key starts the count again
{
  const out = [];
  for (const [state, limit, saves] of [['GAME_OVER', 1800, 1], ['VICTORY', 1800, 1], ['LEVEL_CLEAR', 1800, 1], ['HIGH_SCORE_ENTRY', 1800, 1], ['PAUSED', 7200, 0], ['INSTRUCTIONS', 7200, 0]]) {
    const g = boot(), G = g.game, wait = n => { for (let i = 0; i < n; i++) g.update(); }; g.start(1); g.player.score = 500; G.state = state;
    wait(limit - 10); g.press('KeyQ'); wait(limit - 10); const kept = G.state === state; wait(20);
    if (!kept || G.state !== 'TITLE' || G.highScores.length !== saves) out.push(`${state}: stayed ${kept}, then ${G.state}, scores ${G.highScores.length}`);
  }
  const g = boot(); g.start(1); for (let i = 0; i < 9000; i++) { g.player.lives = 3; g.game.invincibleTimer = 99; g.update(); }
  if (g.game.state !== 'PLAYING') out.push('left a game in play');
  check('abandoned screens', !out.length, out.join('; ') || '30 s, 2 min in pause and help');
}

// 10. Short help only before the first game; the full one on H
{
  const saved = {}, title = () => { const g = boot(false, saved); g.game.state = 'TITLE'; return g; };
  let g = title(); g.press('Space'); const short = g.game.state === 'INSTRUCTIONS' && g.game.helpShort; g.press('Space'); const plays = g.game.state === 'PLAYING';
  g = title(); g.press('Space'); const direct = g.game.state === 'PLAYING';
  g = title(); g.press('KeyH'); const full = g.game.state === 'INSTRUCTIONS' && !g.game.helpShort;
  // A booth: the screen left alone goes back to the title, and the next visitor gets the short help again, once
  let booth = true;
  for (const state of ['GAME_OVER', 'VICTORY', 'LEVEL_CLEAR', 'HIGH_SCORE_ENTRY', 'PAUSED', 'INSTRUCTIONS']) {
    g = title(); g.press('Space'); g.game.state = state; for (let i = 0; i < 7300 && g.game.state !== 'TITLE'; i++) g.update();
    g.press('Space'); booth &&= g.game.state === 'INSTRUCTIONS' && g.game.helpShort; g.press('Space'); g.game.state = 'TITLE'; g.press('Space'); booth &&= g.game.state === 'PLAYING';
  }
  check('first help', short && plays && direct && full && booth, `short first ${short}, then plays ${plays}, next time direct ${direct}, full on H ${full}, again after an abandoned screen ${booth}`);
}

// 11. Secret codes: typed on the title without setting off its keys (C is the CRT, H the help)
{
  const type = (g, word) => { for (const ch of word) g.press('Key' + ch, ch.toLowerCase()); }, on = (state, word) => { const g = boot(); g.game.state = state; type(g, word); return g; };
  const quiet = (g, state) => g.game.state === state && g.crt();
  const codes = ['TITLE', 'LANGUAGE_SELECT'].every(s => { const m = on(s, 'XXMICHELADA'), w = on(s, 'WISPA'); return quiet(m, s) && m.game.invincibleTimer === 1800 && quiet(w, s) && w.game.rainbowMode; });
  const keys = !on('TITLE', 'C').crt() && on('TITLE', 'H').game.state === 'INSTRUCTIONS' && on('TITLE', 'MICHELADAH').game.state === 'INSTRUCTIONS' && !on('TITLE', 'MICHELADAC').crt();
  check('secret codes', codes && keys, `both work with no side effects ${codes}, C and H still work ${keys}`);
}

// 12. ?lang= from the linking page: the selector opens on it, a saved choice wins, and only a choice is saved
{
  const open = (search, saved = {}, blocked = false) => { const g = boot(blocked, saved, search); return { g, saved, is: code => g.lang() === code && g.page.document.documentElement.lang === code.toLowerCase() && g.game.state === 'LANGUAGE_SELECT' }; };
  const valid = ['EN', 'ES', 'PT'].every(c => { const o = open('?lang=' + c.toLowerCase()); return o.is(c) && !('spectrumKongLang' in o.saved) && open('?lang=' + c.toLowerCase(), {}, true).is(c); });
  const invalid = ['', '?lang=', '?lang=fr', '?lang=es-MX', '?lang=__proto__', '?lang=%E0%A4%A', '?x=es'].every(s => open(s).is('EN'));
  const o = open('?lang=es'); o.g.press('Space'); const confirmed = o.g.game.state === 'TITLE' && o.g.lang() === 'ES' && !('spectrumKongLang' in o.saved);
  o.g.press('ArrowRight'); const wins = o.saved.spectrumKongLang === 'PT' && open('?lang=es', o.saved).is('PT') && open('?lang=es', { spectrumKongLang: 'EN' }).is('EN') && open('?lang=es', { spectrumKongLang: 'XX' }).is('ES');
  check('language from the link', valid && invalid && confirmed && wins, `valid ${valid}, invalid ${invalid}, not saved by itself ${confirmed}, saved choice wins ${wins}`);
}

// 13. Booth mode
const stand = {
  key: 'boothSpectrumKong',
  own: { spectrumKongLang: 'PT', spectrumKongHelp: 'seen', spectrumKongCrt: 'off', spectrumKongScores: '[{"name":"OWN","score":9}]' },
  turnStates: ['PLAYING', 'PAUSED', 'INSTRUCTIONS', 'LEVEL_CLEAR'],
  boot({ store = {}, search = '?booth=1&lang=es', blocked = false, now }) {
    const used = [], log = k => { used.push(k); }, spy = new Proxy(store, { get: (t, k) => (log(k), t[k]), set: (t, k, v) => (log(k), t[k] = v, true) });
    const g = boot(blocked, spy, search), { game, player, page } = g; page.today = now;
    return {
      booth: g.booth, used, fire: g.fire, step: n => { for (let i = 0; i < n; i++) g.update(); }, lang: g.lang, setScore: n => { player.score = n; }, end: () => { game.state = 'GAME_OVER'; },
      keep() { Object.assign(player, { lives: 3, x: 790, y: 60, vy: 0, dead: false }); game.invincibleTimer = 99; },
      goto(state) { game.state = state; if (state === 'INSTRUCTIONS') game.helpFromPause = true; },
      combo(n = 125) { for (const code of ['ControlLeft', 'ShiftLeft', 'KeyB']) g.fire('keydown', { code, key: code, ctrlKey: true, shiftKey: true }); this.step(n); for (const code of ['KeyB', 'ShiftLeft', 'ControlLeft']) g.fire('keyup', { code }); },
      title: () => game.state === 'TITLE' && !g.music(), paused: () => game.state === 'PAUSED', cheats: () => game.rainbowMode || game.invincibleTimer > 600, now: t => { page.today = t; }, pads: p => { page.pads = p; }, render: g.render, page,
    };
  },
};
// BOOTH MODE: the same checks in Spectrum Kong and WISP Runner; `stand` adapts each game
{
  const DAY = 86400000, T0 = new Date(2027, 2, 10, 12).getTime(), KEY = stand.key;
  const open = (o = {}) => {
    const s = stand.boot({ now: T0, ...o }); s.b = s.booth;
    s.tap = (code, key = code, more = {}) => { s.fire('keydown', { code, key, ...more }); s.step(2); s.fire('keyup', { code, key }); };
    s.begin = () => { s.tap('KeyJ', 'j'); s.step(60); s.tap('KeyJ', 'j'); assert.strictEqual(s.b.phase, 'play'); return s; };
    s.finish = score => { s.begin(); s.setScore(score); s.end(); s.step(61); assert.strictEqual(s.b.phase, 'over'); return s; };
    s.sign = () => { s.tap('KeyJ', 'j'); s.step(60); };
    s.names = date => s.b.board(date).map(r => r.name + r.score).join(' ');
    return s;
  };
  // The player's own saves: not read, not written. Without the switch there is no booth at all
  {
    const own = stand.own, store = { ...own }, s = open({ store }); s.finish(500); s.sign(); s.tap('KeyZ', 'z'); s.tap('Enter'); s.step(1900);
    assert.deepStrictEqual({ ...store, [KEY]: undefined }, { ...own, [KEY]: undefined }); assert.deepStrictEqual([...new Set(s.used)], [KEY]); assert.strictEqual(s.names(), 'ZAA500');
    for (const search of ['', '?lang=es', '?booth=0', '?booth=']) { const off = stand.boot({ search, store: { ...own } }); off.step(5); assert.strictEqual(off.booth, null, search); assert(!off.used.includes(KEY), search); }
    const broken = open({ blocked: true }); broken.finish(500); broken.sign(); broken.tap('Enter'); assert.deepStrictEqual([broken.b.saved, broken.names(), broken.b.phase], [false, 'AAA500', 'attract']);
    for (const junk of ['{oops', '7', 'null', '{"rev":1}', '{"rev":1,"days":{"2027-03-10":[{"name":"<b>","score":9},{"name":"OKK","score":"x"},null],"__proto__":[]}}']) assert.strictEqual(open({ store: { [KEY]: junk } }).names(), '', junk);
    console.log('ok   booth: own saves untouched, off without the switch');
  }
  // One clock of 150 s, whatever the player does
  for (const state of stand.turnStates) {
    const s = open().begin(); s.step(10); s.goto(state); let n = 12;
    s.fire('keydown', { code: 'F13', key: 'F13' }); // a held key: never idle
    while (s.b.phase === 'play' && n < 20000) { s.keep(); s.step(1); n++; }
    assert(n >= 8995 && n <= 9005, `${state}: ${n} steps`); assert(s.b.timeUp); s.fire('keyup', { code: 'F13', key: 'F13' });
  }
  console.log(`ok   booth: 150 s in ${stand.turnStates.join(', ')}`);
  // 30 s without keys: attract, in the language of the launcher, from every screen. A finished turn stays as AAA; one left halfway does not count
  {
    const screens = { attract: s => s, help: s => { s.tap('KeyJ', 'j'); return s; }, over: s => s.finish(700), initials: s => { s.finish(700); s.sign(); return s; }, staff: s => { s.begin(); s.combo(); assert(s.b.staff); return s; } };
    for (const state of stand.turnStates) screens[state] = s => { s.begin(); s.setScore(700); s.goto(state); return s; };
    for (const name in screens) {
      const s = open(); s.tap('ArrowRight'); assert.strictEqual(s.lang(), 'PT'); screens[name](s); s.tap('F13'); // the last key
      const phase = s.b.phase; s.step(1780); assert.strictEqual(s.b.phase, phase, `${name} left early`); assert.strictEqual(s.lang(), 'PT');
      s.step(25); assert.deepStrictEqual([s.b.phase, s.lang(), s.b.staff, s.title()], ['attract', 'ES', null, true], name);
      assert.strictEqual(s.names(), name === 'over' || name === 'initials' ? 'AAA700' : '', name);
    }
    const s = open().finish(700); s.fire('keydown', { code: 'KeyX', key: 'x' }); for (let i = 0; i < 1900; i++) { s.fire('keydown', { code: 'KeyX', key: 'x', repeat: true }); s.step(1); } assert.strictEqual(s.b.phase, 'attract', 'something lying on the keyboard');
    console.log(`ok   booth: 30 s idle in ${Object.keys(screens).join(', ')}`);
  }
  // Top five, ties below, arrows only, and a new day starts empty with the old one still readable
  {
    const store = {}, s = open({ store });
    for (const n of [500, 400, 300, 200, 100]) { s.finish(n); s.tap('KeyJ', 'j'); for (let i = 0; i < 5; i++) s.tap('Space'); assert.deepStrictEqual([s.b.phase, s.b.slot], ['initials', 0], 'still hitting SPACE'); s.step(60); s.tap('ArrowUp'); s.tap('ArrowRight'); s.tap('ArrowDown'); s.tap('Space'); s.tap('ArrowDown'); s.tap('Space'); assert.strictEqual(s.b.phase, 'attract'); }
    assert.strictEqual(s.names(), 'B99500 B99400 B99300 B99200 B99100');
    for (const n of [50, 100]) { s.finish(n); s.tap('KeyJ', 'j'); assert.strictEqual(s.b.phase, 'attract', 'sixth'); }
    s.finish(400); assert.strictEqual(s.b.rank(), 3); s.sign(); for (const c of 'r2d') s.tap('Key', c); assert.strictEqual(s.b.withPlayer().map(r => r.name).join(), 'B99,B99,R2D,B99,B99'); s.tap('Enter'); assert.strictEqual(s.b.lit(), 2); s.step(480); assert.strictEqual(s.b.lit(), -1); assert.strictEqual(s.names(), 'B99500 B99400 R2D400 B99300 B99200');
    assert.strictEqual(open({ store }).names(), s.names(), 'after a restart');
    s.now(T0 + DAY); s.step(1); assert.strictEqual(s.names(), ''); s.finish(10); s.sign(); s.tap('Enter');
    assert.deepStrictEqual([s.names(), s.b.dates().join(), s.names('2027-03-10').length], ['AAA10', '2027-03-11,2027-03-10', 34]);
    // Staff panel: 2 s, two ENTERs, only today
    s.combo(100); assert(!s.b.staff); s.combo(); assert(s.b.staff); s.tap('ArrowLeft'); assert.strictEqual(s.b.staff.day, 1);
    s.tap('ArrowDown'); s.tap('Enter'); s.tap('ArrowDown'); s.tap('ArrowDown'); s.tap('Enter'); assert.strictEqual(s.names(), 'AAA10', 'one ENTER, twice interrupted'); s.tap('ArrowLeft'); s.tap('Enter'); assert.deepStrictEqual([s.b.staff.sure, s.b.staff.day], [true, 0], 'what will be cleared is on screen'); s.tap('Enter'); assert.deepStrictEqual([s.names(), s.names('2027-03-10').length], ['', 34]);
    s.tap('Escape'); assert.deepStrictEqual([s.b.staff, s.b.phase], [null, 'attract']);
    s.begin(); const c = s.b.clock; s.combo(); const frozen = s.b.clock; s.step(300); assert.strictEqual(s.b.clock, frozen); s.tap('Enter'); s.step(5); assert(s.b.clock < frozen && s.b.phase === 'play' && frozen < c);
    console.log('ok   booth: board, initials, new day, staff panel');
  }
  // Typed codes do nothing; the gamepad presses the same keys
  {
    for (const code of ['WISPA', 'MICHELADA', 'CAMBALACHE']) { const s = open(); for (const ch of code) s.tap('Key' + ch, ch.toLowerCase()); assert(!s.cheats(), code); }
    const s = open(), press = (i, axes = [0, 0]) => { s.pads([{ buttons: Array.from({ length: 17 }, (_, k) => ({ pressed: k === i })), axes }]); s.step(3); s.pads([]); s.step(3); };
    press(8); assert.strictEqual(s.b.phase, 'help'); s.step(60); press(0); assert.strictEqual(s.b.phase, 'play');
    press(9); assert(s.paused()); press(9); assert(!s.paused());
    s.setScore(900); s.end(); s.step(61); press(0); s.step(60); assert.match(s.b.hint(), /A: siguiente/); press(-1, [0, -1]); press(0); press(13); press(0); assert.deepStrictEqual([s.b.phase, s.b.slot], ['initials', 2]); assert.match(s.b.hint(), /A: guardar/); s.tap('ArrowUp'); assert.match(s.b.hint(), /ENTER guarda/); press(13); press(0); assert.strictEqual(s.names(), 'B9A900'); assert(!s.b.padUsed);
    // A stuck modifier blocks for 5 s, then anybody can play; the staff panel still opens and its B starts nothing
    for (const [code, flag] of [['ControlLeft', 'ctrlKey'], ['AltLeft', 'altKey'], ['MetaLeft', 'metaKey']]) {
      const s = open(), on = { [flag]: true }; s.fire('keydown', { code, key: code, ...on }); s.step(10); s.tap('KeyJ', 'j', on); assert.strictEqual(s.b.phase, 'attract', code); s.step(300);
      if (flag === 'ctrlKey') { s.fire('keydown', { code: 'ShiftLeft', key: 'Shift', ...on, shiftKey: true }); s.fire('keydown', { code: 'KeyB', key: 'B', ...on, shiftKey: true }); assert.strictEqual(s.b.phase, 'attract'); s.step(125); assert(s.b.staff); s.fire('keyup', { code: 'KeyB' }); s.fire('keyup', { code: 'ShiftLeft' }); s.tap('Enter', 'Enter', on); assert(!s.b.staff); }
      s.tap('KeyJ', 'j', on); s.step(60); s.tap('KeyJ', 'j', on); assert.strictEqual(s.b.phase, 'play', code); s.step(1805); assert.strictEqual(s.b.phase, 'attract', code + ' is not a visitor');
    }
    console.log('ok   booth: codes off, gamepad, stuck modifiers');
  }
}

// 14. Booth mode texts: in the font, inside their panel and not on each other, with a full board and with an empty one
{
  const bad = new Set(); let drawn = 0;
  for (const lang of ['en', 'es', 'pt']) for (const full of [false, true]) {
    const rows = ['WWW', 'M8W', 'R2D', 'ANA', 'AAA'].map((name, i) => ({ name, score: 999999 - i })), data = JSON.stringify({ rev: 1, days: full ? { '2027-03-08': rows, '2027-03-09': rows, '2027-03-10': rows } : {} });
    const s = stand.boot({ store: { boothSpectrumKong: data }, search: '?booth=1&lang=' + lang, now: new Date(2027, 2, 10).getTime() }), { page, booth } = s; let boxes = [], panels = [];
    const { panel, tab, dim } = page;
    page.dim = a => { boxes = []; panels = []; dim(a); }; // what is under the veil does not count
    page.panel = (x, y, w, h, c) => { if (w === 400) boxes = panels = []; panels = [...panels, [x + 5, y + 5, x + w - 5, y + h - 5]]; panel(x, y, w, h, c); }; // a full panel covers the rest
    page.tab = (x, y, w, h, ...o) => { panels.push([x + 2, y + 1, x + w - 2, y + h - 1]); tab(x, y, w, h, ...o); };
    page.text = (t, x, y, c, { big = false, align = 'left', size = 1 } = {}) => {
      const w = page.layout(t, big).w * size, h = 7 * size, l = Math.round(align === 'center' ? x - w / 2 : align === 'right' ? x - w : x), me = [l, y, l + w, y + h], where = `${lang} ${booth.staff ? 'staff' : booth.phase}: "${t}"`; drawn++;
      const [x0, y0, x1, y1] = panels.findLast(b => l >= b[0] && l < b[2] && y >= b[1] && y < b[3]) || [0, 0, 400, 300];
      if (l < x0 || l + w > x1 || y < y0 || y + h > y1) bad.add(where + ' leaves its box');
      for (const b of boxes) if (l < b[2] && l + w > b[0] && y < b[3] && y + h > b[1]) bad.add(where + ' on ' + b[4]);
      for (const ch of t.toUpperCase().normalize('NFD')) if (ch !== ' ' && !page.G.MARKS[ch] && !(big ? page.G.BIG : page.G.SMALL)[ch]) bad.add(where + ' has no sign for ' + ch);
      boxes.push([...me, t]); return w;
    };
    const look = () => { boxes = []; panels = []; s.render(); };
    look(); s.step(500); look(); s.fire('keydown', { code: 'KeyJ', key: 'j' }); s.fire('keyup', { code: 'KeyJ' }); look(); s.step(61); s.fire('keydown', { code: 'KeyJ', key: 'j' }); s.fire('keyup', { code: 'KeyJ' }); look();
    s.goto('PAUSED'); look(); s.goto('INSTRUCTIONS'); look(); s.setScore(1e6); page.G.boothGame.end(); booth.timeUp = true; s.step(1); page.G.game.gameOverTimer = 200; look(); s.step(61); s.fire('keydown', { code: 'KeyJ', key: 'j' }); look(); booth.padUsed = true; look(); booth.slot = 2; look();
    s.combo(); booth.staff.day = full ? 1 : 0; booth.saved = false; look(); booth.staff.sure = true; look();
  }
  check('booth texts fit, EN ES PT', drawn > 400 && !bad.size, `${drawn} texts drawn, ${bad.size} problems${[...bad].map(m => '\n       ' + m).join('')}`);
}
process.exit(failed ? 1 : 0);
