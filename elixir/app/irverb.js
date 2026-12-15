// ---- the reverb's impulse responses: the IR picker on the fx page, the built-in IRs (seven made here, ten recorded rooms
// from the OpenAIR library in irs/, see irs/README.md) and your own, loaded from a file and kept in this browser.
// Each is decoded at the engine's rate, cut to the length knob and split into the convolution's parts (IrVerb.prepare),
// then sent to the player ----
// (made here first, then the recorded spaces; 'made' marks the first group)
const IR_MADE = [['plate', 'plate'], ['hall', 'hall'], ['room', 'room'], ['chamber', 'chamber'], ['spring', 'spring'],
  ['reverse', 'reverse'], ['gated', 'gated 80s']];
const IR_LIST = [...IR_MADE, ['wood-shop', 'wood shop'], ['living-room', 'living room'],
  ['small-church', 'small church'], ['rail-tunnel', 'rail tunnel'], ['empty-bedroom', 'empty bedroom'], ['club-hall', 'club hall'],
  ['inside-piano', 'inside piano'], ['car-park', 'car park'], ['midiverb-ii', 'midiverb ii'], ['cathedral', 'cathedral']];
const IR_DB = 'elixir808-irs';
// (var: sendMix can run before this file has)
var irSt = null;
// the ones made here: a plate (dense, bright, 2.4 s), the 80s gated snare reverb (a burst of reverb cut off at 280 ms)
// and, since 0.17.0, a hall, a room, a chamber, a spring and a reverse swell. Each is noise shaped in time and tone
// (the spring is a loop of dispersing allpasses, the chirp a real spring makes); kept short so the convolution stays cheap
function irSynth(kind) {
  const fs = LXR.REAL_FS;
  if (kind === 'spring') return irSpring(fs);
  const LEN = { plate: 2.4, gated: 0.32, hall: 3, room: 0.6, chamber: 1.4, reverse: 1.2 };
  const n = Math.round(LEN[kind] * fs), ch = [new Float32Array(n), new Float32Array(n)];
  let seed = { plate: 7, gated: 11, hall: 13, room: 17, chamber: 19, reverse: 23 }[kind];
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 1073741823.5 - 1);
  // a room's shape: early reflections (taps from e0 to e1 s), then a diffuse tail that fades in from t0 over rise s,
  // decays 60 dB in t60 s and darkens from a one-pole coefficient lp0 to lp1 as it goes
  const ROOMS = {
    hall: { taps: 12, e0: 0.012, e1: 0.08, t0: 0.02, rise: 0.08, t60: 3, lp0: 0.45, lp1: 0.05 },
    room: { taps: 10, e0: 0.003, e1: 0.035, t0: 0.006, rise: 0.015, t60: 0.6, lp0: 0.5, lp1: 0.18 },
    chamber: { taps: 8, e0: 0.004, e1: 0.025, t0: 0.004, rise: 0.02, t60: 1.4, lp0: 0.7, lp1: 0.22 },
  };
  ch.forEach((y) => {
    let lp = 0;
    const R = ROOMS[kind];
    if (R) {
      for (let k = 0; k < R.taps; k++) {
        const t = R.e0 + (R.e1 - R.e0) * Math.pow((k + 0.5 + 0.4 * rnd()) / R.taps, 1.3);
        y[Math.round(t * fs)] += (rnd() < 0 ? -1 : 1) * 0.9 * Math.pow(1 - k / (R.taps + 2), 1.5);
      }
      for (let i = 0; i < n; i++) {
        const t = i / fs; if (t < R.t0) continue;
        const a = R.lp1 + (R.lp0 - R.lp1) * Math.exp(-t * 3 / R.t60); lp += a * (rnd() - lp);
        y[i] += 0.5 * lp * Math.min(1, (t - R.t0) / R.rise) * Math.exp(-6.9 * t / R.t60);
      }
      return;
    }
    for (let i = 0; i < n; i++) {
      const t = i / fs, x = rnd();
      if (kind === 'plate') {
        // decays 60 dB in 2.4 s, getting darker as it goes
        const a = Math.max(0.08, Math.exp(-t * 1.6)); lp += a * (x - lp);
        y[i] = (0.35 * x * Math.exp(-t * 40) + lp) * Math.exp(-6.9 * t / 2.4) * Math.min(1, i / 40);
      } else if (kind === 'reverse') {
        // swells up over 1.2 s and stops dead (a 15 ms fade), the reverse-reverb lead-in after each hit
        lp += 0.4 * (x - lp);
        const T = LEN.reverse;
        y[i] = lp * Math.pow(t / T, 2.5) * Math.min(1, (T - t) / 0.015);
      } else {
        lp += 0.45 * (x - lp);
        y[i] = lp * Math.min(1, t / 0.004) * (1 - 0.35 * t / 0.28) * (t > 0.28 ? Math.max(0, 1 - (t - 0.28) / 0.02) : 1);
      }
    }
  });
  return ch;
}
// the spring: an impulse round a loop (a different length on each side, as two springs) of 40 first-order allpasses,
// which delay the highs more than the lows, so each trip round smears it into a longer chirp; a low-pass and a
// high-pass in the loop keep it thin and dark, and the loop's gain gives a 2.2 s decay
function irSpring(fs) {
  const n = Math.round(2.4 * fs), ch = [];
  for (const [len, a] of [[0.033, 0.72], [0.039, 0.68]]) {
    const y = new Float32Array(n), T = Math.round(len * fs), buf = new Float64Array(T), S = 40;
    const ax = new Float64Array(S), ay = new Float64Array(S), g = Math.pow(10, -3 * len / 2.2);
    let lp = 0, hp = 0;
    for (let i = 0; i < n; i++) {
      let x = (i === 0 ? 1 : 0) + g * buf[i % T];
      for (let k = 0; k < S; k++) { const o = a * x + ax[k] - a * ay[k]; ax[k] = x; ay[k] = o; x = o; }
      lp += 0.7 * (x - lp); hp += 0.01 * (lp - hp);
      const v = lp - hp;
      buf[i % T] = v; y[i] = v;
    }
    ch.push(y);
  }
  return ch;
}
function irDb() {
  return new Promise((ok, no) => { const r = indexedDB.open(IR_DB, 1); r.onupgradeneeded = () => r.result.createObjectStore('irs'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
}
async function irDbDo(mode, fn) {
  const db = await irDb();
  return new Promise((ok, no) => { const tx = db.transaction('irs', mode), r = fn(tx.objectStore('irs')); tx.oncomplete = () => ok(r && r.result); tx.onerror = () => no(tx.error); });
}
async function irDecode(buf) {
  const a = await new OfflineAudioContext(2, 1, LXR.REAL_FS).decodeAudioData(buf);
  return [a.getChannelData(0), a.numberOfChannels > 1 ? a.getChannelData(1) : a.getChannelData(0)];
}
// the IR by name: made here, fetched from irs/ or (user:...) read from this browser
async function irRaw(name) {
  if (irSt.raw[name]) return irSt.raw[name];
  let ch;
  if (IR_MADE.some(([k]) => k === name)) ch = irSynth(name);
  else if (name.startsWith('user:')) { const d = await irDbDo('readonly', (s) => s.get(name)); if (!d) throw new Error('no such IR'); ch = await irDecode(d.slice(0)); }
  else { const r = await fetch(`irs/${name}.wav`); if (!r.ok) throw new Error(r.status); ch = await irDecode(await r.arrayBuffer()); }
  return (irSt.raw[name] = ch);
}
// called by sendMix with the IR and the length knob: (re)builds and sends when either changed
function irWant(name, len) {
  if (!irSt) return;
  const key = `${name}|${len}`;
  if (key === irSt.want) return;
  irSt.want = key;
  clearTimeout(irSt.t);
  irSt.t = setTimeout(async () => {
    let ch;
    try { ch = await irRaw(name); } catch (e) {
      console.warn('reverb IR', name, e);
      if (name !== 'plate') { fx3.ir = 'plate'; irDraw(); sendMix(); }
      return;
    }
    if (irSt.want !== key) return;
    send({ type: 'verbIr', h: IrVerb.prepare(ch[0], ch[1], 0.1 + 0.9 * len / 127) });
  }, irSt.raw[name] ? 60 : 0);
}
function irDraw() {
  const sel = $('m-ir');
  if (![...sel.options].some((o) => o.value === fx3.ir)) sel.append(new Option(fx3.ir.replace(/^user:/, ''), fx3.ir));
  sel.value = fx3.ir;
  $('m-ir-del').hidden = !fx3.ir.startsWith('user:');
}
async function irFill() {
  const sel = $('m-ir'); sel.innerHTML = '';
  for (const [label, list] of [['reverbs', IR_MADE], ['recorded spaces', IR_LIST.slice(IR_MADE.length)]]) {
    const b = document.createElement('optgroup'); b.label = label;
    for (const [k, l] of list) b.append(new Option(l, k));
    sel.append(b);
  }
  let mine = [];
  try { mine = (await irDbDo('readonly', (s) => s.getAllKeys())) || []; } catch (e) { /* (no IndexedDB: no saved IRs) */ }
  if (mine.length) {
    const u = document.createElement('optgroup'); u.label = 'yours';
    for (const k of mine.sort()) u.append(new Option(k.replace(/^user:/, ''), k));
    sel.append(u);
  }
  irDraw();
}
irSt = { want: null, raw: {}, t: 0 };
mDraws.push(irDraw);
$('m-ir').addEventListener('change', () => { fx3.ir = $('m-ir').value; irDraw(); sendMix(); setDirty(true); });
$('m-ir-load').addEventListener('click', () => $('m-ir-file').click());
// your own: any audio file the browser can read (wav, aiff, mp3...), up to 5 s used; kept by its file name
$('m-ir-file').addEventListener('change', async () => {
  const f = $('m-ir-file').files[0]; $('m-ir-file').value = '';
  if (!f) return;
  const name = 'user:' + f.name.replace(/\.[^.]+$/, '').slice(0, 40), buf = await f.arrayBuffer();
  try { irSt.raw[name] = await irDecode(buf.slice(0)); } catch (e) { alert(`Couldn't read ${f.name} as audio.`); return; }
  try { await irDbDo('readwrite', (s) => s.put(buf, name)); } catch (e) { /* (kept for this visit only) */ }
  irSt.want = null; fx3.ir = name; await irFill(); sendMix(); setDirty(true);
});
$('m-ir-del').addEventListener('click', async () => {
  const name = fx3.ir; if (!name.startsWith('user:') || !confirm(`Remove ${name.slice(5)} from your IRs?`)) return;
  try { await irDbDo('readwrite', (s) => s.delete(name)); } catch (e) { /* */ }
  delete irSt.raw[name]; fx3.ir = 'plate'; await irFill(); sendMix(); setDirty(true);
});
irFill().then(sendMix);
