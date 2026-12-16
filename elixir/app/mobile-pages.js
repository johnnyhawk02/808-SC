// ---- the beat page: everything that makes the pattern, three by three: genre, beat, energy / fills, rush, velocity /
// groove, its depth, accent. Genre steps through the built-in styles (not user); a preset in the user style shows it
// with the slider at the bottom ----
const mGenres = STYLES.map((st, i) => (st.user ? -1 : i)).filter((i) => i >= 0);
mFader($('m-beat-faders'), 'genre', { min: 0, max: mGenres.length - 1, get: () => Math.max(0, mGenres.indexOf(styleIdx)),
  set: (v) => {
    setStyle(mGenres[v]); perf.beat = Math.min(perf.beat, STYLES[styleIdx].grooves.length - 1);
    if (view === 'steps') setTab('perform'); else generate();
    sendSeq(); setDirty(true); drawPerf();
  }, show: () => STYLES[styleIdx].name.replace(' ', '\n'), dflt: 0 });
// beat runs over the current style's grooves; its readout is the groove, then where it is in the list
mFader($('m-beat-faders'), 'beat', { ...pf('beat'), max: () => STYLES[styleIdx].grooves.length - 1 || 1, show: () => perfText('beat').replace(' · ', '\n') });
mFader($('m-beat-faders'), 'energy', { ...pf('energy'), show: () => perfText('energy').replace(' · ', '\n') });
mFader($('m-beat-faders'), 'fills', { ...pf('fills'), show: () => perfText('fills').replace(' · ', '\n') });
mFader($('m-beat-faders'), 'velocity', { ...pf('vel'), show: (v) => `${v}` });
mFader($('m-beat-faders'), 'groove', { ...pf('groove'), show: () => perfText('groove').replace(' ', '\n') });
mFader($('m-beat-faders'), 'depth', { ...pf('depth'), show: (v) => `${v}%` });
mFader($('m-beat-faders'), 'accent', { ...pf('accent'), show: (v) => `+${v} dB` });
// ---- the perf page's own controls: tempo and the sidechain. They live in a hidden box;
// the page shows twelve assignable slots (below, after the x/y page's lists) ----
mFader($('m-perf-src'), 'tempo', { ...pf('tempo'), show: () => `${perf.tempo}\nbpm`, travel: 2 });
// the drum 1 sidechain duck: above 0 it switches the sidechain on
const setDuck = (v) => {
  master.duck = v / 100;
  if (v > 0 && !master.duckOn) $('duck-on').click(); else sendMix();
};
const duckFader = { min: 0, max: 100, get: () => (master.duckOn ? Math.round(master.duck * 100) : 0), set: setDuck, show: (v) => (v ? v + '%' : 'off'), dflt: Math.round(MASTER0.duck * 100) };
mFader($('m-perf-src'), 'sidechain', duckFader);

// ---- sidechain faders ----
const mMaster = (box, label, key, lo, hi, step, show) => mFader(box, label, { min: lo, max: hi, step, get: () => master[key],
  set: (v) => { master[key] = v; sendMix(); }, show, dflt: MASTER0[key] });
mFader($('m-duck'), 'amount', duckFader);
mMaster($('m-duck'), 'release', 'duckRelease', 30, 600, 10, (v) => v + ' ms');
// space: drum 1 also cuts the others' frequencies where it plays (a spacer, after Trackspacer), on the same switch and release
mMaster($('m-duck'), 'space', 'space', 0, 100, 5, (v) => (v ? v + '%' : 'off'));
// and the sidechain's: how far drum 1 is turning the rest down, the same scale
const mDkSet = duckVu.set;
duckVu.set = (db) => {
  mDkSet(db);
  const d = Math.max(0, Math.min(20, db || 0));
  // (the meter: how many of thirty LEDs are lit, app/board.css .m-gr)
  $('m-dk').style.setProperty('--m', Math.ceil(Math.log1p(d) / Math.log1p(20) * 30 - 1e-6)); $('m-dk-out').textContent = `${d.toFixed(1)} dB`;
};

// ---- randomisers ----
// undo takes back the last randomise: everything puts back the reverb and song as they were (as a preset would save
// them), pattern the pattern's dials, random fx and alter fx the reverb's settings
$('m-everything').addEventListener('click', async () => {
  const was = { name: '', fx3: fx3Snapshot(), song: songSnapshot() };
  await randomEverything();
  mUndoFn = () => { useKit(was); useSong(was.song, false); setDirty(true); };
  mUndo();
});
// pattern: style, beat, energy, fills, groove and its depth rolled; the sound, tempo, rush, mixer and FX stay
const mPatGet = () => ({ style: styleIdx, beat: perf.beat, energy: perf.energy, fills: perf.fills, type: groove.type, depth: groove.depth });
function mPatSet(p) {
  setStyle(p.style);
  perf.beat = p.beat; perf.energy = p.energy; perf.fills = p.fills; groove.type = p.type; groove.depth = p.depth;
  drawUserTools();
  if (view === 'steps') setTab('perform'); else generate();
  drawGroove(); sendSeq(); setDirty(true);
}
const mRandPattern = async () => {
  await startAudio();
  const was = mPatGet();
  const P = RAND.pattern, styles = STYLES.map((st, i) => (st.user ? -1 : i)).filter((i) => i >= 0);
  const style = P.genre ? styles[mRnd(styles.length)] : styleIdx;
  mPatSet({ style, beat: mRnd(STYLES[style].grooves.length), energy: rRange(P.energyLo, P.energyHi), fills: rRange(P.fillsLo, P.fillsHi),
    type: P.groove ? GROOVE_TYPES[mRnd(GROOVE_TYPES.length)].name : groove.type, depth: P.groove ? rRange(P.depthLo, P.depthHi) : groove.depth });
  mUndoFn = () => mPatSet(was); mUndo();
};
$('m-pattern').addEventListener('click', mRandPattern);
document.querySelectorAll('[data-m-undo]').forEach((b) => b.addEventListener('click', () => {
  if (mUndoFn) { const fn = mUndoFn; mUndoFn = null; fn(); mUndo(); }
}));

