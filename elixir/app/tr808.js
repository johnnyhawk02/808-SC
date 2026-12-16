// ---- the 808 sounds (the bench's own code, bundled as TR808 by tr808-bundle.mjs) and the 808 page ----
// The grid's lanes (app/tr808-grid.js) play the
// sixteen sounds, each on a track of the mixer (app/player.js: BUS808); the generator plays one sound a track (t8.map,
// the standard kit). Each sound plays as the circuit simulation or as cached hits, with its own knobs; the cache
// button renders a sound's hits at its current knobs in a worker, as on the bench, kept in this browser (IndexedDB
// tr808-cache, the bench's own, so caches made on either show up in both); revert brings the shipped ones back.
// Or it plays as SC, the simplified circuit (voices/sc/): every knob live, a fraction of the circuit's CPU, nothing to load.
// Models and knobs are kept in this browser, not in the presets.
const T8_IDS = TR808.VOICES.map(([id]) => id);
const T8_NAME = Object.fromEntries(TR808.VOICES.map(([id, name]) => [id, name.toLowerCase()]));
const T8_SPEC = new TR808.Kit(44100, { circuits: false }).spec(); // (no circuits: just the knob lists)
// (since 0.28.0 the made-up knobs (snap, spacing, pitch, click...) are left off: a sound shows the 808's own panel
// knobs, accent and drive, then its schematic parts (dsp/parts.js); the voices keep those knobs at their centre)
const T8_EXTRAS = false;
const T8_PARAMS = Object.fromEntries(T8_SPEC.map((v) => [v.id, v.params.filter((p) => T8_EXTRAS || !(p.extra || p.id === 'snap'))]));
const T8_LIVE = ['level', 'snap', 'accent']; // knobs cached plays live; its cached hits bake the rest in (drive too: it is in the circuit)
// the sounds in the order the grid's lanes and the 808 page show them: kick, snares and claps, toms, congas and small
// percussion, cymbals and hats
const T8_ORDER = ['bd', 'sd', 'rs', 'cp', 'lt', 'mt', 'ht', 'lc', 'mc', 'hc', 'cl', 'ma', 'cb', 'cy', 'oh', 'ch'];
const T8_KIT = ['bd', 'lt', 'ht', 'sd', 'cy', 'ch', 'oh'];
const T8_KEY = 'elixir808-tr808';
// a new cache records this many hits a voice, plain and accented each, played in random order, never the same one
// twice running (the shipped cache1/ has 1). One by default (quick); the options menu picks more
const T8_HITS_OPTS = [1, 4, 8, 16], T8_HITS_KEY = '808sc-hits';
let t8Hits = 1;
try { const n = Number(localStorage.getItem(T8_HITS_KEY)); if (T8_HITS_OPTS.includes(n)) t8Hits = n; } catch (e) {}
// shipped cached hits: cache1/, one plain and one accented hit a voice (cut from the bench's cache/ by
// test/cache-one.mjs): one folder up when served from elixir/ (locally), beside the app on the live site
const T8_CACHE_URL = new URL(location.pathname.includes('/elixir/') ? '../cache1/' : 'cache1/', location.href);

let t8PendingAuto = null; try { t8PendingAuto = JSON.parse(localStorage.getItem('808sc-autocache'))?.id ?? null; } catch (e) {}
let t8SavedVals = {}; // the sounds whose knobs were saved here (those win over the knobs their saved hits were made at)
const t8 = { map: T8_KIT.slice(), models: Object.fromEntries(T8_IDS.map((id) => [id, 'cached'])),
  values: Object.fromEntries(T8_SPEC.map((v) => [v.id, { ...Object.fromEntries(v.params.map((p) => [p.id, p.def])), ...v.values }])),
  syn: { sd: 2 } }; // (syn: which synthetic design a sound with two of them plays: the snare's 1 algorithmic, 2 circuit-layout)
try {
  const s = JSON.parse(localStorage.getItem(T8_KEY));
  if (s) {
    if (Array.isArray(s.map) && s.map.length === 7) t8.map = s.map.map((id, t) => (T8_IDS.includes(id) ? id : T8_KIT[t]));
    t8SavedVals = s.values ?? {};
    if (s.syn?.sd === 1) t8.syn.sd = 1;
    for (const id of T8_IDS) {
      // (circuit only since 0.16.0: a sound saved on synthetic comes back as circuit, playing its cached hits)
      if (['circuit', 'cached'].includes(s.models?.[id])) t8.models[id] = s.models[id];
      // (circuit plays from its cached hits; it plays the live circuit only mid-edit, so a sound left there by a
      // reload during an edit is picked up after loading, and any other goes back to its hits)
      if (t8.models[id] === 'circuit' && t8PendingAuto !== id) t8.models[id] = 'cached';
      for (const p of T8_PARAMS[id]) if (typeof s.values?.[id]?.[p.id] === 'number') t8.values[id][p.id] = s.values[id][p.id];
    }
  }
} catch (e) {}
const t8Save = () => { try { localStorage.setItem(T8_KEY, JSON.stringify(t8)); } catch (e) {} };

// ---- to the audio thread (send() queues until the audio starts) ----
const t8SendMap = () => send({ type: 'map808', map: t8.map.slice() });
for (const id of T8_IDS) {
  for (const p of T8_PARAMS[id]) send({ type: 'set808', id, param: p.id, value: t8.values[id][p.id] });
}
t8SendMap();

// cached hits: the shipped ones (fetched the first time a voice plays cached) or the ones made here
const t8Custom = {}, t8Jobs = {}, t8Sent = new Set(), t8Loading = {};
let t8Index = null;
async function t8LoadCached(id) {
  if (!t8Sent.has(id)) {
    t8Loading[id] ??= (async () => {
      await t8CustomReady;
      if (t8Custom[id]) { send({ type: 'cache808', id, info: t8Custom[id].info, pcm: t8Custom[id].pcm.slice(0) }); t8Sent.add(id); return; }
      t8Index ??= fetch(new URL('index.json', T8_CACHE_URL)).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); });
      const info = (await t8Index)[id];
      const buf = await (await fetch(new URL(`${id}.wav`, T8_CACHE_URL))).arrayBuffer();
      const pcm = TR808.readWav(buf).buffer;
      if (t8Custom[id]) return; // a cache press finished meanwhile and sent its own
      send({ type: 'cache808', id, info, pcm });
      t8Sent.add(id);
    })().catch((err) => {
      console.warn('808 cache load failed', id, err); delete t8Loading[id]; t8Missing.add(id);
      send({ type: 'model808', id, model: 'behavioural' }); // no hits: the synth model plays instead of silence
      t8Draw();
    });
    t8LoadingShow(1);
    await t8Loading[id];
    t8LoadingShow(-1);
  }
}
// "caching sounds…" by the title while any voice's hits are loading (those voices are silent until then)
let t8Pending = 0;
function t8LoadingShow(d) { t8Pending += d; const el = document.getElementById('m-loading'); if (el) el.hidden = t8Pending <= 0; }
const t8Missing = new Set(); // shipped hits that couldn't be fetched: cached falls back to the synth model
function t8SetModel(id, m) {
  t8.models[id] = m; t8Save();
  send({ type: 'model808', id, model: m });
  if (m === 'cached') t8LoadCached(id);
  t8Draw();
}

// ---- cached hits made here (as the bench's): IndexedDB tr808-cache, store hits, one entry per voice ----
const T8_DB = 'tr808-cache', T8_STORE = 'hits';
function t8Db() {
  return new Promise((ok, fail) => {
    const r = indexedDB.open(T8_DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(T8_STORE);
    r.onsuccess = () => ok(r.result); r.onerror = () => fail(r.error);
  });
}
async function t8DbDo(mode, fn) {
  const d = await t8Db();
  return new Promise((ok, fail) => {
    const tx = d.transaction(T8_STORE, mode), req = fn(tx.objectStore(T8_STORE));
    tx.oncomplete = () => { d.close(); ok(req?.result); }; tx.onerror = tx.onabort = () => { d.close(); fail(tx.error); };
  });
}
const t8CustomReady = (async () => {
  try {
    const keys = await t8DbDo('readonly', (st) => st.getAllKeys());
    const vals = await t8DbDo('readonly', (st) => st.getAll());
    keys.forEach((id, i) => {
      if (!T8_PARAMS[id] || !vals[i]?.info) return;
      t8Custom[id] = vals[i];
      // the knobs show what the cached hits were rendered at (unless this app saved its own knobs: then, if they
      // differ, the sound gets new hits after loading)
      if (!t8SavedVals[id]) for (const [p, x] of Object.entries(vals[i].info.knobs ?? {})) t8SetKnob(id, p, x, false);
    });
  } catch (err) { console.warn('no saved 808 caches (IndexedDB unavailable)', err); }
  t8Draw();
})();
// the voices playing cached load their hits now (after any saved ones are read)
for (const id in t8.syn) send({ type: 'scdesign808', id, design: t8.syn[id] });
for (const id of T8_IDS) { send({ type: 'model808', id, model: t8.models[id] }); if (t8.models[id] === 'cached' && t8.map.includes(id)) t8LoadCached(id); }

function t8SetKnob(id, p, x, save = true) {
  t8.values[id][p] = x;
  send({ type: 'set808', id, param: p, value: x });
  if (save) t8Save();
}
// the worker: the engine script (it holds TR808) and the bench's cache-worker, as a classic worker from a blob
let t8WorkerUrl = null;
function t8Worker() {
  t8WorkerUrl ??= URL.createObjectURL(new Blob([document.getElementById('engine').textContent, `
self.onmessage = ({ data: { id, values, variants } }) => {
  try {
    let last = 0;
    const { info, pcm } = TR808.buildCache(id, values, (done, total) => {
      const now = Date.now();
      if (now - last > 150 || done === total) { last = now; self.postMessage({ t: 'progress', id, done, total }); }
    }, variants);
    self.postMessage({ t: 'done', id, info, pcm: pcm.buffer }, [pcm.buffer]);
  } catch (err) { self.postMessage({ t: 'error', id, message: String(err && err.message || err) }); }
};`], { type: 'text/javascript' }));
  return new Worker(t8WorkerUrl);
}
// one worker per voice being cached, so several voices render on several cores
function t8MakeCache(id) {
  if (t8Jobs[id] && !t8Jobs[id].error) return;
  const j = (t8Jobs[id] = { done: 0, total: 0 }); t8Draw();
  const w = t8Worker(); j.w = w; j.knobs = { ...t8.values[id] };
  const fail = (msg) => {
    w.terminate(); j.error = msg; t8Draw();
    setTimeout(() => { if (t8Jobs[id] === j) { delete t8Jobs[id]; t8Draw(); } }, 6000);
  };
  w.onerror = (e) => { e.preventDefault?.(); fail(e.message || 'worker failed'); };
  w.onmessage = async ({ data: m }) => {
    if (m.t === 'progress') { j.done = m.done; j.total = m.total; t8Draw(); return; }
    if (m.t === 'error') { fail(m.message); return; }
    w.terminate(); delete t8Jobs[id];
    const entry = { info: m.info, pcm: m.pcm, date: Date.now() };
    t8Custom[id] = entry; t8Missing.delete(id);
    t8DbDo('readwrite', (st) => st.put(entry, id)).catch((err) => console.warn('could not save 808 cache', err));
    await t8Loading[id]; // a shipped load in flight must not land after ours
    t8Sent.delete(id); delete t8Loading[id];
    // (a knob moved while it rendered: those hits are old, so render again and keep the circuit meanwhile)
    if (Object.keys(t8.values[id]).some((k) => !T8_LIVE.includes(k) && t8.values[id][k] !== j.knobs[k])) { t8MakeCache(id); return; }
    if (t8.models[id] !== 'sc') t8SetModel(id, 'cached'); // (unless it was switched to synthetic meanwhile)
    else t8Draw();
  };
  w.postMessage({ id, values: { ...t8.values[id] }, variants: t8Hits });
}
// more (or fewer) hits a cache: sounds with their own hits get new ones at the new count
function t8SetHits(n) {
  t8Hits = n; try { localStorage.setItem(T8_HITS_KEY, String(n)); } catch (e) {}
  for (const id of T8_IDS) if (t8Custom[id] && t8Custom[id].info.normal.length !== n && !t8Jobs[id]) t8MakeCache(id);
  t8Draw();
}
async function t8Revert(id) {
  if (!t8Custom[id]) return;
  delete t8Custom[id];
  t8DbDo('readwrite', (st) => st.delete(id)).catch((err) => console.warn('could not delete 808 cache', err));
  await t8Loading[id];
  t8Sent.delete(id); delete t8Loading[id];
  for (const p of T8_PARAMS[id]) if (!T8_LIVE.includes(p.id)) t8SetKnob(id, p.id, p.def);
  if (t8.models[id] === 'cached') t8LoadCached(id);
  mDrawAll(); t8Draw();
}

// ---- the engine, as the keys show it: circuit (the circuit's cached hits, the live circuit while editing or while
// its hits render) or synthetic (sc) ----
const t8Eng = (id) => (t8.models[id] === 'sc' ? 'sc' : 'circuit');
// (design: for a sound with two synthetic designs, the one to play)
function t8Engine(id, e, design) {
  if (design && t8.syn[id] !== design) { t8.syn[id] = design; t8Save(); send({ type: 'scdesign808', id, design }); t8Draw(); }
  if (t8Eng(id) === e) return;
  if (e === 'sc') { t8SetModel(id, 'sc'); return; }
  t8SetModel(id, 'cached');
  t8UseKnobs(id, { ...t8.values[id] }); // (new hits if its knobs moved while it was synthetic)
}

// ---- the page: every sound in its own box, all on one page: its name (tap to hear it), circuit or cached, its knobs,
// and what its cached hits are (they're made automatically when you move off a sound) ----
async function t8Audition(id) {
  if (t8.models[id] === 'cached') await t8LoadCached(id);
  send({ type: 'hit808', id, acc: false });
}
// (a sound's box is built twice: on the 808 page and in the grid page's side panel; t8Draw keeps both)
const t8Cards = Object.fromEntries(T8_ORDER.map((id) => [id, []]));
function t8Card(id, into) {
  const card = document.createElement('div');
  card.className = 'm-808-v';
  card.innerHTML = `<div class="m-808-head"><button class="m-808-vname" type="button" title="${T8_NAME[id]}: tap to hear it">${id}</button><span class="m-808-vfull">${T8_NAME[id]}</span>`
    + '<span class="m-808-acts"><button class="m-808-rnd" type="button" title="New values for this sound\'s parts and its tone / decay / tuning knobs (level, accent and drive stay)">random</button>'
    + '<button class="m-808-fac" type="button" title="Back to a stock 808: every part at its schematic value, every knob at its default (level stays)">factory</button></span>'
    + '</div>' // (no engine keys: every sound plays the circuit since 0.16.0)
    + '<div class="m-808-set"></div>'
    + '<div class="m-808-foot"><span class="m-808-status"></span>'
    + '<button class="m-808-revert" type="button" hidden title="Forget your hits and go back to the shipped ones (default knobs)">revert</button></div>';
  into.append(card);
  card.querySelector('.m-808-vname').addEventListener('click', () => t8Audition(id));
  card.querySelectorAll('[data-m]').forEach((b) => b.addEventListener('click', () => t8Engine(id, b.dataset.m, Number(b.dataset.d) || 0)));
  card.querySelector('.m-808-revert').addEventListener('click', () => t8Revert(id));
  card.querySelector('.m-808-rnd').addEventListener('click', () => t8Undoable([id], () => t8Random(id)));
  card.querySelector('.m-808-fac').addEventListener('click', () => t8Undoable([id], () => t8Factory(id)));
  const box = card.querySelector('.m-808-set');
  for (const p of T8_PARAMS[id]) {
    if (p.part) continue;
    mFader(box, p.name.toLowerCase(), { knob: true, min: 0, max: 100, get: () => Math.round(t8.values[id][p.id] * 100), show: String, dflt: Math.round(p.def * 100),
      set: (v) => { t8SetKnob(id, p.id, v / 100); t8Draw(); mDrawAll(); } });
  }
  // its schematic parts: the designator over the value in use (x1/4 .. x4 the printed value; double-click: back to it)
  const parts = T8_PARAMS[id].filter((p) => p.part);
  if (parts.length) {
    const pb = document.createElement('div'); pb.className = 'm-808-parts';
    pb.innerHTML = '<span class="m-808-ptitle">parts</span><div class="m-808-pset"></div>';
    box.after(pb);
    const pset = pb.querySelector('.m-808-pset');
    for (const p of parts) {
      // (the dial's 0..100 covers the part's own range, lo..hi; 50 is the schematic's value)
      const toV = (d) => (d <= 50 ? 0.5 - (0.5 - p.lo) * (50 - d) / 50 : 0.5 + (p.hi - 0.5) * (d - 50) / 50);
      const toD = (v) => Math.round(v <= 0.5 ? 50 - 50 * (0.5 - v) / (0.5 - p.lo || 1) : 50 + 50 * (v - 0.5) / (p.hi - 0.5 || 1));
      mFader(pset, p.name, { knob: true, min: 0, max: 100, get: () => Math.max(0, Math.min(100, toD(t8.values[id][p.id]))), show: (d) => p.fmt(toV(d)), dflt: 50,
        set: (d) => { t8SetKnob(id, p.id, Math.round(toV(d) * 1e4) / 1e4); t8Draw(); mDrawAll(); } });
      pset.lastElementChild.title = `${p.name}: ${p.what}`;
    }
  }
  t8Cards[id].push(card);
  return card;
}
for (const id of T8_ORDER) t8Card(id, $('m-808-all'));

// random: the parts scattered around their schematic values (mostly within x2/3 .. x1.5, never past x1/2.6 .. x2.6)
// and the 808's own sound knobs anywhere in their middle; level, accent and drive stay. factory: everything back to
// stock but the level. Both go through t8UseKnobs, so the sound gets hits made for its new settings.
const T8_KEEP = ['level', 'accent', 'drive'];
function t8Random(id) {
  const g = () => { let u = 0; for (let i = 0; i < 6; i++) u += Math.random(); return (u - 3) / Math.sqrt(0.5); }; // ~N(0, 1)
  const vals = { ...t8.values[id] };
  for (const p of T8_PARAMS[id]) {
    if (T8_KEEP.includes(p.id) || T8_LIVE.includes(p.id)) continue;
    // (a part: its spread scaled to its own range, so a narrow one moves a little)
    const z = Math.max(-1, Math.min(1, g() / 2));
    vals[p.id] = p.part ? Math.round(1e4 * (0.5 + 0.6 * z * (z < 0 ? 0.5 - p.lo : p.hi - 0.5))) / 1e4
      : Math.round(100 * (0.15 + 0.7 * Math.random())) / 100;
  }
  return t8UseKnobs(id, vals).then(() => { mDrawAll(); t8Draw(); });
}
function t8Factory(id) { t8UseKnobs(id, { level: t8.values[id].level }).then(() => { mDrawAll(); t8Draw(); }); }
// (any of these is undone by UNDO: the sounds' knobs and parts as they were, and their hits to match)
function t8Undoable(ids, fn) {
  const was = Object.fromEntries(ids.map((id) => [id, { ...t8.values[id] }]));
  fn();
  mUndoFn = () => (t8RandStop(), Promise.all(ids.map((id) => t8UseKnobs(id, was[id])))).then(() => { mDrawAll(); t8Draw(); });
  mUndo();
}
// the RND pop-up's sounds row: every sound at once
// (random stops the beat, then makes new hits for the sounds the pattern playing uses first, all at once, with a
// progress bar over the page; as soon as those are made the beat starts again (if it was playing) and the other sounds
// get theirs in the background, two at a time so the audio doesn't break up. UNDO stops it all; the bar's hide just closes the bar)
let t8RandRun = 0, t8RandBox = null;
const t8Sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function t8RandStop() {
  t8RandRun++;
  if (t8RandBox) { t8RandBox.remove(); t8RandBox = null; }
}
function t8RandShow() {
  const box = document.createElement('div');
  box.className = 'm-rndwait';
  box.innerHTML = '<div class="m-rndwait-box" role="dialog" aria-label="making new sounds"><b>making new sounds</b>'
    + '<div class="m-rndwait-bar"><i></i></div><span class="m-rndwait-txt">…</span>'
    + '<button class="m-toggle m-rndwait-stop" type="button" title="Close this: the sounds carry on being made, and the beat still starts again when they\'re ready">hide</button></div>';
  ($('m') || document.body).append(box);
  box.querySelector('.m-rndwait-stop').addEventListener('click', () => { box.remove(); if (t8RandBox === box) t8RandBox = null; });
  return box;
}
// (the sounds with a step on in the pattern playing; none, or the generator playing: every sound)
function t8RandUsed() {
  const L = g8.mode === 'lanes' ? g8.lanes : null, n = 16 * (g8.lens[g8.cur] || 1);
  const used = L ? T8_ORDER.filter((id) => L[id]?.on.slice(0, n).some(Boolean)) : [];
  return used.length ? used : T8_ORDER.slice();
}
// (wait for these sounds' jobs; tick(share done 0..1, sounds ready) while waiting. false: the run was stopped)
async function t8RandWait(run, ids, tick) {
  ids = ids.filter((id) => t8Jobs[id]);
  while (run === t8RandRun) {
    let sum = 0, left = 0;
    for (const id of ids) {
      const j = t8Jobs[id];
      if (!j || j.error) { sum += 1; continue; }
      left++; sum += j.total ? j.done / j.total : 0;
    }
    tick?.(ids.length ? sum / ids.length : 1, ids.length - left, ids.length);
    if (!left) return true;
    await t8Sleep(100);
  }
  return false;
}
async function t8RandomAll() {
  t8RandStop();
  const run = ++t8RandRun;
  const wasPlaying = playing;
  if (playing) $('play').click(); // (stop the beat: nothing is heard while the circuits render)
  const first = t8RandUsed(), later = T8_ORDER.filter((id) => !first.includes(id));
  t8RandBox = t8RandShow();
  const bar = t8RandBox.querySelector('i'), txt = t8RandBox.querySelector('.m-rndwait-txt');
  await Promise.all(first.map((id) => t8Random(id)));
  const ok = await t8RandWait(run, first, (f, ready, of) => {
    const pc = Math.round(100 * f);
    bar.style.width = `${pc}%`; bar.style.setProperty('--m', Math.floor(pc * 30 / 100 + 1e-6)); // (and as LEDs lit out of thirty: app/board.css)
    txt.textContent = ready < of ? `${pc}% · ${ready} of ${of} sounds in this pattern ready` : 'done';
  });
  if (!ok) return;
  await t8Sleep(150);
  if (run !== t8RandRun) return;
  if (t8RandBox) { t8RandBox.remove(); t8RandBox = null; }
  if (wasPlaying && !playing) $('play').click();
  // the rest, in the background, two at a time
  const queue = later.slice();
  const lane = async () => {
    while (queue.length && run === t8RandRun) {
      const id = queue.shift();
      await t8Random(id);
      if (!(await t8RandWait(run, [id]))) return;
    }
  };
  await Promise.all([lane(), lane()]);
}
$('m-snd-rand').addEventListener('click', () => { t8RandStop(); t8Undoable(T8_IDS, t8RandomAll); });
$('m-snd-factory').addEventListener('click', () => { t8RandStop(); t8Undoable(T8_IDS, () => T8_IDS.forEach(t8Factory)); });
const t8KnobText = (id, knobs) => T8_PARAMS[id].filter((p) => knobs?.[p.id] !== undefined).map((p) => `${p.name.toLowerCase()} ${Math.round(knobs[p.id] * 100)}`).join(' · ');
function t8Draw() {
  document.querySelectorAll('#m-allmodels [data-all]').forEach((b) => b.setAttribute('aria-pressed', T8_IDS.every((id) => t8Eng(id) === b.dataset.all)));
  for (const id in t8Cards) for (const card of t8Cards[id]) {
    const j = t8Jobs[id], c = t8Custom[id], st = card.querySelector('.m-808-status');
    card.querySelectorAll('[data-m]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.m === t8Eng(id) && (!b.dataset.d || Number(b.dataset.d) === t8.syn[id])));
    card.querySelector('.m-808-revert').hidden = !c || !!j;
    st.classList.toggle('own', !!c && !j); st.classList.toggle('busy', !!j && !j.error); // (its lamp: lit for your own hits, blinking while they are made)
    st.title = '';
    if (j) st.textContent = j.error ? 'failed' : j.total ? `${Math.round(100 * j.done / j.total)}%` : '…';
    else if (t8Missing.has(id) && !c) st.textContent = 'no hits';
    else if (!c) st.textContent = 'shipped';
    else {
      const k = c.info.knobs ?? {}, moved = Object.keys(k).some((p) => Math.abs((t8.values[id][p] ?? k[p]) - k[p]) > 1e-9);
      st.textContent = `${moved ? 'old ' : ''}${c.info.normal.length} yours`;
      st.title = `cached plays your hits: ${t8KnobText(id, k)}${moved ? ' (knobs moved since)' : ''}`;
    }
    if (j?.error) st.title = j.error;
  }
}
// the switch on top: every sound as circuit, cached or synthetic (sc) at once; each sound can still be set on its own
const t8SetAll = (e) => { for (const id of T8_IDS) t8Engine(id, e); t8Draw(); };
document.querySelectorAll('#m-allmodels [data-all]').forEach((b) => b.addEventListener('click', () => t8SetAll(b.dataset.all)));

// the CPU readout beside it: the player's render time over the audio's time (sent every ~0.5 s from the audio thread)
function t8ShowLoad(v) {
  const el = document.getElementById('m-cpu'); if (!el) return;
  const pc = Math.round(v * 100);
  el.lastElementChild.textContent = `${pc}%`; // (the readout's label, CPU, is its first child)
  el.classList.toggle('m-cpu-hot', pc >= 80);
}
M_PAGE_NAMES.t808 = '808';
// The 808 page is hidden for now (the grid's controls panel edits every sound); true brings its tab back
const T8_PAGE = false;
if (!T8_PAGE) {
  $('m').classList.add('m-no808');
  document.querySelector('[data-m-tab="t808"]').hidden = true;
  document.querySelector('[data-m-panel="t808"]').hidden = true;
}
t8Draw();

// ---- the board's colour (options › board colour; the default a solder-mask green): any colour for the board, kept in
// this browser. The silkscreen (the type and outlines) follows it, near white on a dark board and near black on a light
// one, and the traces, lines and wells are the board's colour pulled toward the silkscreen or the dark. The default sets
// nothing here, so the stylesheet's own colours show (app/board.css). The logo prints in the silkscreen's colour ----
const T8_PANEL = '#0e3b2e', T8_PANEL_KEY = '808sc-board', T8_SPOT = '#d8b15a', T8_SPOT_KEY = '808sc-pad';
const T8_BOARD_VARS = ['--panel', '--pit', '--ink', '--muted', '--line', '--trace', '--trace-2', '--trace-hi', '--ring-hi', '--tint', '--tint-2', '--ghost', '--rule', '--glow', '--shade'];
const t8Rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const t8Lum = (rgb) => { const lin = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }; return 0.2126 * lin(rgb[0]) + 0.7152 * lin(rgb[1]) + 0.0722 * lin(rgb[2]); };
function t8Panel(hex, keep = true) {
  const h = /^#[0-9a-f]{6}$/i.test(hex || '') ? hex.toLowerCase() : T8_PANEL;
  const rgb = t8Rgb(h), dark = t8Lum(rgb) < 0.18, s = $('m').style;
  if (h === T8_PANEL) for (const v of T8_BOARD_VARS) s.removeProperty(v);
  else {
    const silk = dark ? rgb.map((c) => Math.round(255 - (255 - c) * 0.1)) : rgb.map((c) => Math.round(c * 0.11));
    const mix = (t) => `rgb(${rgb.map((c, i) => Math.round(c + (silk[i] - c) * t)).join(', ')})`, a = (x) => `rgba(${silk.join(', ')}, ${x})`;
    s.setProperty('--panel', h); s.setProperty('--glow', rgb.join(', '));
    s.setProperty('--pit', dark ? `rgb(${rgb.map((c) => Math.round(c * 0.78)).join(', ')})` : mix(0.07));
    s.setProperty('--shade', dark ? `rgba(${rgb.map((c) => Math.round(c * 0.3)).join(', ')}, .72)` : `rgba(${silk.join(', ')}, .5)`);
    s.setProperty('--ink', mix(1)); s.setProperty('--muted', mix(0.7));
    s.setProperty('--line', mix(0.45)); s.setProperty('--trace', mix(0.27)); s.setProperty('--trace-2', mix(0.13));
    s.setProperty('--trace-hi', mix(0.36)); s.setProperty('--ring-hi', mix(0.45));
    s.setProperty('--tint', a(0.07)); s.setProperty('--tint-2', a(0.12)); s.setProperty('--ghost', a(0.12)); s.setProperty('--rule', `1px solid ${mix(0.27)}`);
  }
  $('m').classList.toggle('m-dark', dark); t8SpotHot();
  // (the page round the board on a phone, and the browser's own bars, in the board's colour too)
  if (h === T8_PANEL) document.documentElement.style.removeProperty('--board'); else document.documentElement.style.setProperty('--board', h);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', h);
  $('m-panel-pick').value = h;
  if (keep) try { if (h === T8_PANEL) localStorage.removeItem(T8_PANEL_KEY); else localStorage.setItem(T8_PANEL_KEY, h); } catch {}
}
{
  const pick = document.createElement('input');
  pick.type = 'color'; pick.id = 'm-panel-pick'; pick.className = 'm-panel-pick'; pick.setAttribute('aria-label', 'Board colour'); pick.tabIndex = -1;
  $('m-opts').after(pick);
  pick.addEventListener('input', () => t8Panel(pick.value));
  let saved = null; try { saved = localStorage.getItem(T8_PANEL_KEY); } catch {}
  t8Panel(saved, false);
  $('m-set-panel').addEventListener('click', () => pick.click());
  $('m-set-panel-pink').addEventListener('click', () => t8Panel(T8_PANEL));
}
// ---- the pads' colour (options › pad colour): one colour for what is on or lit (the grid's notes, pressed keys, the
// page tab, play, the knobs' rotors), gold by default, kept in this browser. Its lit shade (the step playing, the
// knobs' lit ticks, the meters) is the same colour pulled toward white on a dark board and toward black on a light
// one, so it stands out on either, and what is printed on a pad is dark or white, whichever reads ----
function t8SpotHot() {
  const s = $('m').style, dark = $('m').classList.contains('m-dark'), hex = $('m-spot-pick')?.value || T8_SPOT;
  if (hex === T8_SPOT && dark) { s.removeProperty('--spot-hot'); return; } // (the stylesheet's own lit gold)
  s.setProperty('--spot-hot', `rgb(${t8Rgb(hex).map((c) => Math.round(dark ? c + (255 - c) * 0.55 : c * 0.62)).join(', ')})`);
}
function t8Spot(hex, keep = true) {
  const s = $('m').style;
  if (!/^#[0-9a-f]{6}$/i.test(hex || '')) hex = T8_SPOT;
  hex = hex.toLowerCase();
  if (hex === T8_SPOT) for (const v of ['--spot', '--on-spot']) s.removeProperty(v);
  else { s.setProperty('--spot', hex); s.setProperty('--on-spot', t8Lum(t8Rgb(hex)) > 0.3 ? '#111' : '#fff'); }
  $('m-spot-pick').value = hex; t8SpotHot();
  if (keep) try { if (hex !== T8_SPOT) localStorage.setItem(T8_SPOT_KEY, hex); else localStorage.removeItem(T8_SPOT_KEY); } catch {}
}
{
  const pick = document.createElement('input');
  pick.type = 'color'; pick.id = 'm-spot-pick'; pick.className = 'm-panel-pick'; pick.setAttribute('aria-label', 'Pad colour'); pick.tabIndex = -1;
  $('m-opts').after(pick);
  pick.addEventListener('input', () => t8Spot(pick.value));
  let saved = null; try { saved = localStorage.getItem(T8_SPOT_KEY); } catch {}
  t8Spot(saved, false);
  $('m-set-spot').addEventListener('click', () => pick.click());
  $('m-set-spot-ink').addEventListener('click', () => t8Spot(T8_SPOT));
}

// ---- the laptop's header: the logo opens the options menu (there is no options button), and the randomisers sit in a
// pop-up under the RND key (undo stays in the header) ----
$('m-title').addEventListener('click', (e) => { if (mWide.matches) { e.stopPropagation(); $('m-opts').click(); } });
{
  const card = document.querySelector('.m-rand-card'), key = $('m-rnd-open');
  // (the pop-up hangs under the key, its left edge on the key's, wherever the title line has put the key)
  const place = () => {
    card.style.left = card.style.top = '0px';
    const c = card.getBoundingClientRect(), k = key.getBoundingClientRect(), z = mWinZoom();
    card.style.left = `${Math.round((k.left - c.left) / z)}px`; card.style.top = `${Math.round((k.bottom - c.top) / z) + 6}px`;
  };
  const show = (on) => { $('m').classList.toggle('m-rnd-open', on); key.setAttribute('aria-pressed', on); key.setAttribute('aria-expanded', on); if (on) place(); };
  key.addEventListener('click', (e) => { e.stopPropagation(); show(!$('m').classList.contains('m-rnd-open')); });
  addEventListener('pointerdown', (e) => { if ($('m').classList.contains('m-rnd-open') && !card.contains(e.target) && !key.contains(e.target)) show(false); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') show(false); });
}

// the settings pane's button for it (the phone's way in; the laptop has it in the logo's menu)
{
  const b = $('m-set-hits'), show = () => { b.textContent = `cached hits per sound: ${t8Hits}`; };
  b.addEventListener('click', () => { t8SetHits(T8_HITS_OPTS[(T8_HITS_OPTS.indexOf(t8Hits) + 1) % T8_HITS_OPTS.length]); show(); });
  show();
}
