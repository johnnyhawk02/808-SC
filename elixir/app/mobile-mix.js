// ---- the fx page: the reverb send's settings on faders (no distortion or compressor since 0.19.0; random
// fx and alter fx are on the perf page) ----
const fxF = (box, label, A) => mFader($(box), label, { min: A.min, max: A.max, step: A.step || 1, get: A.get, set: (v) => { A.set(v); setDirty(true); }, show: A.show, dflt: A.dflt });
// the reverb: the IR (picked in its header, app/irverb.js), pre-delay, length (how much of the IR), low cut, tone (a
// low-pass), width and gate; each 808 sound's send to it is on its mix strip (app/tr808-mix.js)
const verbP = (k, show) => ({ min: 0, max: 127, get: () => (fx3.verb || (fx3.verb = { ...FX3_0.verb }))[k] ?? FX3_0.verb[k], set: (v) => { fx3.verb[k] = v; sendMix(); }, show, dflt: FX3_0.verb[k] });
const hz = (f) => (f >= 1000 ? `${(f / 1000).toFixed(f < 10000 ? 1 : 0)}k` : String(Math.round(f)));
fxF('m-fx-ring', 'pre', verbP('pre', (v) => `${Math.round(v / 127 * 150)}ms`));
fxF('m-fx-ring', 'length', verbP('len', (v) => `${Math.round((0.1 + 0.9 * v / 127) * 100)}%`));
fxF('m-fx-ring', 'low cut', verbP('low', (v) => hz(20 * Math.pow(25, v / 127))));
fxF('m-fx-ring', 'tone', verbP('tone', (v) => hz(1000 * Math.pow(20, v / 127))));
fxF('m-fx-ring', 'width', verbP('width', (v) => `${Math.round(v / 64 * 100)}%`));
// the gate: each hit opens it for a note length at the tempo (off, 1/64 .. 1 bar; T triplet, . dotted), fine tuned -50..+50%
const GATE_N = ['off', '1/64', '1/32', '1/16T', '1/16', '1/8T', '1/16.', '1/8', '1/4T', '1/8.', '1/4', '1/2T', '1/4.', '1/2', '1/2.', '1 bar'];
fxF('m-fx-ring', 'gate', { ...verbP('gate', (v) => GATE_N[v]), max: GATE_N.length - 1 });
fxF('m-fx-ring', 'gate fine', { ...verbP('gfine', (v) => `${v > 0 ? '+' : ''}${v}%`), min: -50, max: 50 });

// random fx: new reverb settings; alter fx: every setting moved up to 10% of its range either way. Undo takes either back
const fxSnap = () => ({ fx3: structuredClone(fx3) });
function fxUse(q) {
  fx3.verb = { ...FX3_0.verb, ...q.fx3.verb };
  sendMix(); mDrawAll(); setDirty(true);
}
const rIn = (lo, hi) => lo + Math.round(Math.random() * (hi - lo));
function fxChange(fn) {
  const was = fxSnap(), q = fxSnap();
  fn(q); fxUse(q);
  mUndoFn = () => fxUse(was); mUndo();
}
// random fx: new reverb settings (everything uses it too)
function mFxRandomise(q) {
  q.fx3.verb = { ...FX3_0.verb, ...q.fx3.verb, pre: rIn(0, 40), len: rIn(40, 127), low: rIn(30, 90), tone: rIn(60, 120), width: rIn(50, 110) };
}
$('m-fx-rand').addEventListener('click', async () => { await startAudio(); fxChange(mFxRandomise); });
$('m-fx-alter').addEventListener('click', async () => {
  await startAudio();
  const a = RAND.alterfx.amount / 100, nudge = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.round(v + (Math.random() * 2 - 1) * a * (hi - lo))));
  fxChange((q) => {
    const vb = q.fx3.verb || { ...FX3_0.verb }; q.fx3.verb = Object.fromEntries(Object.entries(vb).map(([k, v]) => [k, k === 'gate' || k === 'gfine' ? v : nudge(v, 0, 127)]));
  });
});

