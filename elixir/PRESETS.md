# 808 SC preset format (v5)

A preset is one JSON object. Presets saved in this browser live in `localStorage['elixir808-presets']` as an array;
a presets file (export, import, and the built-in presets in `presets/*.json`) is

```json
{ "elixir": 1, "presets": [ <preset>, ... ] }
```

(`elixir: 1` marks a presets file and isn't the preset version.)

Every preset is brought into the current format (`PRESET_V` and `toCurrent` in `app/presets.js`) as it's read, whether
built in, stored or imported. Fields this version doesn't read are dropped: presets from earlier versions can carry an
old sound engine's `kit`, crossfeed (`xm`), echo sends (`fx`), `dpos`, and echo, distortion and ring mod settings in
`fx3`; none of them changes anything now. A song too old to have its pattern pages and rush settings is dropped (the
preset loads its sound alone). `build.mjs` refuses a built-in preset in any other version.

## A preset

| Field | What it is |
|---|---|
| `v` | `5`, the preset version |
| `name` | two alien words, up to 16 characters (built-in beats have their own names) |
| `fx3` | `{ params: { verb, ir } }`: the reverb's settings `{ pre, len, low, tone, width, gate, gfine }` (0–127; gfine −50..50) and its impulse response's name |
| `song` | the pattern, perform dials, tempo and master: see below |
| `e808` | the 808's sound: every sound's knobs (`values`), its mix strip (`vmix`: `{ vol, pan, verb }`), the grid's eight patterns (`pats`, `lens`) and the one playing (`cur`); see `app/tr808-state.js` |
| `fav` | starred in the preset manager |

### `song`

| Field | What it is |
|---|---|
| `style` | the generator's style name, or `user` |
| `user` | with style `user`: the user pattern itself, `{ name, on, acc, bar }` |
| `energy`, `beat`, `fills` | generator dials: 0–100, groove index within the style, 0–100 |
| `tempo` | bpm (a preset brings its tempo unless the tempo box is unticked) |
| `vel`, `accent` | velocity 1–127, accent 0–6 dB |
| `rush`, `rushT`, `rushSet` | snare rush (loads as 0), the track it rolls on (0..6, missing means 3) and its settings |
| `groove` | `{ type, depth }`: groove type name (`straight`, `swing 58`, `shuffle`, …) and depth 0–100 |
| `pattern` | the generator's pattern as played: `{ on, acc, bar }`, each 7 tracks × 16 steps |
| `stepPages` | the steps grid, 1–4 pages of `{ on, acc, bar }` |
| `view`, `source` | `perform` or `steps`; what plays (`perform`, `steps`, or `off` for MIDI in) |
| `master` | `{ duck, duckRelease, duckFx, duckOn, space }`: the kick's sidechain and its spacer |
| `dens` | each generator track's density, 0–200 |
| `seqs` | the step sequencers, `{ "<box id>:<fader label>": { on, len, slew, step, depth, rel, vals } }` |
| `mute` | which of the six drums are muted |

Tracks run in the generator's row order (`ROW` in `app/styles.js`: `k`, `lo`, `hi`, `s`, `cy`, `ch`, `oh`). `on` holds
the hits, `acc` the accents and `bar` the bar conditions, as `app/steps.js` reads them.
