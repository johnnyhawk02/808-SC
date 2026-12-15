// a short note under the preset menu that clears itself
let noteT;
function kitNote(t) { $('kit-msg').textContent = t; clearTimeout(noteT); if (t) noteT = setTimeout(() => { $('kit-msg').textContent = ''; }, 5000); }
// ---- preset format ----
// A preset is { v, name, fx3, song, e808, fav }: the reverb (fx3), the song (pattern, perform dials, tempo, master, ...)
// and the 808's sound (e808: every sound's knobs, mix strips and the grid's patterns). Presets from earlier versions
// may also carry fields this version no longer reads (an old sound engine's kit and crossfeed, echo and distortion
// settings): they are dropped as they're read. A song too old to have its pattern pages and rush settings is dropped
// too (the preset then loads its sound alone). build.mjs refuses a built-in preset in any other version.
const PRESET_V = 5;
const PRESET_FIELDS = ['name', 'fx3', 'song', 'fav', 'e808'];
function toCurrent(p) {
  if (!p || typeof p !== 'object') return null;
  const q = Object.fromEntries(PRESET_FIELDS.filter((f) => p[f] !== undefined).map((f) => [f, structuredClone(p[f])]));
  q.v = PRESET_V;
  if (q.song && !(q.song.pattern && q.song.stepPages && q.song.rushSet)) delete q.song;
  if (q.song && q.song.master && typeof q.song.master.space !== 'number') q.song.master.space = 0;
  return q;
}
// a preset as stored and exported, from a kit list entry
const presetData = (k) => ({ v: PRESET_V, ...Object.fromEntries(PRESET_FIELDS.map((f) => [f, k[f]])), fav: !!k.fav });
// a kit list entry from a stored, built-in or imported preset
const fromStored = (p, extra) => ({ ...structuredClone(p), fav: !!p.fav, ...extra });
// presets: the init kit, the built-in presets (favourites baked into the build), then the ones saved here
const kitList = [{ name: 'Init kit', init: true, builtin: true },
  ...BUILTIN_PRESETS.map(toCurrent).filter(Boolean).map((p) => fromStored(p, { builtin: true }))];
const kitSel = $('kit');
// saved presets: the reverb, the song (pattern, perform dials, tempo, velocity, accent, master, snare rush and its
// settings) and the 808's sound, kept in this browser
// Elixir 808 keeps its presets under its own key, apart from Elixir Desktop's (elixir-desktop-presets, on the same
// site), so neither app overwrites the other's; on first run here the ones saved in Elixir Desktop are copied over
// (read once, never written)
const SAVE_KEY = 'elixir808-presets', OLD_KEY = 'elixir-desktop-presets';
try { if (localStorage.getItem(SAVE_KEY) === null && localStorage.getItem(OLD_KEY) !== null) localStorage.setItem(SAVE_KEY, localStorage.getItem(OLD_KEY)); } catch (e) {}
// The old presets (from before a preset held the 808's sound) were all deleted once, on this
// version's first run; a copy stays under elixir808-presets-old (never read)
try {
  if (!localStorage.getItem('elixir808-presets-cleared')) {
    const old = localStorage.getItem(SAVE_KEY);
    if (old && old !== '[]') localStorage.setItem('elixir808-presets-old', old);
    localStorage.setItem(SAVE_KEY, '[]'); localStorage.removeItem('elixir808-factory-edits'); localStorage.removeItem('elixir808-favs');
    localStorage.setItem('elixir808-presets-cleared', '1');
  }
} catch (e) {}
function storedPresets() { try { return JSON.parse(localStorage.getItem(SAVE_KEY)) || []; } catch (e) { return []; } }
function storePresets() {
  const list = kitList.filter((k) => k.saved).map(presetData);
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(list)); } catch (e) {}
}
// (the ones stored here in an older format are rewritten in this one)
{
  const stored = storedPresets(), cur = stored.map(toCurrent).filter(Boolean);
  for (const p of cur) kitList.push(fromStored(p, { saved: true }));
  if (stored.some((p) => !p || p.v !== PRESET_V)) try { localStorage.setItem(SAVE_KEY, JSON.stringify(cur)); } catch (e) {}
}
function fillKits() {
  kitSel.innerHTML = '';
  const groups = [['built in', (k) => k.builtin], ['mine', (k) => k.saved]];
  for (const [label, test] of groups) {
    const g = document.createElement('optgroup'); g.label = label;
    kitList.forEach((k, i) => { if (test(k)) g.appendChild(new Option(k.name, i)); });
    if (g.children.length) kitSel.appendChild(g);
  }
}
fillKits();
// alien names from small syllables: onset + vowel + coda, two or three of them, max 8 letters
const ONSETS = ['k', 'z', 'x', 'v', 'q', 'th', 'zh', 'kr', 'gr', 'vr', 'xh', 'y', 'n', 'sk', 'l', ''];
const VOWELS = ['a', 'o', 'u', 'i', 'y', 'ae', 'oo', 'ix', 'ue', 'aa'];
const CODAS = ['', '', 'x', 'k', 'th', 'n', 'rr', 'q', 'z', 'l', 'sh'];
const pickOne = (a) => a[Math.floor(Math.random() * a.length)];
// a preset's name: two alien words
function presetName() {
  for (let tries = 0; tries < 200; tries++) {
    const name = alienName().replace(/'/g, '') + ' ' + alienName().replace(/'/g, '');
    if (name.length <= 16 && !kitList.some((k) => k.name === name)) return name;
  }
  return alienName();
}
function alienName() {
  for (let tries = 0; tries < 200; tries++) {
    const n = Math.random() < 0.6 ? 2 : 3;
    const parts = Array.from({ length: n }, (_, i) => pickOne(ONSETS) + pickOne(VOWELS) + (i === n - 1 || Math.random() < 0.4 ? pickOne(CODAS) : ''));
    let name = parts.join(Math.random() < 0.2 ? "'" : '');
    name = name[0].toUpperCase() + name.slice(1);
    if (name.length >= 4 && name.length <= 8 && !kitList.some((k) => k.name === name)) return name;
  }
  return 'Xo' + Math.floor(Math.random() * 1e6);
}
// a preset's reverb: its settings and impulse response (the defaults where it has none)
function useKit(k) {
  const P = (k.fx3 && k.fx3.params) || {};
  fx3.ir = P.ir || FX3_0.ir;
  fx3.verb = Object.fromEntries(Object.keys(FX3_0.verb).map((q) => [q, P.verb?.[q] ?? FX3_0.verb[q]]));
  sendMix();
  kitNote('');
}
kitSel.addEventListener('change', () => {
  loadPreset(kitList[Number(kitSel.value)]);
});
// bpm by the preset menu: ticked, a loaded preset brings its own tempo; unticked, the tempo stays as it is
const presetBpm = $('preset-bpm');
try { presetBpm.checked = localStorage.getItem('elixir808-preset-bpm') !== '0'; } catch (e) { /* default: ticked */ }
presetBpm.addEventListener('change', () => { try { localStorage.setItem('elixir808-preset-bpm', presetBpm.checked ? '1' : '0'); } catch (e) { /* not kept */ } });
function loadPreset(k) {
  kitSel.value = kitList.indexOf(k);
  barSync = true;
  try { useKit(k); if (k.song) useSong(k.song, !presetBpm.checked); } finally { barSync = false; }
  // (and the 808's: every sound's knobs, its mix strip and the eight patterns, app/tr808-state.js)
  if (k.e808) t8UseAll(k.e808);
  setDirty(false);
  if (playing) kitNote(`${k.name} from the next bar`);
}
// ‹ › step through the presets in menu order
function stepPreset(d) {
  const opts = [...kitSel.options], i = opts.findIndex((o) => o.value === kitSel.value);
  const o = opts[(i + d + opts.length) % opts.length];
  if (o && o.value !== kitSel.value) loadPreset(kitList[Number(o.value)]);
}
$('kit-prev').addEventListener('click', () => stepPreset(-1));
$('kit-next').addEventListener('click', () => stepPreset(1));
// a star by save once the sound or song has been changed by a randomise since the last save or load
let dirty = false;
function setDirty(d) {
  dirty = d; $('dirty').classList.toggle('on', d); // the star keeps its space so nothing shifts
  $('kit-save').setAttribute('aria-label', d ? 'Save (unsaved changes)' : 'Save');
}
function songSnapshot() {
  const copy = (a) => a.map((r) => r.slice());
  return { style: STYLES[styleIdx].name, user: STYLES[styleIdx].user && userPats.length ? structuredClone(userPats[userSlot()]) : undefined, energy: perf.energy, beat: perf.beat, fills: perf.fills,
    tempo: perf.tempo, rush: perf.rush, rushT: perf.rushT, vel: perf.vel, accent: perf.accent, view, source, groove: structuredClone(groove),
    pattern: { on: copy(pattern.on), acc: copy(pattern.acc), bar: copy(pattern.bar) }, stepPages: pages.slice(0, pageCount).map(copyPage),
    master: { ...master }, rushSet: { ...rushSet } };
}
function useSong(g, keepTempo) {
  setStyle(styleIndex(g.style));
  for (const k of ['energy', 'beat', 'fills', 'tempo', 'vel', 'accent']) if (!(keepTempo && k === 'tempo')) perf[k] = g[k];
  perf.tempo = clampTempo(perf.tempo); // presets from when the range was wider
  $('tempo').value = perf.tempo;
  if (STYLES[styleIdx].user && g.user) { const i = ensureUserPat(g.user); if (i >= 0) useUserSlot(i); }
  Object.assign(master, MASTER0, g.master); buildMaster(); // presets saved before the sidechain switch have it on
  sendMix();
  perf.rush = 0; // (the rush dials are gone from the screen, so a preset saved with the rush up loads with it off)
  perf.rushT = Number.isInteger(g.rushT) ? Math.max(0, Math.min(6, g.rushT)) : 3;
  send({ type: 'rush', v: perf.rush, t: perf.rushT });
  useRushSet(g.rushSet);
  // the dial readouts come from generate; then the saved pattern, which may have been edited by hand
  generate();
  copyInto(pattern, g.pattern);
  const sp = g.stepPages;
  sp.forEach((P, i) => copyInto(pages[i], P)); pageCount = sp.length; editPage = 0; grid = pages[0];
  drawGrid();
  sendSeq();
  if (g.view === 'steps') setTab('steps');
  setSource(g.source);
  Object.assign(groove, structuredClone(g.groove)); drawGroove(); sendSeq();
}
$('kit-save').addEventListener('click', () => {
  const k = { name: presetName(), fx3: fx3Snapshot(), song: songSnapshot(), e808: t8Snapshot(), saved: true };
  kitList.push(k); storePresets(); fillKits();
  kitSel.value = kitList.length - 1;
  setDirty(false); drawManager();
  kitNote(`saved as ${k.name}`);
});
// everything: new reverb settings (as random fx makes them), a new genre, beat, energy, fills and groove, and a new
// voice for the rush, each unless switched off in its settings (RAND.every). Save keeps it.
async function randomEverything() {
  await startAudio();
  const E = RAND.every;
  { const q = fxSnap(); mFxRandomise(q); fxUse(q); }
  // a new genre too (any built-in style, never user; unless switched off), and a beat from its grooves
  const genres = STYLES.map((st, i) => (st.user ? -1 : i)).filter((i) => i >= 0);
  if (E.genre) setStyle(genres[Math.floor(rnd() * genres.length)]);
  perf.beat = Math.floor(rnd() * STYLES[styleIdx].grooves.length); perf.energy = rRange(E.energyLo, E.energyHi); perf.fills = rRange(E.fillsLo, E.fillsHi);
  // the rush's voice: any of the seven tracks; and a new groove, at a depth within its range
  if (E.rushVoice) { perf.rushT = Math.floor(rnd() * 7); send({ type: 'rush', v: perf.rush, t: perf.rushT }); }
  if (E.groove) { groove.type = GROOVE_TYPES[Math.floor(rnd() * GROOVE_TYPES.length)].name; groove.depth = rRange(E.depthLo, E.depthHi); }
  drawGroove(); sendSeq();
  drawUserTools();
  if (view === 'steps') setTab('perform'); else generate();
  setDirty(true);
  kitNote('');
}
