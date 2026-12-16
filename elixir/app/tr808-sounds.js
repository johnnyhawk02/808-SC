// ---- saved sounds: each sound's own presets, kept with their cached hits ----
// The sound library: every set of hits made here is kept in IndexedDB 808sc-sounds (store hits), keyed by the sound,
// its hit count and the knobs baked into them, so going back to knobs that were rendered before (a saved sound, undo,
// a beat preset loaded again) takes its hits from there at once instead of rendering again. Hits that no saved sound
// uses are trimmed to the newest T8_LIB_MAX. A saved sound is a name and the sound's knobs and parts (kept in this
// browser, localStorage 808sc-sounds); its hits stay in the library for as long as it is saved. The sound's card on the
// grid page lists its saved sounds under the parts: the name box and save keep the sound as it is now, a name loads it
// (UNDO puts the sound back), x forgets it.
const T8_LIB_DB = '808sc-sounds', T8_LIB_STORE = 'hits', T8_LIB_MAX = 80, T8_SND_KEY = '808sc-sounds';
const t8LibKey = (id, knobs, hits) => `${id}|${hits}|${T8_PARAMS[id].filter((p) => !T8_LIVE.includes(p.id))
  .map((p) => Math.round(1e4 * (typeof knobs?.[p.id] === 'number' ? knobs[p.id] : p.def))).join(',')}`;
let t8LibDbP = null;
function t8LibDo(mode, fn) {
  t8LibDbP ??= new Promise((ok, fail) => {
    const r = indexedDB.open(T8_LIB_DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(T8_LIB_STORE);
    r.onsuccess = () => ok(r.result); r.onerror = () => fail(r.error);
  });
  return t8LibDbP.then((d) => new Promise((ok, fail) => {
    const tx = d.transaction(T8_LIB_STORE, mode), req = fn(tx.objectStore(T8_LIB_STORE));
    tx.oncomplete = () => ok(req?.result); tx.onerror = tx.onabort = () => fail(tx.error);
  }));
}
const t8LibGet = (key) => t8LibDo('readonly', (st) => st.get(key)).then((e) => {
  if (!(e?.info && e.pcm)) return null;
  t8LibDates[key] = Date.now(); try { localStorage.setItem(T8_LIB_DATES, JSON.stringify(t8LibDates)); } catch (err) {}
  return e;
});
// (when each set of hits went in, kept beside them in localStorage, so trimming needn't read every set)
const T8_LIB_DATES = '808sc-sound-lib';
let t8LibDates = {}; try { t8LibDates = JSON.parse(localStorage.getItem(T8_LIB_DATES)) || {}; } catch (e) {}
async function t8LibPut(id, entry) {
  const key = t8LibKey(id, entry.info.knobs, entry.info.normal.length);
  try {
    await t8LibDo('readwrite', (st) => st.put({ info: entry.info, pcm: entry.pcm }, key));
    t8LibDates[key] = Date.now();
    await t8LibTrim();
  } catch (err) { console.warn('could not keep 808 hits in the library', err); }
}
// (the oldest hits no saved sound uses go once there are more than T8_LIB_MAX of them)
async function t8LibTrim() {
  const keep = new Set(t8Snds.map((s) => s.key)), all = await t8LibDo('readonly', (st) => st.getAllKeys());
  const keys = all.filter((k) => !keep.has(k)).sort((a, b) => (t8LibDates[a] ?? 0) - (t8LibDates[b] ?? 0));
  const old = keys.slice(0, Math.max(0, keys.length - T8_LIB_MAX));
  if (old.length) await t8LibDo('readwrite', (st) => { for (const k of old) st.delete(k); });
  const live = new Set(all.filter((k) => !old.includes(k)));
  for (const k in t8LibDates) if (!live.has(k)) delete t8LibDates[k];
  try { localStorage.setItem(T8_LIB_DATES, JSON.stringify(t8LibDates)); } catch (e) {}
}

// ---- the saved sounds ----
let t8Snds = [];
try { const a = JSON.parse(localStorage.getItem(T8_SND_KEY)); if (Array.isArray(a)) t8Snds = a.filter((s) => T8_PARAMS[s?.id] && s.name && s.knobs); } catch (e) {}
const t8SndKeep = () => { try { localStorage.setItem(T8_SND_KEY, JSON.stringify(t8Snds)); } catch (e) {} };
const t8Baked = (id) => T8_PARAMS[id].filter((p) => !T8_LIVE.includes(p.id));
const t8SndIs = (s) => t8Baked(s.id).every((p) => Math.abs((t8.values[s.id][p.id] ?? p.def) - (s.knobs[p.id] ?? p.def)) < 1e-9);
// save: the sound as it is now, under this name (the same name again replaces it). Its hits go in the library (the
// ones it plays now, or, while they are being made, the ones being made: those go in when they're done)
function t8SndSave(id, name) {
  name = (name || '').trim().slice(0, 24);
  if (!name) { let n = 1; while (t8Snds.some((s) => s.id === id && s.name === `${id} ${n}`)) n++; name = `${id} ${n}`; }
  const knobs = { ...t8.values[id] }, c = t8Custom[id];
  const own = c && t8Baked(id).every((p) => c.info.knobs?.[p.id] === knobs[p.id]);
  const s = { id, name, knobs, key: t8LibKey(id, knobs, own ? c.info.normal.length : t8Hits), date: Date.now() };
  t8Snds = t8Snds.filter((x) => !(x.id === id && x.name === name)).concat(s);
  t8SndKeep();
  if (own) t8LibPut(id, c);
  t8SndDraw();
}
// load: its knobs, and its hits from the library (rendered again only if they're gone; at the default knobs: the shipped ones)
async function t8SndLoad(s) {
  const id = s.id, c = t8Custom[id], vals = { ...s.knobs, level: t8.values[id].level };
  const hit = await t8LibGet(s.key).catch(() => null);
  if (hit && !(c && t8LibKey(id, c.info.knobs, c.info.normal.length) === s.key)) {
    t8Jobs[id]?.w?.terminate(); delete t8Jobs[id];
    if (g8Auto?.id === id) g8Auto = null;
    const entry = { info: hit.info, pcm: hit.pcm, date: Date.now() };
    t8Custom[id] = entry; t8Missing.delete(id);
    t8DbDo('readwrite', (st) => st.put(entry, id)).catch((err) => console.warn('could not save 808 cache', err));
    await t8Loading[id];
    t8Sent.delete(id); delete t8Loading[id];
    g8Quiet++;
    try { for (const p of T8_PARAMS[id]) if (typeof vals[p.id] === 'number') t8SetKnob(id, p.id, vals[p.id]); } finally { g8Quiet--; }
    t8SetModel(id, 'cached');
  } else await t8UseKnobs(id, vals);
  mDrawAll(); t8Draw();
}
function t8SndForget(s) {
  if (!confirm(`Forget the saved sound "${s.name}"?`)) return;
  t8Snds = t8Snds.filter((x) => x !== s);
  t8SndKeep(); t8SndDraw();
  t8LibTrim().catch(() => {});
}

// ---- on each sound's card (the grid page's side panel), one line under the parts: the saved sounds to pick from
// (picking one loads it), x to forget the one picked, a name box and SAVE ----
const t8SndBoxes = Object.fromEntries(T8_ORDER.map((id) => [id, []]));
for (const id of T8_ORDER) for (const card of t8Cards[id]) {
  const box = document.createElement('div');
  box.className = 'm-808-snds';
  box.innerHTML = '<span class="m-808-ptitle">saved</span>'
    + `<select class="m-808-sndpick" aria-label="${T8_NAME[id]}: saved sounds"></select>`
    + '<button class="m-808-sndx" type="button" title="Forget the saved sound picked" aria-label="forget">×</button>'
    + `<input class="m-808-sndname" type="text" maxlength="24" placeholder="name" aria-label="${T8_NAME[id]}: name to save as">`
    + '<button class="m-808-sndsave" type="button" title="Keep this sound as it is now (its knobs, parts and hits), under the name">save</button>';
  (card.querySelector('.m-808-parts') || card.querySelector('.m-808-set')).after(box);
  const nm = box.querySelector('.m-808-sndname'), pick = box.querySelector('.m-808-sndpick');
  const save = () => { t8SndSave(id, nm.value); nm.value = ''; nm.blur(); };
  box.querySelector('.m-808-sndsave').addEventListener('click', save);
  nm.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') save(); });
  pick.addEventListener('change', () => {
    const s = t8Snds[Number(pick.value)]; pick.blur();
    if (s) t8Undoable([id], () => t8SndLoad(s)); else t8SndLit();
  });
  box.querySelector('.m-808-sndx').addEventListener('click', () => { const s = t8Snds[Number(pick.value)]; if (s) t8SndForget(s); });
  t8SndBoxes[id].push(box);
}
function t8SndDraw() {
  for (const id in t8SndBoxes) for (const box of t8SndBoxes[id]) {
    const pick = box.querySelector('.m-808-sndpick'), mine = t8Snds.map((s, i) => [s, i]).filter(([s]) => s.id === id);
    const none = new Option(mine.length ? `${mine.length} saved…` : 'none yet', '');
    pick.replaceChildren(none, ...mine.map(([s, i]) => new Option(s.name, String(i))));
    pick.disabled = !mine.length;
  }
  t8SndLit();
}
// (the saved sound the sound is at now shows as picked; if it is at none of them, the count)
function t8SndLit() {
  for (const id in t8SndBoxes) for (const box of t8SndBoxes[id]) {
    const pick = box.querySelector('.m-808-sndpick'), on = t8Snds.findIndex((s) => s.id === id && t8SndIs(s));
    const v = on < 0 ? '' : String(on);
    if (pick.value !== v && document.activeElement !== pick) pick.value = v;
    box.querySelector('.m-808-sndx').disabled = on < 0;
  }
}
{ const draw = t8Draw; t8Draw = function () { draw(); t8SndLit(); }; }
t8SndDraw();
