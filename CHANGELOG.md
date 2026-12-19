# Changelog

808-SC starts from 808 Circuit's history (johnnyhawk02/808-circuit, up to "Plugin: re-sign the macOS bundles so
Ableton loads them").

## 0.49.0

- The whole pattern on one screen: WHOLE, by the bar buttons under the grid (key W), opens every bar of the pattern
  side by side, all sixteen sounds, over the page. Tap or drag to paint steps there just as on the grid (cmd/ctrl:
  accents), the playhead runs along it as the beat plays, and a bar's button shows that bar on the grid and shuts it.
  Close, Esc or a click outside shuts it too. In the VST3 as well.

## 0.48.1

- VST3: fixes Live freezing and then quitting (abort) with 808 SC playing live circuits on several cores (0.47.0 and
  0.48.0). A helper thread still finishing one block could take a voice group of the next block and drop it; the audio
  thread then waited for that group for ever and Live's engine gave up. Every group handed out is now rendered, and
  should one ever go missing the audio thread waits at most 2 ms, then carries on alone. vst/tests/threads.cpp
  reproduces the hang with the old code (within a few blocks) and runs 300,000 blocks with the new.

## 0.48.0

- VST3: resizing the plugin's window scales the whole panel to fill it, at any size (it used to stay at the size the
  page first picked, or the one last dragged with the panel's own corner triangle, in the middle of a dark window). In
  the plugin the triangle is gone (the host's window corner does it), and so are the panel's margin, rounded corners and
  shadow. The window goes no smaller than 1000 x 625 (below that the page switched to its phone layout).

## 0.47.0

- VST3: one 808 SC uses several cores. When three or more sounds are playing their live circuits, the voices render
  side by side: up to three realtime helper threads (the cores less two), joined to the host's audio workgroup on
  macOS, take the kit's ten voice groups (each pair together, the closed hat before the open one, heaviest first) with
  the audio thread. The sound is the same to the bit. With all 16 live, each block takes about a third of the time it
  did (the hats and the cymbal, a quarter each, are now the slowest part); with only cached hits playing nothing changes.

## 0.46.0

- VST3: a sound's new hits (after a knob or part change, random, factory) are made by the plugin's own C++ instead of
  the page's JavaScript, on a few low-priority threads (at most 4, half the cores less one) rather than one worker per
  sound on every core. The C++ makes them 2 to 3 times faster and leaves Live's audio its cores, so random sounds
  finishes sooner and the beat breaks up less while it does. The hits match the JavaScript's to 110 to 210 dB.
- VST3: the circuit solver solves its small Newton system in one pass, and the sound code may use fused multiply-adds:
  about 5% fewer instructions with every sound playing live. The circuits still match the web app's to 110 to 260 dB
  (the cymbal and hats drift, as before).

## 0.45.0

- CPU hog: a button by the cpu readout. While it's lit, every sound plays live on the circuit, every hit simulated
  fresh, and no cached hits play. Heavy (freeze the track in the DAW if it breaks up). Turning it off puts the cached
  hits back, and re-caches any sound edited meanwhile.

## 0.44.0

- Paired voices, as on the TR-808: low tom and low conga, mid tom and mid conga, high tom and high conga, rim shot and
  claves, hand clap and maracas each share one voice, so a hit on one cuts the other (a 10 ms fade). At most 11 sounds
  ring at once, and a cut circuit goes to sleep, so the circuit's CPU with every sound playing live drops by about a
  fifth (103% to 84% of a core in the plugin's C++ with all 16 hit on every step).

## 0.43.1

- VST3: the bar's first hit no longer plays twice when the host loops back (from the second time round). On a loop
  the plugin re-synced to the host and played step 1 again, though it had just played it a few ms ahead.

## 0.43.0

- Saved sounds: each sound's card has a "saved" line under its parts. Type a name and SAVE keeps the sound as it is
  (its knobs, its parts and its cached hits); pick it from the list to load it straight back, hits and all, with no
  render (UNDO puts the sound back); x forgets it. Kept in this browser.
- A sound library behind it: every set of hits made is kept (the newest 80, plus every saved sound's), so going back
  to knobs rendered before (a saved sound, UNDO, a beat preset loaded again) plays at once instead of rendering again.
- VST3: the same, with the library shared by every instance in the user's 808 SC folder (not saved in the project).

## 0.42.0

- "random sounds" no longer stops the beat or waits: every sound gets its new knobs straight away and all sixteen
  start making their hits at once (each plays its circuit until its hits are ready, so the sound may break up for a
  few seconds). The slim bar along the bottom shows how far along it is. Same in the VST3.

## 0.41.0

- "random sounds" no longer covers the page with a progress box: a slim bar runs along the bottom of the window, with
  a small "making new sounds · n of m ready" at its right end, and nothing to close. Same in the VST3.

## 0.40.0

- The VST3 plugin (`vst/`) rebuilt from the web app as it is now: the same page (the Board look, circuit sounds only,
  the schematic parts dials, the new reverbs, random sounds), and the C++ player brought up to today's `player.js`:
  no echo, distortion, compressor or LXR code, every part's dial on the circuit voices, the noise bus's 7.2 kHz pole,
  the clap's printed part values, the claves' capacitor loss, the cymbal's Q18 without its caps. Checked against the
  JavaScript sample by sample. The page's CPU readout works in the plugin too. The workflow builds the Mac VST3 only.

## 0.39.0

- "random sounds" is quicker to get back to the beat: it makes the sounds the pattern playing uses first (all at once,
  progress bar over the page), starts the beat again as soon as those are ready, then makes the other sounds in the
  background, two at a time. The default pattern is back in about 8 s instead of 20. HIDE now just closes the bar.

## 0.38.0

- A new look, the Board: the screen is a green circuit board with white silkscreen lettering (JetBrains Mono) and gold
  pads. The layout and every control are where they were, except the page tabs (grid, fx · master, mix), which move
  up into the title line between UNDO and the CPU readout.
- Grid: each lane is a trace with a pad a step: an empty ring is off, a gold ring a note, a solid gold pad an accent,
  and the pads on each beat's first step are square. A row of LEDs runs over the lanes; the step playing lights its
  LED red, gets an outline round its column and its pads turn bright. The picked sound's trace is brighter.
- Sound card: gold dials with a ring of eleven ticks that light up to the value (pan lights from the middle), the
  schematic parts as square trimmers with a mark at the stock value, the level as a slide fader, and a level meter of
  LEDs that light whole, the top ones red. The sound's full name sits beside its short one, and a lamp by the status
  line shows your own hits (lit) or hits being made (blinking). The mix page has the same faders, with meters now.
- Presets: favourites are drawn stars, a saved preset's delete sits before its star so the stars keep one column, and
  an empty "mine" says so in small print beside the heading.
- The randomisers' pop-up hangs under the RND key wherever the key is, and its items lose their "rnd" tags. The
  sidechain meter is thirty LEDs, and so is the progress bar of "random sounds".
- options › board colour and pad colour replace background colour and spot colour: any colour for the board (the
  lettering, lines and logo follow it) and one for what is on or lit (gold by default). On a light board the lit shade
  goes darker instead of lighter. Colours saved for the old look are not carried over.
- Right-clicking a knob in the laptop layout no longer offers a step sequencer that could not open there.
- The help page, the turn-it-sideways note and the installed app's colours match the board.

## 0.37.0

- "random sounds" makes all sixteen sounds at once again: it stops the beat first, shows a progress bar over the page
  (percent and how many sounds are ready), and starts the beat again when they're all made if it was playing. HIDE
  closes the bar and leaves the rest to finish in the background; UNDO stops it.

## 0.36.0

- "random sounds" switches every sound off first (level to 0), and brings each one's level back as soon as its new
  hits are made, BD up. Pressing it again, "factory sounds" or UNDO stops the run and gives the levels back.

## 0.35.0

- "random sounds" goes one sound at a time from BD up: each sound's new hits are made before the next starts, with a
  short gap, so the audio no longer breaks up (about 2-4 s a sound). Pressing it or "factory sounds" again starts over.

## 0.34.0

- No generator on the grid page. Where its button was, a "preset: name" button opens the presets in a pop-up over the
  page (save, search, star, load, import, export, as on the old prst page); close, Esc or a click outside shuts it. The
  prst tab is gone from the desktop (o and / open the pop-up). A phone keeps its presets beside the grid.

## 0.33.0

- The sound picks over the side panel are bigger (36 px, 13 px type), each with a little RND under it: new parts and
  knobs for that sound (as its card's RANDOM; UNDO takes it back), and it picks the sound so its card shows.

## 0.32.0

- Parts no longer make the toms, congas or claves ring on forever. Each drum's two bridged-T capacitors are one dial
  (C76+C78, C90+C92, C103+C105, CL C119+C117): moved together they change the pitch, while either alone tipped the drum
  into oscillating within 5-15%. The feedback resistors only go the safe way past stock (R228/R257/R284 and CL R308 up
  to x1.02-1.03, R230/R259/R286 and CL R313 from x0.98). Long-tail parts capped at x2-2.5 (tom noise caps C72/C85,
  SD R197/C51, CB C9, CH C63). Swept every part on all 16 sounds at full DECAY: none now rings past 3.2 s. Stock sound
  unchanged.

## 0.31.0

- **Bass drum parts tamed.** The kick's ringing circuit sits close to oscillating, so its parts had a wild range: C41 or C42 alone, moved 10 to 15%, made it ring forever, and R170 a little below stock did the same. Now C41 and C42 are one dial (both together keep the circuit balanced: x1/2 to x2, about 100 Hz down to 20 Hz), R170 goes from just under stock (a longer ring) to x3 (short), and R166 and C38 run x1/2 to x2. Each part can now have its own range; random moves a part within its range.

## 0.30.0

- **random sounds and factory sounds, for the whole kit.** Two new buttons in the RND pop-up: **random sounds** does a sound card's random on all sixteen sounds at once, **factory sounds** puts all sixteen back to a stock 808 (levels stay). Both new hits get made for every changed sound, so expect a few seconds of extra CPU.
- **undo** takes either one back, and a single sound's random or factory too: the knobs and parts as they were, and the hits to match.

## 0.29.0

- **random and factory on every sound.** Two buttons on each sound's card. **random** gives its parts new values scattered around the schematic's (mostly between two thirds and one and a half times the printed value) and moves its tone, decay, snappy or tuning knob; level, accent and drive stay. **factory** puts the sound back to a stock 808: every part at its schematic value and every knob at its default, keeping the level. Either way the sound gets new cached hits.

## 0.28.0

- **Parts on every sound.** Each sound's card now has a **parts** section under its knobs: the components on Roland's schematic that shape that sound, by their designators (C144, R170, C76...), each showing the value in use. Turn one to change that part from a quarter of its printed value to four times it; the centre is the schematic's value, and double-click puts it back. Hover a part for what it does (for example C144: time between the claps; R170: the bass drum's ring). Parts are saved with the sound and cached like any knob. Bass drum 7 parts, snare 9, toms 8, congas 6, rim shot 7, claves 5, clap 8, maracas 4, cowbell 6, cymbal 7, open hat 5, closed hat 4.
- **The made-up knobs are off the cards.** Snap, spacing, pitch, click, attack, ring, detune, spread, wires and the like (and decay on sounds whose 808 has no decay knob) aren't shown any more: each card has the 808's own panel knobs (level, tone, decay, snappy, tuning), accent and drive, then its parts. The sounds keep those knobs at their centre settings.

## 0.27.0

- **Noise source as on the schematic.** The noise generator's amplifier (IC24a) has a 22p capacitor across its 1M feedback resistor on every 808 from the 6th production lot on (C202, on the schematic's "6 lot ~" inset). That takes the top off the noise above about 7 kHz. The app's noise was plain white until now; it now has that pole, at the same 130 mV rms. The clap, maracas and snare are all closer to the 808 recordings (the clap's tone gap roughly halves above 3 kHz, the maracas' average gap drops from 7 to 4 dB). The toms' noise burst shifts very slightly. Cached hits for the snare, clap, maracas and toms rendered again.

## 0.26.0

- **Hand clap back to the schematic's part values.** The clap was built from the schematic, but seven of its capacitors had been fitted to a real 808 recording, some far outside any tolerance. Five of them are back to the printed values. Two stay changed, for stated reasons: C140 is .027u (printed .0027u, which gives a 4 ms window and a single clap; the manual's own description gives the ~30 ms window that .027u makes, so it is taken as a misprint), and C144 is .39u (a .47u electrolytic at the low end of its tolerance), which gives the recording's 11 ms clap spacing. The claps now land at 0, 11.5, 23 and 31 ms, against 0, 11.2, 23.5 and 31 ms on the recording. The clap is a little brighter than before. Cached hits rendered again.

## 0.25.0

- **Claves: the damping now sits where it does in a real 808.** 0.24.0 damped the claves' ringing circuit with a bigger R313. A closer look in ngspice shows the circuit rings on with any op-amp model, and what makes a real 808's claves die away is the small energy loss in the two .0022u capacitors of the ringing circuit (real capacitors aren't perfect). The model now has that loss (about 0.6%, typical for these capacitors), and R313 is back to the schematic's 390k. It sounds the same as 0.24.0 at 12 o'clock and still matches the 808 recording; DECAY runs from about 10 ms to about 100 ms. Cached hits rendered again.

## 0.24.0

- **Claves closer to a real 808.** With the schematic's values the claves' ringing circuit sits right on the edge of oscillating, so it held its level until the mute cut it off and left a small low thump behind. A real 808's claves die away from the first cycle. The ring is now damped to match a real 808 recording (about 0.9 dB per ms, cut off at about 33 ms), and the thump is gone. DECAY still works: up to about 100 ms turned up, about 10 ms turned down. The rim shot is unchanged. The claves' and rim shot's cached hits are rendered again.

## 0.23.0

- **Cymbal closer to a real 808.** Checked against Roland's TR-808 schematic, the cymbal's low-band VCA (Q18) has no .0015u filter caps on its collector or its D12 node; the app had copied them from the high band. They are gone, which brings up the 1 to 4 kHz body of the cymbal by about 1.5 dB and puts it closer to a recording of a real 808 cymbal (average gap 1.3 dB down to 0.8 dB). The cymbal's cached hits are rendered again to match.

## 0.22.0

- **The phone is one page: the grid and the presets.** On a phone or tablet the tabs are gone. The grid sequencer fills the left (patterns, bars, shift and the generator button as before) and the presets sit on the right: save new, save over, the tempo box, search and the list. The fx, mixer and sound-control pages aren't on the phone any more (the laptop layout is unchanged).
- **Name a preset when you save it.** A name box sits beside save new (on the laptop too): type a name and press save new or enter. Left empty, it makes up a name as before; a name already used gets a number.

## 0.21.0

- **Lower CPU while not editing.** Picking a sound no longer switches it to the live circuit; it stays on its cached hits until you turn one of its knobs. Two seconds after the last knob move it is cached at the new settings and drops back to the cached hits, so an idle kit runs at a few percent instead of 10 to 20%. If a knob moves while a cache is rendering, it renders again rather than playing the old hits.

## 0.20.0

- **No LXR code left in the app.** The port of the Erica Synths LXR-02 firmware (its drum engine, wavetables, parameter tables and FX) is deleted, with the LXR-02 kit files that came with it and the tools that checked the port against the firmware. Nothing you hear changes: every sound was already the 808 circuit, and the reverb, sidechain, sequencer and generator are 808 SC's own.
- Gone with it, because they only ever drove the LXR voices (silent for a while now): the old hidden sound page, scope, crossfeed, sound macros, the kit / alter / crossfeed randomisers, the six old drum channels' level, pan and send controls (and the q to y send-mute keys), and opening or exporting LXR `.SND` kit files.
- **everything** now rolls the reverb and the pattern (genre, beat, energy, fills, groove, rush voice); its settings page lost the old sound, pan and crossfeed rows. **random fx** and **alter fx** change the reverb's settings.
- The footer reads "TR-808 circuit drum machine": no GPL line or LXR credit.
- Presets no longer save the old engine's fields (kit, crossfeed, echo, distortion); old presets still load. The 62 built-in beats are unchanged apart from dropping those dead fields.

## 0.19.0

- **No more distortion or compressor.** The master inserts (section 3 of fx · master) are gone from the page and from the engine: the mix now runs sidechain, reverb send, out. Presets that set them load fine and simply play without them.
- The footer credit no longer says the sequencer came from LXR-02 code. It now says the app still bundles code ported from the LXR-02 firmware, which is true until that engine port is taken out.

## 0.18.1

- The footer no longer calls 808 SC an "Erica Synths LXR-02 port". It now reads "TR-808 circuit drum machine, GPL-3.0", with a short credit that the fx and sequencer come from LXR-02 code.

## 0.18.0

- **62 beat presets built in**, on the prst page: electro and Miami bass, boom bap, lo-fi, trap, drill, G-funk, new jack, crunk, phonk, trip hop, house, deep house, tribal, techno, warehouse, Detroit, minimal, dub techno, acid, industrial, 2-step, UK funky, breaks, big beat, drum and bass, jungle, halftime, dembow, dancehall, one drop, moombahton, cumbia, bossa nova, baile funk, afrobeats, amapiano, gqom, kuduro, samba, funk, disco, gated 80s, synthwave, synth pop, slow jam, footwork, Jersey club and more. Each one is a whole beat: its tempo and groove (swing, shuffle, laid back, drunk...), the sounds' knobs, levels, pans and reverb sends, a reverb type and length, the distortion, compressor and sidechain.
- Each preset fills patterns 1 to 5: **1 main**, **2 variation**, **3 main with a fill** on its last beat, **4 breakdown** (no kick) and **5 intro** (kick and hats). 6 to 8 stay empty for your own.
- Only a few knobs that bake into the cached hits move in each preset, so a preset that changes them makes new hits for just those sounds as it loads (the circuit plays them meanwhile).
- The presets are written in `elixir/presets-src/beats.mjs` (patterns as `X..x` text); `node presets-src/beats.mjs` rewrites `presets/beats.json`.

## 0.17.0

- **No more echo.** The echo send is gone everywhere: the echo row on fx · master, the echo knob on every mix strip and beside each sound on the grid, and the echo bits of random fx. The engine no longer runs the echo at all, so a little less CPU. Presets that had echo on play without it.
- **Five more reverbs to pick from** in the reverb's list: **hall**, **room**, **chamber**, **spring** and **reverse** (a swell after each hit), made in the app alongside the plate and gated 80s. The list now shows them first, then the ten recorded spaces. They are short impulse responses, so they cost no more CPU than the plate.
- The phone's perf page slot that was echo send is now reverb length; its x/y pad 2 is reverb send across, reverb length up.

## 0.16.1

- **About 40% less CPU while playing, same sound.** The engine no longer synthesises the six drum voices of the original LXR engine, which it had been computing every block and then discarding (808 SC plays its 808 sounds in their place). The output is identical sample for sample; the LFOs still move the effects as before.

## 0.16.0

- **Circuit only.** The synthetic engine is gone from the app: no circuit / synthetic keys on top or on the sound cards (the CPU readout stays). Every sound plays the circuit, from the hits it renders by itself, as before. A sound you had on synthetic comes back as circuit.
- Help updated to match.

## 0.15.0

- The snare has three keys on its card: **circuit**, **synthetic** and **synthetic (circuit)**.
- **synthetic** is new here: the algorithmic snare from synthetic-808 (two resonators and filtered noise fitted to recordings of an 808, not laid out like the schematic). It lives in `voices/sc/snare.js`.
- **synthetic (circuit)** is the synthetic snare 808 SC has had all along, laid out like the snare's schematic. It is still what the snare plays when everything is switched to synthetic, until you pick the other one; the choice is remembered.

## 0.14.0

- On a laptop the app is now a window of fixed 16:10 proportion, centred in the browser. Everything in it scales together, so the layout is the same at every size.
- A small triangle in the window's bottom right corner drags it smaller or larger, keeping the proportion. The size is remembered; a double click on the triangle makes it fill the browser window again.
- Phones and tablets are unchanged.

## 0.13.0

- The rush and rush on dials are gone (and the rush graph in settings); a preset saved with the rush up loads with it off.
- Tempo is a slider at the top of the options menu; its dial in the generator and its box under the grid are gone. The phone keeps tempo on its perform page.

## 0.12.0

- fx · master follows the signal path, in three numbered groups: 1 the bd sidechain (on each drum, before anything else), 2 the sends (echo and reverb, side by side), 3 the master inserts (distortion, then compressor, left to right).
- The two empty insert slots are gone from the page.

## 0.11.0

- Desktop: the generator is no longer a tab. Press generator under the grid and its dials cover the grid while it plays. The button then reads insert into pattern N: it writes what the generator plays into that pattern and closes the generator; a pattern button closes it without writing.
- A tempo box sits under the grid all the time (drag or scroll).

## 0.10.7

- The line under the tab row is 1px too, and meets the open tab's sides cleanly.

## 0.10.6

- Thinner lines to match the new face: buttons, keys, cards, tabs, grid cells, checkboxes and focus outlines are 1px, the dial rings are slimmer, and the buttons' hard drop shadow is a hairline.

## 0.10.5

- A smaller, clean sans-serif face for every label, readout, tab and button, in place of the pixel face. The help page uses it too.
- No text shadow anywhere.
- Help: the page list no longer names the old master tab.

## 0.10.4

- FX and master are one page: echo and reverb on top, then the sidechain, distortion and compressor under them. One tab, "fx · master", instead of two.
- On a wide window the sidechain and distortion sit side by side so the whole page fits without scrolling.

## 0.10.3

- Every dial and fader has its name above it and its readout below it, on every page.
- In a short window a dial is never squeezed out of its name or value: the generator, FX, mixer and master pages scroll instead of clipping.
- A long value (fills: every 4, 4 steps) takes a second line instead of being cut off.

## 0.10.2

- Fixed the drum card losing its dial names and values on sounds with many dials (the snare in synthetic mode): the dials now sit three across, so they always fit, and a dial is never squeezed out of its labels.

## 0.10.1

- Dials sit close together on every page instead of being spread across it: the generator, effects and master rows pack from the left, the drum card is as wide as its dials (the step grid gets the room), and the phone's perform page stacks its rows from the top.

## 0.10.0

Polish pass over every page.

- **Phone:** fixed a stray line in the stylesheet that had been ending the laptop-only section early. Because of it, every phone tab showed the perform page. Grid, generator, effects, mixer and master now show on a phone. Each has a phone layout: the grid page scrolls (pattern, grid, then the drum card), the mixer scrolls sideways, and the generator, effects and master pages put four dials to a row.
- **Header (laptop):** play and rec sit centred under the circuit and synthetic keys.
- **Generator, effects, master (laptop):** rows are as tall as their dials, with the same section spacing and heading style on every page. The rush dials close up to the rest of their row. Master uses the same column grid as the generator. The effects page no longer shows its send dials twice (they're on the mixer) or two empty insert boxes.
- **Dial names and values:** one size on every page.

## 0.9.3

- Every dial, on every page, has its name and then its value centred underneath it. The drum card's level fader does the same.

## 0.9.2

- Drum card: the head runs over both columns, with the sound's name on the left and narrower circuit/synthetic keys on the right. Echo and the top of the level fader start level with the first row of dials.

## 0.9.1

- Drum card: the sound's dials and the echo/verb/pan dials share one row grid, each with its name and value under it. The level fader's top lines up with the first row of dials, and the echo and verb names are no longer cut short.

## 0.9.0

- The engine is now **circuit** or **synthetic**: two joined keys on top (every sound) and on each drum card. Cached is no longer a mode of its own. Circuit plays its cached hits by itself, and the live circuit while you turn its knobs or while new hits render.
- The level fader on the drum card fills its full width, like the mixer's. Its meter is a thin bar beside it.

## 0.8.10

- Fixed controls getting stuck "held" and then turning on hover with no button down. A drag now ends whenever the mouse button is up, whatever happened to the release (a right click, a release outside the window, lost capture). The same guard is on the randomise depth drag and grid painting.

## 0.8.9

- Dials lose the pointer line from the centre; the ring of filled ticks shows the value.

## 0.8.8

- Play and rec are just their icons, with no box: the triangle turns into a stop square while playing, and the red dot pulses and shows the time while recording.

## 0.8.7

- 808sc.pages.dev deploys automatically on every push to main again (GitHub Actions, using the CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID secrets).

## 0.8.6

- Pressed (spot-colour) buttons keep the same ink outline as every other button, so they hold their shape and line up with their neighbours.

## 0.8.5

- The app ships one cached hit per drum (one plain, one accented, plus the clap's dry pair) in `cache1/`, 2.2 MB instead of the bench's 46 MB. `test/cache-one.mjs` cuts it from `cache/`. The bench keeps its 16 + 16.

## 0.8.4

- A new cache records one hit (and one accented) by default, so it's quick. "Cached hits per sound" in the options menu (and settings) picks 4, 8 or 16, and re-records the sounds that have their own hits.
- Reloading part-way through an edit no longer loses it: the sound keeps its knobs and gets cached after the reload. Any cached sound whose knobs don't match its hits is re-cached on load.

## 0.8.3

- The cache button is gone. Caching already happens by itself: an edited sound plays on the circuit while you turn its knobs, then renders new hits when you move to another sound or page.

## 0.8.2

- Every slider is now a 48px dial: the generator, density, FX, master and perform controls. Only the mixer's level faders stay as faders.

## 0.8.1

- Every dial is now the same size (48px) on every page: the sound card, its echo/verb/pan strip, the mix strips and the narrow-screen knobs.

## 0.8.0

- The header is simpler on the laptop: no options button (click the 808 logo for the options menu), and the randomisers (everything, pattern, random fx, alter fx) moved into a pop-up under one RND key, with undo beside it. The pop-up stays open while you randomise and closes on a click outside or esc.
- The options menu's highlighted item reads properly (its text was invisible under the pointer).

## 0.7.5

- The line under the tabs stops exactly at the page's frame on both sides, and a clicked tab no longer gets a focus ring that closed it off from the page (a tab reached by keyboard underlines its name instead).

## 0.7.4

- Play and rec are symbols on plain framed keys: play a black triangle, rec a circle in the spot colour. Playing, the play key fills black with a stop square; recording, the rec key fills with the spot colour, its circle blinks and the time shows beside it.

## 0.7.3

- The page's top edge runs unbroken under the closed tabs and meets the picked tab's sides (no gap); closed tabs are drawn in a lighter ink instead of faded as a whole.

## 0.7.2

- On a sound's card the model keys sit on the same line as its name, to the right of it (BD [circuit | cached | synthetic]).

## 0.7.1

- The model choice is a row of three joined keys (circuit, cached, synthetic) instead of the slide switch, on top and on each sound's card; the one playing is lit in the spot colour, none on top while the sounds play different models.

## 0.7.0

- The pages (grid, generator, fx, mix, mstr, prst) are folder tabs on the laptop layout: rounded tabs over a framed page, the picked tab open into it with a strip of the spot colour along its top.

## 0.6.2

- The grid's notes and accents stay in the ink; the spot colour is only for buttons, the page tab, play and the model switches.

## 0.6.1

- The spot colour is a hot red (#fb2504) by default; "spot back to default" returns to it.

## 0.6.0

- The default background is a pale pink (#f0dede) with near-black ink, instead of hot pink.
- Spot colour: options › spot colour (settings on the narrow layout) picks one colour for what is on or lit: pressed buttons, the page tab, play, the grid's notes and accents, the model switches' thumbs. Kept in this browser; "spot back to ink" undoes it.

## 0.5.0

- Background colour: options › background colour (settings on the narrow layout) picks any colour for the panel, kept in this browser. The ink follows it (dark on a light colour, light on a dark one), the glows take its hue, and the logo stays ink: multiply on a light colour, inverted in screen on a dark one. "Background back to pink" undoes it.

## 0.4.0

- The model choice is a 3-way slide switch (circuit, cached, synthetic), on top for every sound and on each sound's card; click a word to pick it, or the slide to move it one along. The cards say synthetic too, not sc.
- One name throughout: 808 SC (page titles, the app's title, the landscape note, the help, recordings' file names, the installed app). The footer's source link points to this repo.
- The help is rewritten for the pages the app has now (grid, generator, fx, mix, mstr, prst), with a section on the three models and the CPU readout.
- The generator's density faders and the master's sidechain use the 808 sound names (bd, lt, ht, sd, cy, ch, oh) instead of the old drum numbers.
- The version reads v0.4.0 everywhere (app, help, bench). The bench's intro describes SC.
- Narrow layout: the generator tab says gen so the tab bar no longer overlaps.

## 0.3.3

- The Cloudflare Pages workflow no longer runs on push, only by hand; 808sc.pages.dev is deployed with wrangler for now.

## 0.3.2

- The app shows the 808 logo in place of the title text, printed in multiply so it reads as ink on the panel.

## 0.3.1 (2026-11-09)

- A Cloudflare Pages deploy with wrangler (`.github/workflows/cloudflare.yml`, project 808sc, https://808sc.pages.dev/)
  on every push to main, once the CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID secrets are set. Both deploys
  collect the site with `.github/scripts/site.sh`.

## 0.3.0 (2026-11-09)

- A CPU readout beside the switch on top: how much of the real-time budget the sound takes (render time over the
  audio's own time, every half second; underlined from 80%). Not in the plugin, whose sound runs in C++.

## 0.2.0 (2026-11-09)

- A switch on top of the app, **circuit / cached / synthetic**, sets every sound's model at once (synthetic is SC).
  It lights when every sound plays that model; each sound can still be set on its own.

## 0.1.0 (2026-11-09)

- Every voice has a third model, **SC** (simplified circuit), next to Circuit and Cached: the voices of
  synthetic-808 v0.2.1 (`voices/sc/`), on the same knobs, levels matched to the circuit.
- The app's voice controls and the bench's cards have an SC button (the bench also has "All SC"). Cached stays the
  default.
- `test/sc-calibrate.mjs` sets the SC levels; `test/sc-check.mjs` checks all three models at default knobs and at
  each knob's ends.
- The version is 808-SC's own (`dsp/version.js`), shown on the app and the bench.
- No custom domain: the CNAME file is gone, so this repo's Pages deploy doesn't claim 808 Circuit's address.
