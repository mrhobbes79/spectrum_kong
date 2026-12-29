// Self-check: node selfcheck.js [file.html]   (no dependencies, under a minute)
// Runs the game logic without a browser and exits 1 if something breaks.
const fs = require('fs'), vm = require('vm'), path = require('path');
const FILE = process.argv[2] || path.join(__dirname, 'spectrum_kong.html');
const SRC = fs.readFileSync(FILE, 'utf8').match(/<script>([\s\S]*)<\/script>/)[1] +
  '\n;globalThis.G = { LEVELS, game, player, keys, update, startGame, loadLevel, saveHighScore, render, setLang, STRINGS, BIG, SMALL, MARKS, crt: () => crt, lang: () => lang };';

function boot(blockStorage, saved = {}, search = '') {
  const any = () => new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? () => 0 : k in t ? t[k] : any(), set: () => true, apply: () => any(), construct: () => any() });
  const storage = () => { if (blockStorage) throw new Error('SecurityError'); };
  const listeners = {}, on = (t, f) => { listeners[t] = f; };
  const box = {
    console, URLSearchParams, location: { search }, setTimeout: () => 0, clearTimeout() {}, requestAnimationFrame() {}, navigator: {}, ImageData: function () {},
    window: { AudioContext: function () { return { currentTime: 0, sampleRate: 1, createOscillator: any, createGain: any, createBuffer: () => ({ getChannelData: () => [] }), createBufferSource: any, createBiquadFilter: any }; }, addEventListener: on, innerWidth: 800, innerHeight: 600, matchMedia: () => ({ matches: true }) },
    document: { getElementById: any, createElement: any, addEventListener: on, documentElement: {} },
    localStorage: { getItem: k => { storage(); return saved[k] ?? null; }, setItem: (k, v) => { storage(); saved[k] = v; } },
  };
  vm.runInNewContext(SRC, box);
  const g = box.G;
  g.page = box; g.press = (code, key = '') => listeners.keydown({ code, key, preventDefault() {} });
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
process.exit(failed ? 1 : 0);
