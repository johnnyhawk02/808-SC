// ---- UI state ----
let track = 0;
const $ = (id) => document.getElementById(id);

// the track picked on the steps grid (its row name lights)
function selectTrack(i) {
  track = i;
  gridEl.querySelectorAll('.row-name').forEach((b, k) => b.classList.toggle('active', k === i));
}

function detail() {} // (the old desktop's readout line is gone)

const A0 = Math.PI * 0.75, A1 = Math.PI * 2.25;
const arc = (r, a, b) => {
  const x0 = 32 + r * Math.cos(a), y0 = 32 + r * Math.sin(a), x1 = 32 + r * Math.cos(b), y1 = 32 + r * Math.sin(b);
  return `M${x0.toFixed(2)} ${y0.toFixed(2)}A${r} ${r} 0 ${b - a > Math.PI ? 1 : 0} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`;
};
// ---- shared input for the sliders, dials, faders and crossfeed cells ----
// a vertical drag changes a value from where it was: rate units per pixel (Shift: a quarter of that).
// opts.start(e, d) runs on the press and may move d.acc; opts.end() runs when it lets go
function dragY(el, get, put, rate, opts = {}) {
  let d = null;
  el.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    el.setPointerCapture(e.pointerId);
    d = { last: e.clientY, acc: get(), rate: typeof rate === 'function' ? rate() : rate };
    if (opts.start) opts.start(e, d);
  });
  el.addEventListener('pointermove', (e) => {
    if (!d) return;
    d.acc += (d.last - e.clientY) * d.rate * (e.shiftKey ? 0.25 : 1); d.last = e.clientY;
    put(d.acc);
  });
  const stop = () => { if (!d) return; d = null; if (opts.end) opts.end(); };
  el.addEventListener('pointerup', stop); el.addEventListener('pointercancel', stop);
}
// the wheel and the arrow and page keys step a value
function stepKeys(el, get, put, { small = 1, big = 10, wheel = 2 } = {}) {
  el.addEventListener('wheel', (e) => { e.preventDefault(); put(get() + (e.deltaY < 0 ? wheel : -wheel)); }, { passive: false });
  el.addEventListener('keydown', (e) => {
    const d = { ArrowUp: small, ArrowRight: small, ArrowDown: -small, ArrowLeft: -small, PageUp: big, PageDown: -big }[e.key];
    if (d) { put(get() + d); e.preventDefault(); }
  });
}
// a vertical slider: o = { max, get, put, show, center, detents, snap }. Click the track to jump there,
// drag the cap (Shift: fine)
function slider(aria, o) {
  const el = document.createElement('div'); el.className = 'sl'; el.tabIndex = 0;
  el.setAttribute('role', 'slider'); el.setAttribute('aria-label', aria); el.setAttribute('aria-orientation', 'vertical');
  el.setAttribute('aria-valuemin', 0); el.setAttribute('aria-valuemax', o.max);
  el.innerHTML = '<i class="rail"><i class="fill"></i><b class="thumb"></b></i>';
  const rail = el.firstChild, snap = o.snap || ((v) => v);
  for (const [v, major] of o.detents || []) {
    const t = document.createElement('i'); t.className = major ? 'tick major' : 'tick';
    t.style.bottom = (100 * v / o.max) + '%'; rail.prepend(t);
  }
  const draw = () => {
    const v = Math.min(o.get(), o.max), f = o.max ? v / o.max : 0, c = o.center !== undefined ? o.center / o.max : 0;
    el.style.setProperty('--p', f); el.style.setProperty('--a', Math.min(c, f)); el.style.setProperty('--w', Math.abs(f - c));
    el.setAttribute('aria-valuenow', v); el.setAttribute('aria-valuetext', o.show(v));
  };
  const put = (v) => o.put(snap(Math.max(0, Math.min(o.max, v))));
  // the whole rail is the range; a press off the cap jumps there
  dragY(el, o.get, put, () => o.max / (rail.getBoundingClientRect().height || 1), { start: (e, d) => {
    el.focus({ preventScroll: true }); e.preventDefault();
    const r = rail.getBoundingClientRect(), py = r.bottom - r.height * Math.min(o.get(), o.max) / o.max;
    if (Math.abs(e.clientY - py) > 6) { d.acc = Math.max(0, Math.min(o.max, (r.bottom - e.clientY) / r.height * o.max)); put(d.acc); }
  } });
  return { el, draw };
}
// a knob over any value: o = { max, get, set, show, dflt, changed }
function dialKnob(label, o) {
  const el = document.createElement('div'); el.className = 'knob';
  const id = 'k' + (++dialKnob.n);
  // optional detents ([value, major]): tick marks beside the slider, and a drag catches on them
  const det = (o.detents || []).map(([v]) => v).sort((a, b) => a - b);
  const CATCH = Math.max(1, o.max * 0.008);
  const snap = (v) => { for (const d of det) if (Math.abs(v - d) <= CATCH) return d; return v; };
  const nextDetent = (dir) => {
    const v = o.get();
    return dir > 0 ? (det.find((d) => d > v) ?? o.max) : ([...det].reverse().find((d) => d < v) ?? 0);
  };
  const s = slider(label, { max: o.max, get: o.get, show: o.show, center: o.center, detents: o.detents, snap, put: (v) => set(v) });
  const dial = s.el; dial.id = id;
  el.innerHTML = `<label for="${id}">${label}</label><output></output>`;
  const out = el.querySelector('output');
  el.insertBefore(dial, out);
  const draw = () => {
    s.draw(); out.textContent = o.show(Math.min(o.get(), o.max));
    el.classList.toggle('changed', !!(o.changed && o.changed()));
  };
  const set = (v) => {
    v = Math.max(0, Math.min(o.max, Math.round(v)));
    if (v === o.get()) return;
    o.set(v); draw();
    detail(`${label} <em>${o.show(v)}</em>`);
  };
  // with detents, the wheel and arrow keys step from one to the next (Shift + arrow: fine steps)
  const step = (dir, fine) => set(det.length && o.jump !== false && !fine ? nextDetent(dir) : o.get() + dir);
  dial.addEventListener('wheel', (e) => { e.preventDefault(); step(e.deltaY < 0 ? 1 : -1, false); }, { passive: false });
  dial.addEventListener('keydown', (e) => {
    const big = o.max > 20 ? 8 : 1;
    if (e.key === 'ArrowUp' || e.key === 'ArrowRight') { step(1, e.shiftKey); e.preventDefault(); }
    else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') { step(-1, e.shiftKey); e.preventDefault(); }
    else if (e.key === 'PageUp') { set(o.get() + big); e.preventDefault(); }
    else if (e.key === 'PageDown') { set(o.get() - big); e.preventDefault(); }
  });
  dial.addEventListener('dblclick', () => set(o.dflt()));
  dial.addEventListener('focus', () => detail(`${label} <em>${o.show(o.get())}</em>`));
  draw();
  el.draw = draw;
  return el;
}
dialKnob.n = 0;
