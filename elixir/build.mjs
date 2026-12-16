// Builds index.html (the self-contained page) from index.src.html, the page's code in app/ and the engine modules.
//   node build.mjs [--out file]
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
import { bundle808 } from './tr808-bundle.mjs';

const here = new URL('.', import.meta.url);
const read = (f) => readFileSync(new URL(f, here), 'utf8');

// the engine script (the AudioWorklet's, and the page's): the audio engine's rate and the TR-808 voices (global TR808)
const bundle = `// the audio engine's internal sample rate; app/player.js resamples it to the output's
const RATE = 44140;
` + bundle808();

const outArg = process.argv.indexOf('--out');
const outFile = outArg > 0 ? process.argv[outArg + 1] : null;

// favourite presets exported from the preset manager (presets/*.json) become the built-in presets
const presetDir = new URL('presets/', here);
const presets = existsSync(presetDir) ? readdirSync(presetDir).filter((f) => /\.json$/i.test(f)).sort()
  .flatMap((f) => JSON.parse(readFileSync(new URL(f, presetDir), 'utf8')).presets || []).map((p) => ({ ...p, fav: false })) : [];
// the page reads presets in the current format only (PRESET_V in app/presets.js)
const PRESET_V = Number(/const PRESET_V = (\d+);/.exec(read('app/presets.js'))[1]);
// and they carry the snare rush and its settings, so loading one sets them (app/rush-set.js)
for (const p of presets) if (p.song && (typeof p.song.rush !== 'number' || !p.song.rushSet)) throw new Error(`presets/: ${p.name} has no song.rush and song.rushSet`);
for (const p of presets) if (p.v !== PRESET_V) throw new Error(`presets/: ${p.name} is format v${p.v || 1}, the page reads v${PRESET_V}`);

// the page's own code: its styles (app/style.css, mobile.css and tr808.css, then app/board.css, the Board look, over
// them), the audio thread (app/player.js) and the app's files, run in this
// order as one classic script (each file sees the ones before it)
const APP = ['kit', 'audio', 'groove-types', 'perform-state', 'sound', 'randomise', 'steps', 'presets', 'midi', 'preset-manager', 'recorder',
  'grooves', 'styles', 'mixer', 'fx', 'master', 'perform-knobs', 'rush-set', 'pc4', 'main',
  'mobile', 'mobile-pages', 'mobile-density', 'mobile-presets', 'mobile-record', 'mobile-mix', 'irverb', 'mobile-seq', 'mobile-extras', 'mobile-xy', 'mobile-settings', 'mobile-slots', 'mobile-setup', 'mobile-rush', 'mobile-user', 'mobile-help', 'desktop-menu', 'desktop-seq', 'desktop-mix', 'desktop-presets', 'desktop-mute', 'desktop-rdepth', 'desktop-keys', 'tr808', 'tr808-grid', 'tr808-mix', 'tr808-state', 'tr808-sounds', 'mobile-glass'];
const app = APP.map((f) => read(`app/${f}.js`)).join('');

const page = read('index.src.html')
  .replace('/*@CSS@*/\n', () => read('app/style.css') + read('app/mobile.css') + read('app/tr808.css') + read('app/board.css'))
  .replace('/*@PLAYER@*/\n', () => read('app/player.js'))
  .replace('/*@APP@*/\n', () => app)
  .replace('/*@ENGINE@*/', () => bundle.replace(/<\/script/gi, '<\\/script'))
  .replace('@LOGO@', () => `data:image/png;base64,${readFileSync(new URL('icons/logo-808.png', here)).toString('base64')}`) // the 808 logo (icons/logo-808.png)
  .replace('/*@PRESETS@*/', () => `const BUILTIN_PRESETS = ${JSON.stringify(presets).replace(/<\/script/gi, '<\\/script')};`)
;
// the version, on the cauldron by the title and in the presets footer, so a phone shows which one it has: 808-SC's
// version (dsp/version.js). And when it was built (UK time)
const VERSION = /VERSION = '([^']+)'/.exec(readFileSync(new URL('../dsp/version.js', here), 'utf8'))[1];
const ver = `<!--v-->${VERSION}<!--/v-->`;
const built = new Date().toLocaleString('en-GB', { timeZone: 'Europe/London', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
writeFileSync(outFile || new URL('index.html', here), page.replaceAll('@VER@', () => ver).replace('@BUILT@', () => built));
console.log(`${outFile || 'index.html'}: ${(page.length / 1024).toFixed(1)} KB`);
// help.html: the same help as the app's HELP ME! pop-up (HELP in app/mobile-help.js), a section a tab, so the two agree
const HELP = new Function(`return ${/const HELP = (\[[\s\S]*?\n\]);/.exec(read('app/mobile-help.js'))[1]}`)();
if (!outFile) writeFileSync(new URL('help.html', here), read('help.src.html').replaceAll('@VER@', () => ver).replace('<!--@HELP@-->', () => HELP.map(([, title, body]) => `<h2>${title}</h2>\n  ${body}`).join('\n\n  ')));
