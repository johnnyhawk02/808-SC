// ---- small shared controls, and the mix message to the player ----
// a row of radio buttons drawn as a segmented control
function radios(box, name, labels, get, set) {
  box.innerHTML = '';
  labels.forEach((l, i) => {
    const lab = document.createElement('label');
    lab.innerHTML = `<input type="radio" name="${name}" value="${i}"><span>${l}</span>`;
    const r = lab.querySelector('input');
    r.checked = get() === i;
    r.addEventListener('change', () => { if (r.checked) set(i); });
    box.appendChild(lab);
  });
}
// the master (the kick's sidechain) and the reverb's settings to the player; the reverb's impulse response is built
// and sent by app/irverb.js when it or the length changes
function sendMix() {
  irWant(fx3.ir || FX3_0.ir, (fx3.verb || FX3_0.verb).len ?? FX3_0.verb.len);
  send({ type: 'mix', master: { ...master }, verb: fx3.verb || FX3_0.verb });
}
