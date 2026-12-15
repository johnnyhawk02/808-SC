# 808 SC (web app)

The web app in `elixir/`, live at https://808sc.pages.dev/. It plays the TR-808 voices from this repo (`../dsp`,
`../voices`) as circuit simulations, with a 16-lane step grid, a pattern generator, a convolution reverb, the kick's
sidechain, a mixer, presets and a recorder.

- **Grid page** (opens first): a lane for each of the sixteen 808 sounds; eight patterns of 1 to 4 bars; the picked
  sound's knobs, reverb send, pan and level beside the grid. **generator** opens the pattern generator over it.
- **fx · master**: the kick's sidechain (amount, release, space), then the reverb: an impulse response picked in its
  header (seven made in the app, ten recorded spaces in `irs/`, or your own, kept in IndexedDB `elixir808-irs`),
  pre-delay, length, low cut, tone, width and gate. The reverb is `IrVerb` in `app/player.js` (FFT convolution in two
  stages) and the IR picker is `app/irverb.js`.
- **Mix page**: a strip for each of the sixteen sounds (reverb send, pan, level), mixed per sound in the player.
- **Presets**: everything (the 808's sound, the patterns, the song and the reverb) under a two-word name, kept in this
  browser; 62 built-in beats (`presets-src/beats.mjs` writes `presets/beats.json`). Format: `PRESETS.md`.
- Each sound plays from cached hits rendered by its circuit (shipped in `../cache1/`, re-rendered in a worker when its
  knobs move) and plays the live circuit while it's being edited.

## Build

```sh
node presets-src/beats.mjs   # after changing the built-in beats
node build.mjs               # writes index.html and help.html
```

`build.mjs` bundles `index.src.html`, the code in `app/` (run in the order it lists), the 808 voices (`tr808-bundle.mjs`
bundles `../dsp` and `../voices` at build time, so the page always has the bench's current code) and the presets into
one self-contained `index.html`.
