// ---- help (options › help, or h; on a phone the HELP ME! button): getting started first, then a tab each for the pages and the features ----
const HELP = [
  ['start', 'getting started', `<p>808 SC is a drum machine playing the sixteen TR-808 sounds, each one as a circuit simulation, played from hits it renders in advance. Three steps to a beat:</p>
<ol><li>Press <b>play</b> (or space).</li><li>Press <b>everything</b> until you like what you hear: each press is a new beat, effects and mix.</li>
<li>Paint steps on the <b>grid</b>, turn a sound's knobs, or press <b>pattern</b>, <b>random fx</b> or <b>alter fx</b> to change one part. <b>undo</b> takes back the last one.</li></ol>
<p>The screen: the title line has the logo (click it for the options menu), <b>rnd</b> (the randomise buttons, in a pop-up), <b>undo</b>, the page tabs (<b>grid</b>, <b>fx · master</b> and <b>mix</b>), the CPU readout, then <b>play</b> and <b>rec</b>. Under it, the page picked. The presets open from the <b>preset</b> button under the grid.</p>
<p>Drag a knob or fader up or down, or scroll on it; double-click to reset it. When you like the sound, <b>preset</b> › <b>save new</b>. <b>rec</b> records a WAV.</p>
<p>(In a window under 1000 px wide it becomes the narrow layout: pages along the bottom, with the perform knobs on their own page.)</p>`],
  ['sounds', 'the sound', `<p>Every sound is the circuit:</p>
<ul><li>the 808's schematic simulated part by part, sample by sample. Live it's heavy (a busy pattern can need most of a CPU core), so it plays hits it rendered in advance, at almost no CPU. Level, snap and accent stay live; while you turn the other knobs the sound plays on the circuit so you hear them, and when you move on to another sound or page it renders fresh hits at those settings by itself, then goes back to its hits. It records one hit (plus an accented one) by default; <b>cached hits per sound</b> in the options menu (or settings) records 4, 8 or 16 for more variety, and re-records the sounds you've edited. A reload part-way through an edit still caches that sound.</li>
</ul>
<p>As on the TR-808, the toms and congas of each pitch, the rim shot and claves, and the hand clap and maracas each share one voice: a hit on one cuts the other off.</p>
<p><b>cpu hog</b>, by the cpu readout, plays every sound live on the circuit all the time, with no cached hits: every hit is simulated fresh. It is heavy, so freeze the track in your DAW if it breaks up. Turn it off and the cached hits come back (sounds you edited meanwhile get new ones).</p>
<p>The <b>cpu</b> readout at the top shows how much of the audio thread's time the sound takes; it turns red at 80%.</p>`],
  ['grid', 'grid: patterns and sounds', `<p>Eight patterns (the <b>1</b> to <b>8</b> buttons, or keys 1 to 8), each a lane for each of the sixteen sounds, sixteen steps a bar and up to four bars.</p>
<ul><li>Press a step and drag across others to paint: starting on an empty step puts notes on, on a full one takes them off. With cmd (ctrl) held it puts accents on or takes them off.</li>
<li>A lane is a trace with a pad for each step: an empty ring is off, a gold ring is a note and a solid gold pad an accent; the square pads are each beat's first step. The LED over the lanes and the outline show the step playing.</li>
<li>The bar buttons under the grid show each bar; <b>−</b> takes the last bar off and <b>+</b> adds a copy of the one shown. <b>◀</b> and <b>▶</b> move the whole pattern a step earlier or later.</li>
<li><b>generator</b> opens the generator over the grid and plays its pattern instead (it covers the steps; <b>insert into pattern</b> writes what it plays into the pattern picked); your first edit makes it a pattern of your own.</li>
<li>Right-click a pattern's number to record into it: from the next bar what you hear is written into it until you press it again.</li>
<li>cmd (ctrl) + c copies the pattern, cmd + v pastes it over the one picked.</li>
<li>On the right, the card of the sound picked (click its name above): its model and its knobs.</li></ul>`],
  ['beat', 'generator: the pattern', `<ul><li>It lies over the grid while the grid's <b>generator</b> button is on; <b>insert into pattern</b> writes what it plays into the pattern picked and closes it; a pattern button closes it without writing.</li><li><b>genre</b> picks a style, <b>beat</b> one of its grooves, <b>energy</b> how busy it is, <b>fills</b> how often it fills.</li>
<li><b>velocity</b>; <b>groove</b> and <b>depth</b> give it swing or push; <b>accent</b> how loud the accents are.</li>
<li><b>density</b>, a fader for each of the generator's seven tracks (named after the sound each one plays): under 100% it thins that track, off-beats first; over 100% it adds hits on its empty steps, eighths first, until at 200% every step plays. The same steps go or come each time, and presets keep it.</li></ul>`],
  ['fx', 'fx · master: the effects, in the order the sound runs through them', `<p>Two numbered groups, top to bottom. <b>1</b> the bd sidechain: the kick turns every other drum down, before anything else. <b>2</b> the reverb send: each drum feeds it with its own verb dial and it comes back into the mix, then out.</p><ul><li><b>reverb</b>: a convolution reverb, a recorded space (its impulse response, IR) put on the sound. Pick the reverb in its header: seven made here (plate, hall, room, chamber, spring, reverse and gated 80s) or ten recorded spaces (wood shop to cathedral, from the OpenAIR library). <b>load IR</b> takes your own (a wav or other audio file; up to 5 s of it is used). Knobs: pre (the delay before it), length, low cut, tone, width, and the <b>gate</b>: each hit into the reverb opens it for a note length at the tempo, and <b>gate fine</b> stretches or shortens that by up to 50%.</li>
<li>Each sound's reverb send is on the <b>mix</b> page and beside its knobs on the grid.</li></ul>
<p>The <b>bd sidechain</b>: the bass drum ducks the rest; the meter shows how much. <b>space</b> carves the kick's room out of the others.</p>`],
  ['mix', 'mix: the channel strips', `<p>A strip for each of the sixteen sounds: its reverb send and pan knobs over its level fader, with a level meter beside it.</p>`],
  ['prst', 'prst: presets', `<ul><li>Click a preset to load it: while playing it flashes until the next bar, then takes over. Untick the tempo box to keep your tempo.</li>
<li>Type in the search box (or press /) to find one by name; enter loads the first found, esc clears it.</li>
<li>The star makes it a favourite (favourites are listed first).</li>
<li><b>save new</b> keeps what you hear, all of it: every sound's model, knobs, levels, pans and sends, the effects, the tempo and the eight patterns; <b>save over</b> replaces the one loaded. <b>reset sound</b> in the options menu goes back to a plain 808 (default knobs, no effects) and keeps the patterns.</li>
<li><b>export presets</b> saves your presets to a file (it never deletes anything); <b>import</b> reads one back, or drop the file anywhere on the page.</li></ul>`],
  ['rec', 'recording', `<ul><li><b>rec</b> records a WAV: press it to start (it starts playing too), again to stop, and the file downloads.</li>
<li>Hold or right-click <b>rec</b> to choose what it records: <b>free</b>, or an exact loop of 1, 2, 4, 8, 16, 32, 64 or 128 bars. A loop starts at the next bar, shows its progress on the button and downloads by itself, cut to repeat seamlessly in any other app.</li></ul>`],
  ['keys', 'keyboard and mouse', `<ul><li><b>space</b> play and stop. <b>enter</b> record, <b>l</b> record a loop. <b>u</b> undo.</li>
<li><b>1</b> to <b>8</b> pick the grid's pattern; <b>cmd</b> (or <b>ctrl</b>) + <b>c</b> copies the pattern, <b>cmd</b> + <b>v</b> pastes it over the one picked.</li>
<li><b>o</b> presets, <b>/</b> search presets, <b>?</b> help. <b>esc</b> closes whatever is open.</li>
<li>Click a knob or fader, then the arrow keys step it. Scroll on one with the mouse wheel or trackpad to turn it.</li>
<li>Right-click a knob or fader to reset it (in the narrow layout, for its step sequencer too). Double-click one to reset it.</li></ul>`],
  ['more', 'more', `<ul><li>On a laptop the app is a window of fixed 16:10 shape: drag the small triangle in its bottom right corner to make it smaller or larger, and double click the triangle to fill the browser window again.</li>
<li>The options menu (click the logo) holds randomise on next bar, assign knobs, the bass drum at the top of the grid, reset sound, and:</li>
<li><b>board colour</b>: any colour for the circuit board, kept in this browser; the lettering, the lines and the logo follow it (<b>board back to green</b> undoes it). <b>pad colour</b>: one colour for what is on or lit (the grid's notes, pressed keys, the page tab, play, the knobs); gold by default; <b>pads back to gold</b> undoes a change.</li>
<li><b>settings</b>: copy the knob assignments or your presets, export or clear presets.</li><li><b>tempo</b>: the slider at the top of the options menu (double-click it for 118).</li>
<li><b>user settings</b>: <b>midi</b>, which CC moves each knob; <b>seq</b>, whether step sequencers follow the groove.</li>
<li>Install it as an app from your browser's menu; it works offline.</li>
<li>The version number is beside the logo; the latest arrives when you open it with a connection (cmd+shift+R to be sure).</li></ul>`],
];
let mHelpTab = 0;
function mHelpDraw() {
  const tabs = $('m-help-tabs'); tabs.innerHTML = '';
  HELP.forEach(([name], i) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'm-btn'; b.setAttribute('role', 'tab'); b.textContent = name;
    b.setAttribute('aria-selected', i === mHelpTab); b.addEventListener('click', () => { mHelpTab = i; mHelpDraw(); }); tabs.append(b);
  });
  const [, title, body] = HELP[mHelpTab];
  $('m-help-text').innerHTML = `<h3>${title}</h3>${body}`; $('m-help-text').scrollTop = 0;
}
$('m-help-open').addEventListener('click', () => { mHelpTab = 0; mHelpDraw(); $('m-help').hidden = false; });
mCloser('m-help');
