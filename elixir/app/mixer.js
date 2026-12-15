// ---- the master: the kick's sidechain, the reverb, and the drums' level meters ----
const MASTER0 = { duck: 0.4, duckRelease: 150, duckFx: false, duckOn: true, space: 0 };
const master = { ...MASTER0 };
// the reverb: its settings and the impulse response it plays (app/irverb.js); the 808 sounds' sends are on their mix strips
const FX3_0 = { verb: { pre: 10, len: 127, low: 50, tone: 100, width: 64, gate: 0, gfine: 0 }, ir: 'plate' };
const fx3 = structuredClone(FX3_0);
const fx3Snapshot = () => ({ params: structuredClone(fx3) });
// level meters: one LED per 5 px, -36 dB at the bottom to 0 dB at the top; the peak falls at 24 dB/s and
// the top LED reached holds for 0.7 s. The player sends each voice's peak; one frame loop draws them all
const LVM_FLOOR = -36, lvms = [];
let lvmRaf = 0, lvmT = 0;
function lvMeter(box) {
  const m = { box, lit: box.querySelector('b'), pk: box.querySelector('s'), n: 0, in: 0, db: LVM_FLOOR, hold: LVM_FLOOR, ht: 0, shown: -1, held: -1 };
  // fit a whole number of LEDs and give the top any spare pixels
  new ResizeObserver(() => {
    const h = box.clientHeight - 4;
    m.n = Math.max(0, Math.floor((h + 2) / 5));
    box.style.setProperty('--lt', (2 + h - (5 * m.n - 2)) + 'px');
    m.shown = m.held = -1; lvmDraw(m);
  }).observe(box);
  lvms.push(m);
}
function lvmDraw(m) {
  const leds = (db) => db <= LVM_FLOOR ? 0 : Math.min(m.n, Math.ceil((db - LVM_FLOOR) / -LVM_FLOOR * m.n));
  const a = leds(m.db), h = leds(m.hold);
  if (a !== m.shown) { m.shown = a; m.lit.style.clipPath = `inset(${(m.n - a) * 5}px 0 0 0)`; }
  if (h !== m.held) {
    m.held = h;
    m.pk.style.display = h > a ? 'block' : 'none';
    if (h) { m.pk.style.bottom = (2 + (h - 1) * 5) + 'px'; m.pk.className = h > m.n * 0.917 ? 'r' : h > m.n * 0.667 ? 'y' : ''; }
  }
}
function lvmFrame(t) {
  const dt = lvmT ? Math.min(0.1, (t - lvmT) / 1000) : 0; lvmT = t;
  let live = false;
  for (const m of lvms) {
    const db = m.in > 0 ? 20 * Math.log10(m.in) : -99; m.in = 0;
    m.db = Math.max(db, m.db - 24 * dt, LVM_FLOOR);
    if (m.db >= m.hold) { m.hold = m.db; m.ht = t; }
    else if (t - m.ht > 700) m.hold = Math.max(LVM_FLOOR, m.hold - 24 * dt);
    lvmDraw(m);
    if (m.db > LVM_FLOOR || m.hold > LVM_FLOOR) live = true;
  }
  lvmRaf = live ? requestAnimationFrame(lvmFrame) : 0;
  if (!live) lvmT = 0;
}
function lvmFeed(l) {
  for (let n = 0; n < lvms.length; n++) lvms[n].in = Math.max(lvms[n].in, l[n]);
  if (!lvmRaf) lvmRaf = requestAnimationFrame(lvmFrame);
}
// the meters' source: one a drum channel, fed with each channel's peak by the player (app/player.js lvl)
for (let n = 0; n < 6; n++) { const box = document.createElement('span'); box.innerHTML = '<b></b><s></s>'; lvMeter(box); }
