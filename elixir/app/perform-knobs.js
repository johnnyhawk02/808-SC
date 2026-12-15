// ---- the perform dials on the pattern card ----
// the readout keeps the word (driving, planet, every 4) where the knob is narrow
function perfKnob(k, label, opts = {}) {
  const [min, max, dflt] = PERF_RANGE[k];
  const kn = dialKnob(label, { max: max - min, show: () => (opts.short ? perfText(k).split('·')[0] : perfText(k)).trim(), get: () => perfGet(k) - min,
    set: (v) => setPerf(k, v + min), dflt: () => dflt - min, detents: opts.detents });
  kn.dataset.k = k; perfDraws.push(kn.draw);
  return kn;
}
$('pk-pattern').append(perfKnob('energy', 'energy', { short: true }), perfKnob('beat', 'beat', { short: true }),
  perfKnob('fills', 'fills', { short: true }), perfKnob('rush', 'rush'), perfKnob('tempo', 'tempo'));
$('pk-feel').append(perfKnob('vel', 'velocity'), perfKnob('accent', 'accent'), perfKnob('groove', 'groove'), perfKnob('depth', 'depth'));
// the header's tempo field
$('tempo').addEventListener('change', () => setPerf('tempo', clampTempo(Math.round(Number($('tempo').value)) || perf.tempo)));
drawGroove();

