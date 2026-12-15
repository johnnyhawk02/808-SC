// Schematic parts on each sound's card: the components that shape its sound,
// by their designators on Roland's TR-808 schematic, each with its printed
// value (or the value the circuit model uses, where the notes in the voice's
// file say why it differs). A part's dial runs from x1/4 to x4 its value,
// the centre being the schematic's; the readout is the value in use.
// The circuit voices tag their elements with tag(c, el, 'C144') (and the bass
// drum by hand), so setting a part scales just that element.
//
// Toms and congas share a board per drum (the TOM/CONGA switch adds parts):
// where the switch puts two capacitors in parallel the dial scales both.
import { clamp } from './core.js';

// lo / hi: the dial's ends as multiples of the value (default x1/4 .. x4); narrower where the circuit
// sits near oscillating, so the dial stays musical
const T = (id, v, what, lo = 0.25, hi = 4) => ({ id, v, what, lo, hi });
// the toms' and congas' parts, by drum (schematic p.10: SW8 LT/LC, SW9 MT/MC, SW10 HT/HC)
const tom = (d, conga) => {
  const D = {
    lt: { cin: ['C73', 0.0068e-6], c1: ['C76', 0.056e-6], c2: conga ? ['C78', 0.012e-6] : ['C78+C77', 0.059e-6], rf: 'R228', rfb: 'R230', cout: ['C81', 0.047e-6], nz: ['R232', 'C72', 0.039e-6] },
    mt: { cin: ['C86', 0.0027e-6], c1: conga ? ['C90', 0.027e-6] : ['C90+C89', 0.0352e-6], c2: conga ? ['C92', 0.012e-6] : ['C92+C91', 0.039e-6], rf: 'R257', rfb: 'R259', cout: ['C96', 0.039e-6], nz: ['R261', 'C85', 0.033e-6] },
    ht: { cin: ['C99', 0.0027e-6], c1: ['C103', 0.027e-6], c2: conga ? ['C105', 0.0056e-6] : ['C105+C104', 0.0276e-6], rf: 'R284', rfb: 'R286', cout: ['C108', 0.033e-6], nz: ['R288', null] },
  }[d];
  return [
    // (the two bridged-T capacitors together: either alone tips the drum into ringing on within 5-15%;
    //  together they move the pitch and keep the ring)
    T(D.c1[0].split('+')[0] + '+' + D.c2[0].split('+')[0], D.c1[1], `bridged-T capacitors ${D.c1[0]}, ${D.c2[0]} together: pitch (lower value = higher)`, 0.5, 2),
    T(D.rf, 820e3, 'bridged-T feedback resistor: pitch and ring (above stock it rings on)', 0.5, 1.02),
    T(D.rfb, 820e3, 'IC feedback that sustains the ring (lower = longer; below stock it rings on)', 0.98, 3),
    T(D.cin[0], D.cin[1], 'trigger coupling: the click at the start'),
    T(D.cout[0], D.cout[1], 'output coupling into the mixer: low end'),
    ...(conga ? [] : [
      T(D.nz[0], 100e3, 'noise burst into the drum (lower = more noise)'),
      ...(D.nz[1] ? [T(D.nz[1], D.nz[2], 'noise burst envelope: its length', 0.25, 2)] : []),
    ]),
  ];
};

export const PARTS = {
  bd: [
    // (C41 and C42 together: alone, either tips the bridged-T into oscillating within 10-15%)
    T('C41+C42', 0.015e-6, 'bridged-T capacitors, both: pitch (lower value = higher)', 0.5, 2),
    T('R166', 6.8e3, 'bridged-T resistor: pitch and ring', 0.5, 2),
    T('R170', 470e3, 'feedback that sustains the ring (lower = longer; just below stock it rings on)', 0.97, 3),
    T('C40', 0.015e-6, 'trigger into IC12: the click'),
    T('C38', 0.1e-6, 'Q42 one-shot: how long the higher-pitched start lasts', 0.5, 2),
    T('C45', 0.1e-6, 'tone filter capacitor (with TONE)'),
  ],
  sd: [
    T('C58', 0.056e-6, 'low drum capacitor: pitch'),
    T('C59', 0.027e-6, 'low drum capacitor: pitch'),
    T('R197', 820e3, 'low drum feedback: pitch and ring', 0.25, 2.5),
    T('C60', 0.0068e-6, 'high drum capacitor: pitch'),
    T('C61', 0.015e-6, 'high drum capacitor: pitch'),
    T('R198', 1e6, 'high drum feedback: pitch and ring'),
    T('C51', 0.47e-6, 'snappy envelope: how long the noise lasts', 0.25, 2.5),
    T('C66', 0.0018e-6, 'snappy high-pass: brightness of the noise'),
    T('R205', 27e3, 'snappy into the mixer (lower = louder noise)'),
  ],
  lt: tom('lt', false), mt: tom('mt', false), ht: tom('ht', false),
  lc: tom('lt', true), mc: tom('mt', true), hc: tom('ht', true),
  rs: [
    T('C116', 0.0047e-6, 'low resonator capacitor: pitch (~450 Hz)'),
    T('R316', 1e6, 'low resonator feedback: ring'),
    T('C119', 0.0022e-6, 'high resonator capacitor: pitch (~1.8 kHz)'),
    T('R308', 820e3, 'high resonator feedback: ring'),
    T('C24', 0.47e-6, 'envelope capacitor: length of the hit'),
    T('R317', 10e3, 'load on the tone sum into Q62 (higher = harder chop)'),
    T('C113', 0.047e-6, 'Q61 mute timer: when the tail is cut'),
  ],
  cl: [
    T('C119+C117', 0.0022e-6, 'resonator capacitors, both: pitch (~2.5 kHz; either alone rings on)', 0.5, 2),
    T('R313', 390e3, 'positive feedback: ring (lower = longer; below stock it rings on)', 0.98, 3),
    T('R308', 820e3, 'resonator feedback: pitch and ring (above stock it rings on)', 0.5, 1.03),
    T('C113', 0.047e-6, 'Q61 mute timer: when the tail is cut'),
  ],
  cp: [
    T('C144', 0.39e-6, 'sawtooth capacitor: time between the claps'),
    T('C140', 0.027e-6, 'clap window: how many claps'),
    T('R365', 82e3, 'sawtooth charging resistor: time between the claps'),
    T('C128', 4.7e-9, 'noise band-pass: the clap\'s pitch'),
    T('C138', 0.047e-6, 'reverb envelope: how slowly the tail swells'),
    T('C139', 0.018e-6, 'reverb envelope: length of the tail'),
    T('C150', 1e-9, 'claps into the mixer: low end of the claps'),
    T('C152', 0.0047e-6, 'reverb into the mixer: low end of the tail'),
  ],
  ma: [
    T('C134', 0.033e-6, 'gate capacitor: how slowly it opens'),
    T('C135', 0.1e-6, 'gate timer: length of the shake'),
    T('C131', 0.01e-6, 'first high-pass: brightness'),
    T('C132', 0.001e-6, 'Sallen-Key high-pass: brightness'),
  ],
  cb: [
    T('C9', 0.47e-6, 'envelope capacitor: length', 0.25, 2),
    T('C34', 1e-6, 'slow envelope load: the tail'),
    T('C28', 0.01e-6, 'IC2b band-pass capacitor: the ring\'s pitch'),
    T('C29', 0.0033e-6, 'IC2b band-pass capacitor: the ring\'s pitch'),
    T('R25', 470e3, 'IC2b band-pass feedback: how much it rings'),
    T('C30', 0.0022e-6, 'oscillator into the band-pass: brightness'),
  ],
  cy: [
    T('C38', 1e-6, 'high band A envelope: the attack shimmer'),
    T('C40', 1e-6, 'high band B envelope'),
    T('C41', 1e-6, 'long envelope (with DECAY): the tail'),
    T('C49', 0.0033e-6, 'high band A high-pass'),
    T('C53', 0.001e-6, 'high band A Sallen-Key high-pass: brightness'),
    T('C51', 0.001e-6, 'high band B Sallen-Key high-pass: brightness'),
    T('C48', 0.0015e-6, 'low band high-pass: body of the cymbal'),
  ],
  oh: [
    T('C62', 0.47e-6, 'envelope capacitor: length'),
    T('C60', 10e-6, 'decay timer (with DECAY)'),
    T('C66', 0.0015e-6, 'Sallen-Key high-pass: brightness'),
    T('C68', 0.0015e-6, 'Sallen-Key high-pass: brightness'),
    T('C80', 470e-12, 'into the mixer: low end'),
  ],
  ch: [
    T('C63', 0.47e-6, 'envelope capacitor: length', 0.25, 2),
    T('C72', 0.001e-6, 'Sallen-Key high-pass: brightness'),
    T('C73', 0.001e-6, 'Sallen-Key high-pass: brightness'),
    T('C74', 470e-12, 'into the mixer: low end'),
  ],
};

export const partMul = (v) => 4 ** (2 * clamp(v ?? 0.5, 0, 1) - 1);
const SI = [[1e6, 'M'], [1e3, 'k'], [1, ''], [1e-3, 'm'], [1e-6, 'µ'], [1e-9, 'n'], [1e-12, 'p']];
export function eng(x) {
  for (const [s, u] of SI) if (x >= s * 0.9995) { const n = x / s; return `${n >= 100 ? Math.round(n) : n >= 10 ? n.toFixed(1).replace(/\.0$/, '') : n.toFixed(2).replace(/\.?0+$/, '')}${u}`; }
  return x.toExponential(1);
}
// a part as a knob: id and name are its designator, 0.5 is the schematic's value
export const partParams = (id) => (PARTS[id] ?? []).map((p) => ({
  id: p.id, name: p.id, def: 0.5, part: true, what: p.what, v0: p.v,
  lo: (Math.log(p.lo) / Math.log(4) + 1) / 2, hi: (Math.log(p.hi) / Math.log(4) + 1) / 2, // (as knob values)
  fmt: (x) => eng(p.v * partMul(x)) + (p.id[0] === 'C' ? 'F' : 'Ω'),
}));
