// ---- the grid page: eight patterns, a lane for each of the sixteen 808 sounds, sixteen steps ----
// A tap turns a step on (normal level) or off; cmd+tap (ctrl+tap) turns its accent on or off (on an empty step, an
// accented note). The pattern buttons over the grid pick which of the eight patterns
// plays and is edited (straight away, also while playing). The lanes play instead of the tracks' pattern
// (app/player.js: lanes808), each sound on its own track for the mixer (BUS808 there). "generator" hands back to the
// beat page's generated pattern on the tracks (one 808 sound a track, t8.map); the grid shows it in the sounds' lanes,
// and the first edit copies it into the pattern picked. The patterns are kept in this browser.
// A pattern is 1 to 4 bars (up to 64 steps); the bar buttons under the grid show one bar at a time and add or take off
// bars. The patterns start as these (each lane's first 16 steps, '.' off, 'x' on, 'X' accent); 7 and 8 start empty
const G8_SEEDS = [
  { bd: 'X......x..X.....', sd: '........X.......', cp: '........X.......', ch: 'x.x.xxx.x.x.xxxx' },
  { bd: 'X..x..X...X..x..', sd: '....X.......X...', cp: '....x.......x...', ch: 'x.xxx.xxx.xxx.xx' },
  { bd: 'X.x.......x.....', sd: '....X..x.x..X...', ch: 'x.x.x.x.x.x.x...', oh: '..............X.' },
  { bd: 'X.......X.......', lt: '......x.....x.x.', mt: '.....x.....x....', ht: '..x.......x.....', sd: '....X.......X...', cb: 'x..x..x...x.....', ch: 'x.x.x.x.x.x.x.x.' },
  { bd: 'X.......X.......', lc: '...x..x....x..x.', mc: '.x.......x......', hc: 'x.....x.x...x...', rs: '....x.......x...', cl: 'x..x..x...x.x...', ma: 'x.xxx.xxx.xxx.xx' },
  { bd: 'X...X...X...X...', cp: '....X.......X...', cb: 'x..x..x...x..x..', ch: '..x...x...x...x.', cy: 'X...............' },
  {}, {},
];
const G8_N = 8, G8_STEPS = 64; // (a pattern: 1 to 4 bars of 16 steps, g8.lens; the grid shows one bar, g8.page)
const G8_IDS = T8_ORDER;
const G8_KEY = 'elixir808-pats';
const g8Empty = () => Object.fromEntries(G8_IDS.map((id) => [id, { on: new Array(G8_STEPS).fill(0), acc: new Array(G8_STEPS).fill(0) }]));
const g8FromText = (l) => {
  const L = g8Empty();
  for (const id in l) for (let s = 0; s < 16; s++) { const ch = l[id][s] || '.'; L[id].on[s] = ch === '.' ? 0 : 1; L[id].acc[s] = ch === 'X' ? 1 : 0; }
  return L;
};
const g8Clean = (src) => {
  const L = g8Empty();
  for (const id of G8_IDS) for (let i = 0; i < G8_STEPS; i++) { L[id].on[i] = src?.[id]?.on?.[i] ? 1 : 0; L[id].acc[i] = src?.[id]?.acc?.[i] ? 1 : 0; }
  return L;
};
const g8 = { mode: 'lanes', pats: G8_SEEDS.map(g8FromText), lens: new Array(G8_N).fill(1), cur: 0, page: 0, sel: 'bd', bdTop: false };
// (the pattern picked: g8.lanes)
Object.defineProperty(g8, 'lanes', { get: () => g8.pats[g8.cur], set: (L) => { g8.pats[g8.cur] = L; }, enumerable: false });
try {
  const s = JSON.parse(localStorage.getItem(G8_KEY));
  if (s && Array.isArray(s.pats)) {
    for (let i = 0; i < G8_N; i++) if (s.pats[i]) g8.pats[i] = g8Clean(s.pats[i]);
    if (s.cur >= 0 && s.cur < G8_N) g8.cur = s.cur;
    if (Array.isArray(s.lens)) for (let i = 0; i < G8_N; i++) g8.lens[i] = Math.max(1, Math.min(4, s.lens[i] | 0 || 1));
    g8.mode = s.mode === 'gen' ? 'gen' : 'lanes'; if (T8_ORDER.includes(s.sel)) g8.sel = s.sel; g8.bdTop = s.bdTop === true;
  } else {
    // (from before the eight patterns: the one pattern becomes pattern 1)
    const o = JSON.parse(localStorage.getItem('elixir808-lanes'));
    if (o?.lanes) { g8.pats[0] = g8Clean(o.lanes); if (T8_ORDER.includes(o.sel)) g8.sel = o.sel; }
  }
} catch (e) {}
const g8Save = () => { try { localStorage.setItem(G8_KEY, JSON.stringify(g8)); } catch (e) {} };
// the generator's pattern (the tracks), in the lanes: each track's hits in its 808 sound's lane
function g8FromTracks() {
  const L = g8Empty(), P = source === 'steps' ? pages[0] : pattern.pages ? pattern.pages[0] : pattern;
  for (let t = 0; t < 7; t++) {
    const lane = L[t8.map[t]]; if (!lane) continue;
    for (let s = 0; s < 16; s++) if (P.on[t][s]) { lane.on[s] = 1; lane.acc[s] = lane.acc[s] || (P.acc[t][s] ? 1 : 0); }
  }
  return L;
}
const g8Shown = () => (g8.mode === 'lanes' ? g8.lanes : g8FromTracks());
// the bars of what plays (the generator's: one)
const g8Len = () => (g8.mode === 'lanes' ? g8.lens[g8.cur] : 1);
// to the audio thread, and the sounds the lanes play load their cached hits
function g8Send() {
  if (g8.page >= g8Len()) g8.page = g8Len() - 1;
  send({ type: 'lanes808', lanes: g8.mode === 'lanes' ? g8.lanes : null, pages: g8Len() });
  if (g8.mode === 'lanes') for (const id of G8_IDS) if (g8.lanes[id].on.some(Boolean) && t8.models[id] === 'cached') t8LoadCached(id);
  g8Save();
}
// first edit: what plays becomes the lanes
function g8Take() {
  if (g8.mode === 'lanes') return;
  g8.lanes = g8FromTracks(); g8.lens[g8.cur] = 1; g8.mode = 'lanes';
}
const g8Cells = {}, g8Labs = {}, g8LabsR = {}, g8Leds = [], g8Head = document.createElement('i');
// (the grid's columns: a name, then the four beats of four steps with a gap before each and after the last, then the
// name again: 23 tracks, app/board.css .m-g8-grid; step s sits in column g8Col(s))
const g8Col = (s) => String(3 + s + (s >> 2)), G8_COL_R = '23';
{
  const box = $('m-grid');
  for (const id of G8_IDS) {
    const lab = document.createElement('button');
    lab.type = 'button'; lab.className = 'm-g8-lab'; lab.textContent = id; lab.title = `${T8_NAME[id]}: tap for its controls`;
    lab.addEventListener('click', () => g8Select(id));
    box.append(lab); g8Labs[id] = lab;
    g8Cells[id] = [];
    for (let s = 0; s < 16; s++) {
      const c = document.createElement('button');
      c.type = 'button'; c.className = 'm-g8-cell' + (s % 4 === 0 ? ' beat' : s % 4 === 3 ? ' end' : '');
      c.dataset.id = id; c.dataset.s = s;
      // (a click from the keyboard: the same as a tap)
      c.addEventListener('click', (e) => { if (e.detail === 0) { g8PaintStart(c, e); g8PaintEnd(); } });
      c.addEventListener('pointerdown', (e) => { if (e.button === 0) { e.preventDefault(); g8PaintStart(c, e); } });
      box.append(c); g8Cells[id].push(c);
    }
  }
  // the names again on the right
  for (const id of G8_IDS) {
    const lab = g8Labs[id].cloneNode(true); lab.classList.add('right'); lab.addEventListener('click', () => g8Select(id));
    box.append(lab); g8LabsR[id] = lab;
  }
  // the row of step LEDs over the lanes (the one on the step playing lit) and the playhead: an outline round the
  // column playing. Both after the lanes too, and neither takes a click
  for (let s = 0; s < 16; s++) {
    const led = document.createElement('i');
    led.className = 'm-g8-led' + (s % 4 === 0 ? ' beat' : ''); led.setAttribute('aria-hidden', 'true');
    led.style.gridRow = '1'; led.style.gridColumn = g8Col(s);
    box.append(led); g8Leds.push(led);
  }
  g8Head.className = 'm-g8-head'; g8Head.setAttribute('aria-hidden', 'true'); g8Head.hidden = true;
  box.append(g8Head);
  for (let i = 0; i < G8_N; i++) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'm-toggle'; b.textContent = String(i + 1); b.title = `pattern ${i + 1} (key ${i + 1})`;
    b.addEventListener('click', () => { if (g8.rec === i) g8RecStop(); else g8Pick(i); });
    b.addEventListener('contextmenu', (e) => { e.preventDefault(); mMenu(e, [g8.rec === i ? ['stop recording', g8RecStop] : [`record pattern ${i + 1}`, () => g8RecStart(i)]]); });
    $('m-g8-presets').append(b);
  }
  // the bars: tap one to show it (one past the end adds it, empty); "-" takes the last one off, "+" adds a copy of the one
// shown
  for (let i = 0; i < 4; i++) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'm-toggle'; b.textContent = String(i + 1);
    b.addEventListener('click', () => {
      g8Take();
      if (i >= g8.lens[g8.cur]) { const L = g8.lanes; for (const id of G8_IDS) for (let k = g8.lens[g8.cur] * 16; k < (i + 1) * 16; k++) { L[id].on[k] = 0; L[id].acc[k] = 0; } g8.lens[g8.cur] = i + 1; }
      g8.page = i; g8Send(); g8Draw();
    });
    $('m-g8-bars').append(b);
  }
  $('m-g8-less').addEventListener('click', () => { g8Take(); if (g8.lens[g8.cur] > 1) g8.lens[g8.cur]--; g8Send(); g8Draw(); });
  // "+": a new bar on the end, a copy of the bar shown, and it's shown
  $('m-g8-more').addEventListener('click', () => {
    g8Take(); const n = g8.lens[g8.cur]; if (n >= 4) return;
    const L = g8.lanes, from = g8.page * 16, to = n * 16;
    for (const id of G8_IDS) for (let s = 0; s < 16; s++) { L[id].on[to + s] = L[id].on[from + s]; L[id].acc[to + s] = L[id].acc[from + s]; }
    g8.lens[g8.cur] = n + 1; g8.page = n; g8Send(); g8Draw();
  });
  // ◀ ▶: the whole pattern (every lane, all its bars) one step earlier or later, the step pushed off one end coming round
  // to the other
  const shift = (d) => {
    g8Take(); const n = g8.lens[g8.cur] * 16, L = g8.lanes;
    for (const id of G8_IDS) for (const k of ['on', 'acc']) {
      const a = L[id][k].slice(0, n);
      for (let s = 0; s < n; s++) L[id][k][s] = a[(((s - d) % n) + n) % n];
    }
    g8Send(); g8Draw();
  };
  // (cmd or ctrl + click: a whole bar, 16 steps)
  $('m-g8-left').addEventListener('click', (e) => shift(e.metaKey || e.ctrlKey ? -16 : -1));
  $('m-g8-right').addEventListener('click', (e) => shift(e.metaKey || e.ctrlKey ? 16 : 1));
  // (the generator is gone from here: the presets button sits where it was, see the end of this file)
}
// Painting: press on a step and drag across others (any lanes). The first step decides what the drag does: a tap on an
// empty step puts notes on, on a full one takes them off; with cmd (ctrl) it puts accents on, or takes them off (the
// notes staying)
// (a step's place in the pattern: the grid's cells are steps of the bar shown, the whole pattern's carry their own, data-k)
const g8Step = (c) => (c.dataset.k !== undefined ? Number(c.dataset.k) : g8.page * 16 + Number(c.dataset.s));
let g8Paint = null; // { mode: 'on' | 'off' | 'acc' | 'unacc', done: Set }
function g8PaintCell(c) {
  if (!g8Paint || g8Paint.done.has(c)) return;
  g8Paint.done.add(c);
  const id = c.dataset.id, k = g8Step(c), L = g8.lanes[id], m = g8Paint.mode;
  if (m === 'on') { if (!L.on[k]) { L.on[k] = 1; L.acc[k] = 0; } }
  else if (m === 'off') { L.on[k] = 0; L.acc[k] = 0; }
  else if (m === 'acc') { L.on[k] = 1; L.acc[k] = 1; }
  else if (L.on[k]) L.acc[k] = 0;
  g8Send(); g8Draw();
}
function g8PaintStart(c, e) {
  g8Take();
  const id = c.dataset.id, k = g8Step(c), L = g8.lanes[id];
  const mode = e.metaKey || e.ctrlKey ? (L.on[k] && L.acc[k] ? 'unacc' : 'acc') : L.on[k] ? 'off' : 'on';
  g8Paint = { mode, done: new Set() };
  g8PaintCell(c);
  if (mode === 'on' || mode === 'acc') g8Select(id);
}
function g8PaintEnd() { g8Paint = null; }
addEventListener('pointermove', (e) => {
  if (!g8Paint) return;
  if (e.pointerType === 'mouse' && !(e.buttons & 1)) { g8PaintEnd(); return; } // (released where we didn't hear it)
  const c = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('.m-g8-cell, .m-allcell');
  if (c) g8PaintCell(c);
});
addEventListener('pointerup', g8PaintEnd); addEventListener('pointercancel', g8PaintEnd); addEventListener('blur', g8PaintEnd);
// the side panel: the controls of the sound last put on a lane (or whose name was tapped)
// (over them, a button for each sound picks which one's controls show; picking doesn't play it)
const g8Picks = {};
{
  const row = document.createElement('div'); row.className = 'm-g8-picks'; row.setAttribute('aria-label', 'sound to edit');
  for (const id of T8_ORDER) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'm-toggle'; b.textContent = id; b.title = `${T8_NAME[id]}: its controls`;
    b.addEventListener('click', () => g8Select(id));
    // (under it, a little RND: new parts and knobs for that sound, as its card's RANDOM; UNDO takes it back)
    const r = document.createElement('button');
    r.type = 'button'; r.className = 'm-g8-prnd'; r.textContent = 'rnd'; r.title = `${T8_NAME[id]}: random parts and knobs`;
    r.addEventListener('click', () => { g8Select(id); t8Undoable([id], () => t8Random(id)); });
    const cell = document.createElement('div'); cell.className = 'm-g8-pick'; cell.append(b, r);
    row.append(cell); g8Picks[id] = b;
  }
  $('m-g8-side').append(row);
}
for (const id of T8_ORDER) t8Card(id, $('m-g8-side'));
// Autocache: everything plays cached except the sound being edited. Moving one of its knobs (here or on the 808 page)
// plays it on the circuit, so its knobs are heard as they move; 2 s after the last move, or on moving away (another
// sound, or another page), it is cached at its new knobs and plays that. Just picking a sound keeps it cached.
// Picking circuit by hand keeps it on the circuit; a sound on SC stays on SC (every knob plays live there).
let g8Auto = null, g8Quiet = 0; // { id, moved }
// CPU hog (the button by the cpu readout): every sound plays on the circuit, all the time, no cached hits. The sounds
// keep their own model (t8.models) and caches; turning it off puts them back, re-caching those edited meanwhile.
const G8_HOG_KEY = '808sc-cpuhog';
let g8Hog = false, g8HogEdited = [];
try { const h = JSON.parse(localStorage.getItem(G8_HOG_KEY) || 'null'); if (h) { g8Hog = !!h.on; g8HogEdited = h.edited || []; } } catch (e) {}
const g8HogSave = () => { try { localStorage.setItem(G8_HOG_KEY, JSON.stringify({ on: g8Hog, edited: g8HogEdited })); } catch (e) {} };
function g8HogDirty(id) { if (!g8HogEdited.includes(id)) { g8HogEdited.push(id); g8HogSave(); } }
// (kept in the browser, so a reload in the middle of an edit still caches that sound)
const G8_AUTO_KEY = '808sc-autocache';
const g8AutoSave = () => { try { if (g8Auto) localStorage.setItem(G8_AUTO_KEY, JSON.stringify(g8Auto)); else localStorage.removeItem(G8_AUTO_KEY); } catch (e) {} };
let g8IdleT = 0;
const G8_IDLE_MS = 2000;
function g8Unauto() {
  clearTimeout(g8IdleT);
  const a = g8Auto; g8Auto = null; g8AutoSave();
  if (!a) return;
  if (a.moved) t8MakeCache(a.id); // (plays the circuit until its hits are ready, then cached)
  else if (t8.models[a.id] === 'circuit') g8SetModel(a.id, 'cached');
}
function g8Edit(id, moved) {
  if (g8Hog) { if (moved) g8HogDirty(id); return; } // (CPU hog: already on the circuit; cached again when it's turned off)
  if (g8Auto?.id !== id) {
    g8Unauto();
    if (t8.models[id] === 'sc') return;
    if (t8.models[id] !== 'cached' && !moved) return;
    g8Auto = { id, moved: false };
  }
  if (moved) { g8Auto.moved = true; clearTimeout(g8IdleT); g8IdleT = setTimeout(g8Unauto, G8_IDLE_MS); }
  g8AutoSave();
  if (t8.models[id] === 'cached') g8SetModel(id, 'circuit');
}
function g8Select(id) {
  if (g8Auto && g8Auto.id !== id) g8Unauto();
  g8.sel = id; g8Save(); g8Draw();
}
const g8SetKnob = t8SetKnob;
// (level and the clap's snap play live on the cached hits: no circuit, no new cache for those)
t8SetKnob = function (id, p, x, save = true) { if (save && !g8Quiet && !T8_LIVE.includes(p)) g8Edit(id, true); return g8SetKnob(id, p, x, save); };
const g8SetModel = t8SetModel;
t8SetModel = function (id, m) { if (m === 'circuit' && g8Auto?.id === id) g8Auto = null; return g8SetModel(id, m); };
// (revert puts the default knobs back: not an edit)
const g8Revert = t8Revert;
t8Revert = async function (id) { if (g8Auto?.id === id) g8Auto = null; g8Quiet++; try { return await g8Revert(id); } finally { g8Quiet--; } };
new MutationObserver(() => g8Unauto()).observe($('m'), { attributes: true, attributeFilter: ['data-page'] });
// the lanes' order: the kick at the bottom, the hats at the top (as a drum machine's rows run up the kit), or, in the
// options menu, the kick at the top
function g8Order() {
  G8_IDS.forEach((id, i) => {
    const row = String((g8.bdTop ? i + 1 : G8_IDS.length - i) + 1); // (row 1 is the step LEDs)
    g8Labs[id].style.gridRow = row; g8Labs[id].style.gridColumn = '1';
    g8LabsR[id].style.gridRow = row; g8LabsR[id].style.gridColumn = G8_COL_R;
    g8Cells[id].forEach((c, s) => { c.style.gridRow = row; c.style.gridColumn = g8Col(s); });
  });
}
function g8SetBdTop(on) { g8.bdTop = on; g8Save(); g8Order(); }
// Recording a pattern (right-click its button > record): it empties, its button says STOP (tap it to stop), and from the
// next bar what is heard (whichever pattern plays, picked with keys 1 to 8 or the buttons as usual) is written into it as
// notes, step by step; it loops over its 64 steps (4 bars), overwriting, until its button or number key is pressed
// (stopping the transport stops it too)
g8.rec = -1; g8.recPos = -1;
function g8RecStart(i) {
  g8.rec = i; g8.recPos = -1;
  g8.pats[i] = g8Empty(); g8.lens[i] = 1;
  if (g8.mode === 'lanes' && g8.cur === i) { const o = [...Array(G8_N).keys()].find((j) => j !== i && G8_IDS.some((id) => g8.pats[j][id].on.some(Boolean))); g8Pick(o ?? (i ? 0 : 1)); }
  if (!playing) $('m-play').click();
  g8Save(); g8Draw();
}
function g8RecStop() { g8.rec = -1; g8.recPos = -1; g8Save(); g8Draw(); }
// one step heard: its notes into the pattern recording
function g8RecStep(s) {
  if (g8.rec < 0) return;
  if (s < 0) { g8RecStop(); return; }
  if (g8.recPos < 0) { if (s !== 0) return; g8.recPos = 0; }
  const src = g8Shown(), k = Math.max(0, g8PlayPage) * 16 + s, R = g8.pats[g8.rec], j = g8.recPos;
  for (const id of G8_IDS) { R[id].on[j] = src[id].on[k] ? 1 : 0; R[id].acc[j] = src[id].acc[k] ? 1 : 0; }
  g8.recPos++; g8.lens[g8.rec] = Math.max(g8.lens[g8.rec], Math.ceil(g8.recPos / 16));
  if (g8.recPos % 16 === 0) g8Save();
  if (g8.recPos >= G8_STEPS) g8.recPos = 0; // (round again, over the top)
}
// keys 1 to 8 pick a pattern; the recording one's key stops the recording
function g8Key(n) { if (n === g8.rec) g8RecStop(); else g8Pick(n); }
function g8Pick(i) {
  g8.cur = i; g8.mode = 'lanes'; g8.page = 0;
  g8Send(); g8Draw();
}
let g8Now = -1, g8PlayPage = -1;
function g8Draw() {
  const L = g8Shown(), lanes = g8.mode === 'lanes', n = g8Len(), p0 = g8.page * 16;
  [...$('m-g8-side').querySelectorAll(':scope > .m-808-v')].forEach((c, i) => { c.hidden = T8_ORDER[i] !== g8.sel; });
  for (const id of T8_ORDER) { g8Picks[id].setAttribute('aria-pressed', id === g8.sel); g8Picks[id].classList.toggle('used', L[id].on.some(Boolean)); }
  for (const id of G8_IDS) {
    const used = L[id].on.some((v, k) => v && k < n * 16);
    for (const lab of [g8Labs[id], g8LabsR[id]]) { lab.classList.toggle('used', used); lab.classList.toggle('sel', id === g8.sel); }
    g8Cells[id].forEach((c, s) => {
      const on = !!L[id].on[p0 + s], acc = on && !!L[id].acc[p0 + s];
      c.classList.toggle('on', on); c.classList.toggle('acc', acc); c.classList.toggle('now', s === g8Now && g8PlayPage === g8.page);
      c.classList.toggle('picked', id === g8.sel); // (the picked sound's lane: a brighter trace)
      c.setAttribute('aria-label', `${T8_NAME[id]} step ${p0 + s + 1}${on ? acc ? ', accent' : ', on' : ''}`);
    });
  }
  // (the step LEDs and the playhead's outline: on the bar shown while it is the one playing)
  const here = g8Now >= 0 && g8PlayPage === g8.page;
  g8Leds.forEach((l, s) => l.classList.toggle('now', here && s === g8Now));
  g8Head.hidden = !here;
  if (here) g8Head.style.gridColumn = g8Col(g8Now);
  [...$('m-g8-presets').children].forEach((b, i) => { b.setAttribute('aria-pressed', lanes && i === g8.cur);
    b.textContent = g8.rec === i ? 'STOP' : String(i + 1); b.classList.toggle('rec', g8.rec === i); b.classList.toggle('used', G8_IDS.some((id) => g8.pats[i][id].on.some((v, k) => v && k < g8.lens[i] * 16))); });
  [...$('m-g8-bars').children].forEach((b, i) => {
    b.setAttribute('aria-pressed', i === g8.page); b.classList.toggle('in', i < n); b.classList.toggle('now', i === g8PlayPage && i < n);
    b.title = i < n ? `bar ${i + 1}: steps ${i * 16 + 1} to ${i * 16 + 16}` : `add bars up to ${i + 1} (${(i + 1) * 16} steps)`;
  });
  $('m-g8-less').disabled = n < 2;
  $('m-g8-more').disabled = !lanes || n >= 4;
  g8PreName();
  g8Over(!lanes);
  g8AllDraw();
  $('m-g8-what').textContent = (lanes ? `pattern ${g8.cur + 1}` : 'generator') + (g8.rec < 0 ? '' : g8.recPos < 0 ? ` · ${g8.rec + 1} records next bar` : ` · recording ${g8.rec + 1}, bar ${Math.floor(g8.recPos / 16) + 1}`);
}
// the playhead, and redraws when the generator changes the pattern
const g8Mark = markStep;
markStep = (s, bar) => { g8Mark(s); g8Now = s; g8PlayPage = s < 0 || bar === undefined ? -1 : bar % g8Len(); g8Flash(s); g8RecStep(s); if ($('m').dataset.page === 'grid' || !mWide.matches) g8Draw(); };
// each sound's name, in its controls box (here and on the 808 page) and on its pick button, lights for a moment as its
// step plays
function g8Flash(s) {
  if (s < 0) return;
  const L = g8Shown(), k = Math.max(0, g8PlayPage) * 16 + (s % 16);
  for (const id of G8_IDS) {
    if (!L[id].on[k]) continue;
    for (const n of [...(t8Cards[id] || []).map((card) => card.querySelector('.m-808-vname')), g8Picks[id], t8mNames[id]]) {
      if (!n) continue;
      n.classList.add('hit'); clearTimeout(n._hit); n._hit = setTimeout(() => n.classList.remove('hit'), 60);
    }
  }
}
// (a drag that wanders off a knob mustn't start selecting the page's text; the help's text still selects)
document.addEventListener('selectstart', (e) => { const t = e.target.nodeType === 1 ? e.target : e.target.parentElement; if (!t?.closest('.m-help-text, input, textarea')) e.preventDefault(); });
// On a laptop screen the generator has no tab of its own: while it plays (generator mode) its card lies over the step
// grid, covering it completely; back with the patterns, the card goes home to its (hidden) page
const g8Wide = matchMedia('(min-width: 1000px)');
function g8Over(on) {
  const card = document.querySelector('.m-beat-card'), over = on && g8Wide.matches;
  const home = over ? document.querySelector('.m-g8-card') : document.querySelector('[data-m-panel="beat"]');
  if (card.parentNode !== home) home.append(card);
  $('m').classList.toggle('g8-gen', over);
}
g8Wide.addEventListener('change', () => { g8Over(g8.mode === 'gen'); if (g8Wide.matches && $('m').dataset.page === 'beat') mTab('grid'); });
const g8Gen = generate;
generate = function () { const r = g8Gen.apply(this, arguments); if (g8.mode === 'gen') g8Draw(); return r; };
perfDraws.push(g8Draw);
// Cmd+C (Ctrl+C) copies the pattern playing (or the generator's) and Cmd+V (Ctrl+V) pastes it over the pattern picked:
// copy on 1, press 3, paste. (Kept in this page only, not the system clipboard.)
let g8Clip = null;
function g8Note(t) { const w = $('m-g8-what'); w.textContent = t; clearTimeout(w._t); w._t = setTimeout(g8Draw, 1200); }
addEventListener('keydown', (e) => {
  if (!(e.metaKey || e.ctrlKey) || e.altKey || e.shiftKey || e.target.closest?.('input, select, textarea') || $('m-menu')) return;
  const k = e.key.toLowerCase();
  if (k === 'c') { e.preventDefault(); g8Clip = g8Clean(g8Shown()); g8Clip.len = g8Len(); g8Note(`copied ${g8.mode === 'lanes' ? `pattern ${g8.cur + 1}` : 'the generator'}`); }
  else if (k === 'v' && g8Clip) { e.preventDefault(); g8.mode = 'lanes'; g8.lanes = g8Clean(g8Clip); g8.lens[g8.cur] = g8Clip.len; g8Send(); g8Draw(); g8Note(`pasted into pattern ${g8.cur + 1}`); }
});
M_PAGE_NAMES.grid = 'grid';
g8Order();
g8Send();
g8Draw();

// Presets on the grid page (desktop): the button under the grid names the preset and opens them in a pop-up over the
// page (the presets page's own card, moved in, so it works just as there); the prst tab goes. Close, Esc or a click
// outside shuts it. A phone keeps its presets beside the grid.
function g8PreName() { const k = kitList[Number($('kit').value)]; $('m-g8-prename').textContent = k ? k.name : '—'; }
if (!document.documentElement.classList.contains('fit')) {
  $('m-prepop').querySelector('.m-prepop-box').append(document.querySelector('.m-presets-card'));
  document.querySelector('[data-m-tab="presets"]').hidden = true;
}
const g8PreShut = () => { $('m-prepop').hidden = true; $('m-g8-pre').setAttribute('aria-pressed', false); };
function g8PreOpen() {
  $('m-prepop').hidden = false; $('m-g8-pre').setAttribute('aria-pressed', true); mDrawPresets();
  $('m-plist').querySelector('li.cur')?.scrollIntoView({ block: 'center' });
}
$('m-g8-pre').addEventListener('click', () => ($('m-prepop').hidden ? g8PreOpen() : g8PreShut()));
$('m-prepop-close').addEventListener('click', g8PreShut);
$('m-prepop').addEventListener('pointerdown', (e) => { if (e.target === $('m-prepop')) g8PreShut(); });
addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('m-prepop').hidden) { e.stopImmediatePropagation(); g8PreShut(); } }, true);
{ const draw = mDrawPresets; mDrawPresets = function () { draw.apply(this, arguments); g8PreName(); }; }
$('kit').addEventListener('change', g8PreName);
g8PreName();

// ---- CPU hog ----
{
  const setModel = t8SetModel;
  // while it's on, a sound set to cached (a cache that finished, a preset) is noted but keeps playing the circuit
  t8SetModel = function (id, m) {
    if (g8Hog && m === 'cached') { t8.models[id] = m; t8Save(); send({ type: 'model808', id, model: 'circuit' }); t8Draw(); return; }
    return setModel(id, m);
  };
  const apply = (boot) => {
    const b = $('m-hog'); b.setAttribute('aria-pressed', String(g8Hog)); b.classList.toggle('m-hog-on', g8Hog);
    if (g8Hog) { g8Unauto(); for (const id of T8_IDS) if (t8.models[id] !== 'sc') send({ type: 'model808', id, model: 'circuit' }); return; }
    if (boot) return;
    const edited = g8HogEdited; g8HogEdited = []; g8HogSave();
    for (const id of T8_IDS) {
      if (t8.models[id] !== 'cached') continue;
      if (edited.includes(id)) { send({ type: 'model808', id, model: 'circuit' }); t8MakeCache(id); } // (circuit until its new hits are ready)
      else setModel(id, 'cached');
    }
  };
  $('m-hog').addEventListener('click', () => { g8Hog = !g8Hog; g8HogSave(); apply(false); });
  apply(true);
}

// ---- the whole pattern (the WHOLE button by the bars, key W): a pop-up over the page with every bar of the pattern
// playing at once, side by side, each lane all the way along. Tap or drag to paint as on the grid (cmd: accents); a bar's
// number shows that bar on the grid and shuts the pop-up. The playhead runs along it. Close, Esc or a click outside
// shuts it ----
const g8All = { cells: {}, labs: {}, bars: [], head: document.createElement('i'), n: 0 };
// (columns: the name, then each bar as a gap and its sixteen steps; step k sits in column g8AllCol(k))
const g8AllCol = (k) => String(2 + (k >> 4) * 17 + 1 + (k & 15));
{
  const box = $('m-allgrid');
  for (let b = 0; b < 4; b++) {
    const t = document.createElement('button');
    t.type = 'button'; t.className = 'm-allbar'; t.textContent = `bar ${b + 1}`; t.title = `show bar ${b + 1} on the grid`;
    t.style.gridRow = '1'; t.style.gridColumn = `${g8AllCol(b * 16)} / span 16`;
    t.addEventListener('click', () => { g8.page = b; g8AllShut(); g8Send(); g8Draw(); });
    box.append(t); g8All.bars.push(t);
  }
  for (const id of G8_IDS) {
    const lab = document.createElement('button');
    lab.type = 'button'; lab.className = 'm-alllab'; lab.textContent = id; lab.title = `${T8_NAME[id]}: its controls`;
    lab.style.gridColumn = '1'; lab.addEventListener('click', () => g8Select(id));
    box.append(lab); g8All.labs[id] = lab;
    g8All.cells[id] = [];
    for (let k = 0; k < G8_STEPS; k++) {
      const c = document.createElement('button');
      c.type = 'button'; c.className = 'm-allcell' + (k % 4 === 0 ? ' beat' : '');
      c.dataset.id = id; c.dataset.k = k; c.style.gridColumn = g8AllCol(k);
      c.addEventListener('click', (e) => { if (e.detail === 0) { g8PaintStart(c, e); g8PaintEnd(); } });
      c.addEventListener('pointerdown', (e) => { if (e.button === 0) { e.preventDefault(); g8PaintStart(c, e); } });
      box.append(c); g8All.cells[id].push(c);
    }
  }
  g8All.head.className = 'm-allhead'; g8All.head.setAttribute('aria-hidden', 'true'); g8All.head.hidden = true;
  box.append(g8All.head);
}
function g8AllOpen() { return !$('m-allpop').hidden; } // (a function: g8Draw calls it before this part has run)
function g8AllDraw() {
  if (!g8AllOpen()) return;
  const L = g8Shown(), n = g8Len(), box = $('m-allgrid');
  // (only the pattern's bars: a column per step, a gap before each bar)
  if (g8All.n !== n) {
    g8All.n = n;
    box.style.gridTemplateColumns = `28px repeat(${n}, 10px repeat(16, minmax(0, 1fr)))`;
    g8All.bars.forEach((t, b) => { t.hidden = b >= n; });
    for (const id of G8_IDS) g8All.cells[id].forEach((c, k) => { c.hidden = k >= n * 16; });
  }
  G8_IDS.forEach((id, i) => {
    const row = String((g8.bdTop ? i + 1 : G8_IDS.length - i) + 1);
    const lab = g8All.labs[id]; lab.style.gridRow = row;
    lab.classList.toggle('used', L[id].on.some((v, k) => v && k < n * 16)); lab.classList.toggle('picked', id === g8.sel); // (not .sel: style.css has a global .sel)
    g8All.cells[id].forEach((c, k) => {
      if (k >= n * 16) return;
      const on = !!L[id].on[k], acc = on && !!L[id].acc[k];
      c.style.gridRow = row;
      c.classList.toggle('on', on); c.classList.toggle('acc', acc); c.classList.toggle('picked', id === g8.sel);
      c.setAttribute('aria-label', `${T8_NAME[id]} bar ${(k >> 4) + 1} step ${(k & 15) + 1}${on ? acc ? ', accent' : ', on' : ''}`);
    });
  });
  g8All.bars.forEach((t, b) => { t.classList.toggle('now', b === g8PlayPage); t.setAttribute('aria-pressed', b === g8.page); });
  const here = g8Now >= 0 && g8PlayPage >= 0;
  g8All.head.hidden = !here;
  if (here) g8All.head.style.gridColumn = g8AllCol(g8PlayPage * 16 + g8Now);
  $('m-allpop-title').textContent = `${g8.mode === 'lanes' ? `pattern ${g8.cur + 1}` : 'generator'} · ${n} bar${n > 1 ? 's' : ''}`;
}
function g8AllShut() { $('m-allpop').hidden = true; $('m-g8-all').setAttribute('aria-pressed', false); }
$('m-g8-all').addEventListener('click', () => {
  if (g8AllOpen()) { g8AllShut(); return; }
  if (!$('m-prepop').hidden) g8PreShut();
  if ($('m').dataset.page !== 'grid' && !document.documentElement.classList.contains('fit')) mTab('grid');
  $('m-allpop').hidden = false; $('m-g8-all').setAttribute('aria-pressed', true); g8All.n = 0; g8AllDraw();
});
$('m-allpop-close').addEventListener('click', g8AllShut);
$('m-allpop').addEventListener('pointerdown', (e) => { if (e.target === $('m-allpop')) g8AllShut(); });
addEventListener('keydown', (e) => { if (e.key === 'Escape' && g8AllOpen()) { e.stopImmediatePropagation(); g8AllShut(); } }, true);
// (it covers the grid page: another page shuts it)
new MutationObserver(() => { if ($('m').dataset.page !== 'grid') g8AllShut(); }).observe($('m'), { attributes: true, attributeFilter: ['data-page'] });
