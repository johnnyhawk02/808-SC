function setTab(t) {
  // the steps tab plays its own grid; the perform tab builds its pattern from the dials
  if (t === 'steps' && view !== 'steps') setView('steps');
  if (t === 'perform' && view === 'steps') setView('perform');
  document.querySelectorAll('[data-tab]').forEach((b) => b.setAttribute('aria-selected', b.dataset.tab === t));
  document.querySelectorAll('[data-panel]').forEach((el) => { el.hidden = el.dataset.panel !== t; });
  try { localStorage.setItem('elixir808-tab', t); } catch (e) {}
}
document.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => setTab(b.dataset.tab)));

let view = 'perform';
function setView(v) {
  view = v;
  if (v === 'steps') { cells.forEach((row, r) => row.forEach((_, s) => drawCell(r, s))); sendSeq(); }
  else generate();
}
drawUserTools();
$('style-prev').addEventListener('click', () => { setStyle(styleIdx - 1); generate(); });
$('style-next').addEventListener('click', () => { setStyle(styleIdx + 1); generate(); });
try { const t = localStorage.getItem('elixir808-tab'); if (t && document.querySelector(`[data-tab="${t}"]`)) setTab(t); } catch (e) {}

function markStep(s) {
  if (nowStep >= 0) cells.forEach((r) => r[nowStep].classList.remove('now'));
  nowStep = s;
  if (s >= 0) cells.forEach((r) => r[s].classList.add('now'));
}
const barLeds = document.querySelectorAll('.bars i');
function markBar(b) {
  barLeds.forEach((l, i) => l.classList.toggle('lit', b >= 0 && b % barLeds.length === i));
  const now = b >= 0 && source === 'steps' ? b % pageCount : -1;
  document.querySelectorAll('[data-page]').forEach((x) => x.classList.toggle('now', Number(x.dataset.page) === now));
}
function onEvent(ev) {
  if (ev.type === 'rec' || ev.type === 'recData') return recEvent(ev);
  if (ev.type === 'load') return t8ShowLoad(ev.value);
  const delay = ctx && ctx.outputLatency ? ctx.outputLatency * 1000 : 0;
  if (ev.type === 'lvl') { if (delay) setTimeout(() => lvmFeed(ev.l, ev.v), delay); else lvmFeed(ev.l, ev.v); return; }
  if (ev.type !== 'step' || !playing) return;
  setTimeout(() => {
    if (!playing) return;
    markStep(ev.step, ev.bar); markBar(ev.bar);
    duckVu.set(-20 * Math.log10(Math.max(ev.duck, 0.001)));
  }, delay);
}

setView('perform');
