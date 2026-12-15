// The built-in beat presets: writes presets/beats.json, which build.mjs bakes into the page.
//   node presets-src/beats.mjs            (from elixir/)
// Each beat is a sound (the 808's knobs, its mix strip: level, pan, reverb send), the effects (reverb type and
// length, distortion, compressor, sidechain), a tempo and groove, and five patterns:
//   1 main, 2 variation, 3 main with a fill on its last beat, 4 breakdown (no kick), 5 intro (kick and hats)
// A lane is written as steps: '.' off, 'x' on, 'X' accent; 16 characters a bar, up to 4 bars.
// Knobs other than level, snap and accent are baked into cached hits, so a preset that moves them makes new hits for
// those sounds when it loads (the circuit plays meanwhile): each beat moves only a few.
import { readFileSync, writeFileSync } from 'node:fs';

const base = JSON.parse(readFileSync(new URL('base.json', import.meta.url), 'utf8'));
const IDS = ['bd', 'sd', 'rs', 'cp', 'lt', 'mt', 'ht', 'lc', 'mc', 'hc', 'cl', 'ma', 'cb', 'cy', 'oh', 'ch'];
const KNOBS = {
  bd: { level: 0.8, tone: 0.5, decay: 0.5, pitch: 0.5, click: 0.5, attack: 0.5, accent: 1, drive: 0 },
  sd: { level: 0.8, tone: 0.5, snappy: 0.5, pitch: 0.5, decay: 0.5, wires: 0.5, snapdec: 0.5, accent: 1, drive: 0 },
  lt: { level: 0.8, tuning: 0.5, pitch: 0.5, decay: 0.5, noise: 0.5, accent: 1, drive: 0 },
  mt: { level: 0.8, tuning: 0.5, pitch: 0.5, decay: 0.5, noise: 0.5, accent: 1, drive: 0 },
  ht: { level: 0.8, tuning: 0.5, pitch: 0.5, decay: 0.5, noise: 0.5, accent: 1, drive: 0 },
  lc: { level: 0.8, tuning: 0.5, pitch: 0.5, decay: 0.5, accent: 1, drive: 0 },
  mc: { level: 0.8, tuning: 0.5, pitch: 0.5, decay: 0.5, accent: 1, drive: 0 },
  hc: { level: 0.8, tuning: 0.5, pitch: 0.5, decay: 0.5, accent: 1, drive: 0 },
  rs: { level: 0.8, pitch: 0.5, decay: 0.5, click: 0.5, accent: 1, drive: 0 },
  cl: { level: 0.8, pitch: 0.5, decay: 0.5, accent: 1, drive: 0 },
  cp: { level: 0.8, snap: 0, pitch: 0.5, decay: 0.5, spacing: 0.5, accent: 1, drive: 0 },
  ma: { level: 0.8, pitch: 0.5, decay: 0.5, accent: 1, drive: 0 },
  cb: { level: 0.8, pitch: 0.5, decay: 0.5, detune: 0.5, ring: 0.5, accent: 1, drive: 0 },
  cy: { level: 0.8, tone: 0.5, decay: 0.5, pitch: 0.5, spread: 0.5, accent: 1, drive: 0 },
  oh: { level: 0.8, decay: 0.5, pitch: 0.5, spread: 0.5, tone: 0.5, accent: 1, drive: 0 },
  ch: { level: 0.8, pitch: 0.5, decay: 0.5, spread: 0.5, tone: 0.5, accent: 1, drive: 0 },
};
// default mix strip: [level 0..127, pan 0..127 (63 centre), reverb send 0..100]
const MIX0 = { bd: [120, 63, 0], sd: [108, 63, 12], rs: [92, 70, 8], cp: [104, 63, 14], lt: [100, 48, 10], mt: [100, 63, 10],
  ht: [100, 78, 10], lc: [96, 44, 6], mc: [96, 63, 6], hc: [96, 82, 6], cl: [90, 74, 6], ma: [94, 54, 4], cb: [90, 70, 6],
  cy: [92, 72, 10], oh: [100, 56, 6], ch: [104, 68, 2] };

const r = (s, n) => s.repeat(n);
// ---- the beats ----
const B = [];
const beat = (b) => B.push(b);

// == electro and bass ==
beat({ name: 'Electro 126', bpm: 126, ir: 'plate', len: 80, fill: 'toms', kn: { bd: { decay: 0.7 } },
  A: { bd: 'X.....x...X.....', cp: '....X.......X...', ch: 'x.x.x.x.x.x.x.xx', cb: '..........x.....' },
  B: { bd: 'X.....x...X..x..', cp: '....X.......X...', sd: '...............x', ch: 'x.x.xxx.x.x.xxx.', oh: '..............x.', ht: '...........x....' } });
beat({ name: 'Planet Electro', bpm: 130, ir: 'hall', len: 70, fill: 'toms', kn: { bd: { decay: 0.75, pitch: 0.45 } },
  A: { bd: 'X......x..X.....', sd: '....X.......X...', ch: 'xxxxxxxxxxxxxxxx', cb: 'x..x..x.....x...', ma: '..x...x...x...x.' },
  B: { bd: 'X......x..X..x..', sd: '....X.......X..x', ch: 'xxxxxxxxxxxxxxxx', cb: 'x..x..x.....x.x.', lt: '..............xx' } });
beat({ name: 'Miami Bass', bpm: 132, ir: 'room', len: 60, fill: 'sd', kn: { bd: { decay: 0.95, pitch: 0.4, tone: 0.35 } },
  A: { bd: 'X.....X...X.....', sd: '....X.......X...', ch: 'x.xxx.xxx.xxx.xx', oh: '...............x', cl: '........x.......' },
  B: { bd: 'X.....X...X..X..', sd: '....X.......X.x.', ch: 'x.xxx.xxx.xxx.xx', ma: 'xxxxxxxxxxxxxxxx', cb: '..x.....' + '..x.....' } });
beat({ name: 'Freestyle 116', bpm: 116, ir: 'plate', len: 90, fill: 'toms', kn: { sd: { snappy: 0.7 } },
  A: { bd: 'X..x..x...X..x..', sd: '....X.......X...', cp: '....x.......x...', ch: 'x.x.x.x.x.x.x.x.', oh: '..............x.' },
  B: { bd: 'X..x..x...X.x...', sd: '....X.......X..x', cp: '....x.......x...', ch: 'xxxxxxxxxxxxxxxx', cb: 'x..x..x...x.....' } });
beat({ name: 'Electro Funk', bpm: 110, groove: ['swing 54', 100], ir: 'chamber', len: 70, fill: 'toms',
  A: { bd: 'X.x.......x..x..', cp: '....X.......X...', ch: 'x.x.x.x.x.x.x.x.', oh: '...x.......x....', cb: 'x.....x.....x...' },
  B: { bd: 'X.x....x..x.....', cp: '....X.......X...', sd: '.......x......x.', ch: 'x.x.x.x.x.x.x.x.', oh: '...x.......x....' } });
// == hip hop ==
beat({ name: 'Boom Bap 90', bpm: 90, groove: ['swing 58', 100], ir: 'room', len: 70, fill: 'sd', kn: { bd: { decay: 0.6, click: 0.7 }, sd: { tone: 0.35, snappy: 0.65 } },
  A: { bd: 'X......x.xX.....', sd: '....X.......X...', ch: 'x.x.x.x.x.x.x.x.', rs: '.......x........' },
  B: { bd: 'X.x....x..X..x..', sd: '....X.......X...', ch: 'x.x.x.x.x.x.x.x.', oh: '..............x.', rs: '.......x.....x..' } });
beat({ name: 'Golden Era', bpm: 94, groove: ['swing 62', 90], ir: 'small-church', len: 50, fill: 'sd',
  A: { bd: 'X.........X..x..', sd: '....X.......X...', cp: '....x.......x...', ch: 'x.xxx.xxx.xxx.xx' },
  B: { bd: 'X.x.......X.x...', sd: '....X.......X...', cp: '....x.......x...', ch: 'x.xxx.xxx.xxx.xx', oh: '......x.........' } });
beat({ name: 'Lo-fi Drift', bpm: 78, groove: ['drunk', 70], ir: 'living-room', len: 80, fill: 'none', kn: { sd: { tone: 0.25, decay: 0.35 }, ch: { tone: 0.3 } },
  mix: { sd: [96, 63, 22], ch: [78, 70, 8], rs: [86, 74, 20] }, comp: { thresh: -18, ratio: 4 },
  A: { bd: 'X.......xx......', sd: '....X.......X...', ch: 'x.x.x.x.x.x.x.x.', rs: '..........x.....' },
  B: { bd: 'X......x..x.....', sd: '....X.......X...', ch: 'x.x.x.x.x.xxx.x.', rs: '..x.......x.....', cl: '......x.......x.' } });
beat({ name: 'Trap 140', bpm: 140, ir: 'hall', len: 60, fill: 'none', kn: { bd: { decay: 1, pitch: 0.35, tone: 0.3 } },
  mix: { bd: [124, 63, 0], cp: [110, 63, 18] }, duck: 0.3,
  A: { bd: 'X.......' + '..x.....' + 'X.....x.' + '........', cp: '........X.......' + '........X.......', ch: r('x.x.', 6) + 'xxxx' + 'x.x.' + r('x.x.', 4) + 'x.xxxxxx' + 'x.x.x.x.', oh: r('.', 30) + 'x.' },
  B: { bd: 'X.....x.' + '..x.....' + 'X.....x.' + '..x...x.', cp: '........X.......' + '........X......x', ch: 'x.x.x.xxx.x.x.x.' + 'xxx.x.x.x.x.xxxx' + 'x.x.x.x.x.x.x.x.' + 'x.xxx.x.xxxxxxxx' } });
beat({ name: 'Drill 142', bpm: 142, ir: 'room', len: 50, fill: 'none', kn: { bd: { decay: 1, pitch: 0.3 }, sd: { snappy: 0.8, decay: 0.3 } },
  A: { bd: 'X.........x.....' + '..X.....x.......', sd: '........X.......' + '........X..x....', ch: 'x..x..x.x..x..x.' + 'x..x..x.x.x..x..', rs: '...........x....' + '.............x..' },
  B: { bd: 'X.....x...x.....' + '..X.......x..x..', sd: '........X.......' + '...x....X.......', ch: 'x..x..x.x..x.x..' + 'x..x..x.x..xxx..' } });
beat({ name: 'G-Funk Ride', bpm: 92, groove: ['laid back', 100], ir: 'plate', len: 70, fill: 'sd',
  A: { bd: 'X......x..X.....', cp: '....X.......X...', sd: '....x.......x...', ch: 'x.x.x.x.x.x.x.x.', oh: '......x.......x.' },
  B: { bd: 'X......x..X..x..', cp: '....X.......X...', sd: '....x.......x...', ch: 'x.xxx.x.x.xxx.x.', ma: 'x.x.x.x.x.x.x.x.' } });
beat({ name: 'New Jack', bpm: 104, groove: ['swing 62', 100], ir: 'gated', len: 127, fill: 'sd', kn: { sd: { snappy: 0.75 } },
  mix: { sd: [110, 63, 30], cp: [100, 63, 24] },
  A: { bd: 'X..x..x...X.....', sd: '....X.......X...', cp: '....X.......X...', ch: 'x.xxx.xxx.xxx.xx' },
  B: { bd: 'X..x..x...X..x..', sd: '....X.......X..x', cp: '....X.......X...', ch: 'x.xxx.xxx.xxx.xx', ma: '..x...x...x...x.' } });
beat({ name: 'Crunk Stomp', bpm: 76, ir: 'club-hall', len: 70, fill: 'cp', dist: [20, 0], kn: { bd: { decay: 0.9, pitch: 0.4 } },
  A: { bd: 'X.....X...X.....', cp: '....X.......X...', sd: '....X.......X...', ch: 'x.x.x.x.x.x.x.x.', oh: '..............x.' },
  B: { bd: 'X.x...X...X.x...', cp: '....X.......X...', sd: '....X.......X..x', ch: 'xxxxxxxxxxxxxxxx', cb: 'x.....x.....x...' } });
beat({ name: 'Phonk Cowbell', bpm: 128, ir: 'room', len: 40, fill: 'none', dist: [30, 2], kn: { cb: { decay: 0.7, pitch: 0.55 }, bd: { decay: 0.9 } },
  mix: { cb: [104, 63, 10] }, duck: 0.35,
  A: { bd: 'X.....x...X.....', cp: '....X.......X...', ch: 'x.x.x.x.x.x.x.x.', cb: 'X..x..x.X..x..x.' },
  B: { bd: 'X.....x...X..x..', cp: '....X.......X...', ch: 'xxxxxxxxxxxxxxxx', cb: 'X..x..x.X..x.x.x', oh: '..x.......x.....' } });
beat({ name: 'Trip Hop Haze', bpm: 84, groove: ['laid back', 80], ir: 'hall', len: 110, fill: 'none', kn: { sd: { tone: 0.3, decay: 0.7 }, bd: { decay: 0.7, tone: 0.3 } },
  mix: { sd: [104, 63, 40], rs: [90, 80, 40], ch: [80, 66, 10] }, comp: { thresh: -20, ratio: 4 },
  A: { bd: 'X.......x.x.....', sd: '....X.......X...', ch: 'x...x...x...x...', rs: '.........x......' },
  B: { bd: 'X......xx.......', sd: '....X.......X..x', ch: 'x.x.x...x.x.x...', ma: '..x...x...x...x.' } });
beat({ name: 'Bounce NOLA', bpm: 100, ir: 'room', len: 50, fill: 'sd',
  A: { bd: 'X..x..x...x..x..', sd: '....X.......X...', cp: '....x.......x...', ch: 'x.x.x.x.x.x.x.x.', ht: '..............x.' },
  B: { bd: 'X..x..x...x..xx.', sd: '....X.......X...', cp: '....x.......x...', ch: 'xxxxxxxxxxxxxxxx', lt: '...........x....', ht: '..............x.' } });
// == house and techno ==
beat({ name: 'House 124', bpm: 124, ir: 'plate', len: 70, fill: 'cp', duck: 0.4,
  A: { bd: 'X...X...X...X...', cp: '....X.......X...', ch: 'x.x.x.x.x.x.x.x.', oh: '..x...x...x...x.' },
  B: { bd: 'X...X...X...X...', cp: '....X.......X...', ch: 'xxxxxxxxxxxxxxxx', oh: '..x...x...x...x.', cb: '.......x......x.', rs: '...x.......x....' } });
beat({ name: 'Deep House', bpm: 120, groove: ['swing 58', 80], ir: 'chamber', len: 80, fill: 'none', kn: { bd: { decay: 0.6, tone: 0.35 } },
  mix: { rs: [92, 74, 26], oh: [80, 56, 10] }, duck: 0.45,
  A: { bd: 'X...X...X...X...', rs: '....x.......x..x', oh: '..x...x...x...x.', ma: 'x.xxx.xxx.xxx.xx' },
  B: { bd: 'X...X...X...X...', rs: '....x..x....x...', cp: '............X...', oh: '..x...x...x...x.', ma: 'x.xxx.xxx.xxx.xx', lc: '..........x..x..' } });
beat({ name: 'Garage House', bpm: 126, groove: ['swing 62', 80], ir: 'plate', len: 60, fill: 'cp', duck: 0.35,
  A: { bd: 'X...X...X...X...', cp: '....X.......X...', ch: 'xxxxxxxxxxxxxxxx', oh: '..x...x...x...x.', mt: '.......x........' },
  B: { bd: 'X...X...X...X..x', cp: '....X..x....X...', ch: 'xxxxxxxxxxxxxxxx', oh: '..x...x...x...x.', ht: '.......x......x.' } });
beat({ name: 'Hip House', bpm: 122, ir: 'room', len: 50, fill: 'sd',
  A: { bd: 'X...X...X...X...', sd: '....X.......X...', cp: '....X.......X...', ch: 'x.xxx.xxx.xxx.xx', oh: '..............x.' },
  B: { bd: 'X...X..xX...X...', sd: '....X.......X.x.', cp: '....X.......X...', ch: 'x.xxx.xxx.xxx.xx', cb: 'x.....x.....x...' } });
beat({ name: 'Tribal House', bpm: 125, groove: ['swing 54', 100], ir: 'room', len: 70, fill: 'toms', duck: 0.4,
  A: { bd: 'X...X...X...X...', lt: '...x.....x...x..', mt: '.x.....x....x...', lc: 'x..x..x...x..x..', hc: '..x...x...x...x.', ch: 'x.x.x.x.x.x.x.x.' },
  B: { bd: 'X...X...X...X...', lt: '...x..x..x...x..', ht: '.x.....x.....x..', lc: 'x..x..x...x..x..', hc: '..x.x.x...x.x.x.', cp: '....X.......X...', oh: '..x...x...x...x.' } });
beat({ name: 'Techno Rumble', bpm: 132, ir: 'hall', len: 90, fill: 'none', dist: [25, 0], kn: { bd: { decay: 0.85, pitch: 0.35 } },
  mix: { bd: [124, 63, 22] }, duck: 0.5, comp: { thresh: -14, ratio: 4 },
  A: { bd: 'X...X...X...X...', ch: '..x...x...x...x.', rs: 'x..x..x...x..x..', cp: '....x.......x...' },
  B: { bd: 'X...X...X...X...', ch: 'x.x.x.x.x.x.x.x.', oh: '..x...x...x...x.', rs: 'x..x..x...x..x..', cp: '....x.......x...', cy: 'X...............' } });
beat({ name: 'Warehouse', bpm: 130, ir: 'car-park', len: 80, fill: 'cp', dist: [35, 2], duck: 0.4,
  A: { bd: 'X...X...X...X...', cp: '....X.......X...', oh: '..x...x...x...x.', ch: 'xxxxxxxxxxxxxxxx', cb: '..x.....x....x..' },
  B: { bd: 'X...X...X...X.x.', cp: '....X.......X..x', oh: '..x...x...x...x.', ch: 'xxxxxxxxxxxxxxxx', cl: 'x..x..x..x..x...' } });
beat({ name: 'Detroit 125', bpm: 125, ir: 'plate', len: 80, fill: 'cp',
  A: { bd: 'X...X...X...X...', cp: '....X.......X...', ch: 'x.x.x.x.x.x.x.x.', oh: '..x...x...x...x.', cb: 'x..x..x...x.....' },
  B: { bd: 'X...X...X...X...', cp: '....X.......X...', ch: 'x.xxx.x.x.xxx.x.', oh: '..x...x...x...x.', cb: 'x..x..x...x..x..', cy: 'X...............' } });
beat({ name: 'Minimal Click', bpm: 126, groove: ['hat swing', 100], ir: 'room', len: 40, fill: 'none', kn: { bd: { decay: 0.35, click: 0.75 }, rs: { decay: 0.3 } },
  mix: { rs: [96, 84, 12], cl: [90, 42, 12] }, duck: 0.3,
  A: { bd: 'X...X...X...X...', rs: '...x..x....x..x.', ch: '..x...x...x...x.', cl: '.x.......x......' },
  B: { bd: 'X...X...X...X...', rs: '...x..x....x.x..', ch: '..x...x...x...x.', cl: '.x.....x.x......', cp: '....x.......x...' } });
beat({ name: 'Dub Techno', bpm: 118, ir: 'spring', len: 110, fill: 'none', kn: { bd: { decay: 0.6, tone: 0.3 } },
  mix: { rs: [90, 80, 60], cp: [92, 50, 50], oh: [78, 56, 20] }, duck: 0.5,
  A: { bd: 'X...X...X...X...', rs: '......x.......x.', oh: '..x...x...x...x.', ch: 'x.x.x.x.x.x.x.x.' },
  B: { bd: 'X...X...X...X...', rs: '...x..x.......x.', cp: '..........x.....', oh: '..x...x...x...x.', ch: 'xxxxxxxxxxxxxxxx' } });
beat({ name: 'Acid Jack', bpm: 128, ir: 'plate', len: 50, fill: 'sd', dist: [20, 1],
  A: { bd: 'X...X...X...X...', sd: '....X.......X...', ch: 'x.xxx.xxx.xxx.xx', oh: '..x...x...x...x.', cl: '..x..x..x..x..x.' },
  B: { bd: 'X...X...X..xX...', sd: '....X.......X...', cp: '....X.......X...', ch: 'x.xxx.xxx.xxx.xx', oh: '..x...x...x...x.' } });
beat({ name: 'Industrial', bpm: 112, ir: 'rail-tunnel', len: 100, fill: 'toms', dist: [55, 1], comp: { thresh: -16, ratio: 6 },
  kn: { sd: { snappy: 0.9, tone: 0.7 } },
  A: { bd: 'X.....X.X.......', sd: '....X.......X...', cp: '....X.......X...', ch: 'x.x.x.x.x.x.x.x.', cb: 'x...x...x...x...' },
  B: { bd: 'X.....X.X.....x.', sd: '....X.......X.xx', cp: '....X.......X...', ch: 'xxxxxxxxxxxxxxxx', lt: 'x.......x.......' } });
// == uk and breaks ==
beat({ name: '2-Step 132', bpm: 132, groove: ['swing 62', 100], ir: 'plate', len: 70, fill: 'none',
  A: { bd: 'X.........x.....', sd: '....X.......X...', rs: '..x.....x.....x.', ch: 'x.x.x.x.x.x.x.x.', oh: '......x.......x.' },
  B: { bd: 'X......x..x.....', sd: '....X.......X...', rs: '..x..x..x.....x.', ch: 'x.xxx.x.x.xxx.x.', ma: 'xxxxxxxxxxxxxxxx' } });
beat({ name: 'UK Funky', bpm: 130, ir: 'room', len: 60, fill: 'toms', duck: 0.35,
  A: { bd: 'X...X...X...X...', cp: '....X.......X...', lt: '...x.....x......', mt: '......x.......x.', ch: 'x.xxx.xxx.xxx.xx', lc: 'x..x..x...x..x..' },
  B: { bd: 'X...X...X...X...', cp: '....X.......X...', lt: '...x..x..x....x.', ht: '.x.......x......', ch: 'x.xxx.xxx.xxx.xx', ma: 'x.x.x.x.x.x.x.x.' } });
beat({ name: 'Breaks 135', bpm: 135, ir: 'chamber', len: 60, fill: 'sd', kn: { sd: { snappy: 0.7 } },
  A: { bd: 'X.x.......xx....', sd: '....X..x.x..X...', ch: 'x.x.x.x.x.x.x.x.', oh: '..............x.' },
  B: { bd: 'X.x.......x.....', sd: '....X..x.x..X..x', ch: 'x.x.x.x.x.x.x.x.', cy: 'X...............', rs: '.....x.......x..' } });
beat({ name: 'Big Beat', bpm: 120, ir: 'hall', len: 70, fill: 'toms', dist: [35, 0], comp: { thresh: -16, ratio: 5 },
  A: { bd: 'X.....x...X.....', sd: '....X.......X...', ch: 'x.xxx.xxx.xxx.xx', oh: '......x.........' },
  B: { bd: 'X.....x...X.x...', sd: '....X..x....X...', ch: 'x.xxx.xxx.xxx.xx', oh: '......x.......x.', cy: 'X...............' } });
beat({ name: 'DnB Roller', bpm: 172, ir: 'plate', len: 60, fill: 'sd', kn: { sd: { snappy: 0.7, tone: 0.6 } },
  A: { bd: 'X.........X.....', sd: '....X.......X...', ch: 'x.x.x.x.x.x.x.x.', rs: '..............x.' },
  B: { bd: 'X.........x.x...', sd: '....X.......X...', ch: 'x.xxx.x.x.xxx.x.', oh: '......x.........', ma: 'xxxxxxxxxxxxxxxx' } });
beat({ name: 'Jungle Run', bpm: 165, groove: ['swing 54', 100], ir: 'room', len: 50, fill: 'sd',
  A: { bd: 'X.x.......x.....' + 'X.........x..x..', sd: '....X..x.x..X...' + '....X..x.x..X.x.', ch: r('x.x.', 8), rs: '..x.............' + '......x.........' },
  B: { bd: 'X.x.......x.....' + 'X.x...x...x.....', sd: '....X..x.x..X..x' + '.x..X..x.x..X.xx', ch: r('xxx.', 8), cy: 'X' + r('.', 31) } });
beat({ name: 'Halftime 85', bpm: 85, ir: 'hall', len: 90, fill: 'none', kn: { bd: { decay: 0.8 } },
  mix: { sd: [110, 63, 30] },
  A: { bd: 'X.....x.........' + 'X.x.......x.....', sd: '........X.......' + '........X.......', ch: r('x.x.', 8), oh: r('.', 14) + 'x.' + r('.', 16) },
  B: { bd: 'X.....x...x.....' + 'X.x.......x...x.', sd: '........X.......' + '........X.....x.', ch: r('x.xx', 8), rs: '...x........' + '..x.' + r('.', 16) } });
// == latin, caribbean and african ==
beat({ name: 'Dembow 96', bpm: 96, ir: 'room', len: 50, fill: 'sd',
  A: { bd: 'X...X...X...X...', sd: '...x..x....x..x.', ch: 'x.x.x.x.x.x.x.x.', cl: '...x..x....x..x.' },
  B: { bd: 'X...X...X...X...', sd: '...x..x....x..x.', ch: 'xxxxxxxxxxxxxxxx', ht: '.......x........', lc: 'x.....x...x...x.' } });
beat({ name: 'Dancehall', bpm: 100, ir: 'spring', len: 80, fill: 'toms',
  A: { bd: 'X..x..x...X..x..', rs: '...x..x....x..x.', cp: '....X.......X...', ch: 'x.x.x.x.x.x.x.x.', oh: '..........x.....' },
  B: { bd: 'X..x..x...X..x..', rs: '...x..x....x..x.', cp: '....X.......X...', ch: 'xxxxxxxxxxxxxxxx', cb: 'x.....x.....x...' } });
beat({ name: 'One Drop', bpm: 76, groove: ['triplet', 60], ir: 'spring', len: 100, fill: 'none', kn: { sd: { tone: 0.3, snappy: 0.3 } },
  mix: { rs: [100, 63, 45], sd: [96, 63, 40] },
  A: { bd: '........X.......', rs: '........X.......', ch: 'x.x.x.x.x.x.x.x.', oh: '..............x.' },
  B: { bd: '........X.......', rs: '........X.....x.', ch: 'x.xxx.xxx.xxx.xx', ht: '......x.........', sd: '...............x' } });
beat({ name: 'Moombah 108', bpm: 108, ir: 'room', len: 50, fill: 'toms', duck: 0.35,
  A: { bd: 'X...X...X...X...', sd: '...x..x....x..x.', cp: '....X.......X...', ch: 'x.xxx.xxx.xxx.xx', lc: '..x.....x.....x.' },
  B: { bd: 'X...X...X...X...', sd: '...x..x....x..x.', cp: '....X.......X...', ch: 'x.xxx.xxx.xxx.xx', ht: '.......x......x.', oh: '..x.......x.....' } });
beat({ name: 'Cumbia 92', bpm: 92, ir: 'living-room', len: 60, fill: 'toms', kn: { ma: { decay: 0.6 } },
  A: { bd: 'X.......X.......', ma: 'x.xxx.xxx.xxx.xx', lc: '..x.x.....x.x...', hc: 'x.......x.......', cb: '....x.......x...' },
  B: { bd: 'X.......X.......', ma: 'x.xxx.xxx.xxx.xx', lc: '..x.x.x...x.x.x.', hc: 'x.......x.......', cl: '..x..x....x..x..', rs: '....x.......x...' } });
beat({ name: 'Bossa Nova', bpm: 132, ir: 'small-church', len: 50, fill: 'none', kn: { rs: { decay: 0.4 } },
  mix: { bd: [100, 63, 6], rs: [96, 70, 18], ch: [84, 70, 6] }, comp: false, duck: 0,
  A: { bd: 'X..xX..xX..xX..x' + 'X..xX..xX..xX..x', rs: 'x..x..x...x..x..' + '..x..x...x..x...', ch: r('x.x.', 8) },
  B: { bd: 'X..xX..xX..xX..x' + 'X..xX..xX..xX..x', rs: 'x..x..x...x..x..' + '..x..x...x..x...', ma: r('xxxx', 8), cy: r('x.x.', 8) } });
beat({ name: 'Baile Funk', bpm: 130, ir: 'room', len: 40, fill: 'cp', dist: [20, 2], kn: { bd: { decay: 0.8 } },
  A: { bd: 'X..x..x...x..x..', cp: '...X..X....X..X.', lc: 'x..x..x.x..x..x.', mt: '..x.......x.....', ch: 'x.x.x.x.x.x.x.x.' },
  B: { bd: 'X..x..x...x..x..', cp: '...X..X....X..X.', lc: 'x..x..x.x..x..x.', lt: '..x.....x.x.....', ht: '.....x.......x..', ch: 'xxxxxxxxxxxxxxxx' } });
beat({ name: 'Afrobeats 106', bpm: 106, groove: ['swing 54', 100], ir: 'room', len: 60, fill: 'toms',
  A: { bd: 'X......x..X.....', rs: '...x..x....x..x.', cp: '....X.......X...', ma: 'x.xxx.xxx.xxx.xx', lc: '..x...x...x.x...', hc: 'x.....x.....x...' },
  B: { bd: 'X......x..X..x..', rs: '...x..x....x..x.', cp: '....X.......X...', ma: 'x.xxx.xxx.xxx.xx', lc: '..x.x.x...x.x...', cb: 'x.x..x.x..x.x...', ch: '..x...x...x...x.' } });
beat({ name: 'Amapiano', bpm: 112, groove: ['swing 54', 100], ir: 'chamber', len: 70, fill: 'none', kn: { lt: { decay: 0.95, pitch: 0.3 } },
  mix: { lt: [127, 63, 4], ma: [96, 50, 8] }, duck: 0.3,
  A: { bd: 'X...X...X...X...', lt: '..........x..x.x', rs: '...x..x....x..x.', ma: 'xxxxxxxxxxxxxxxx', cp: '....X.......X...' },
  B: { bd: 'X...X...X...X...', lt: '..x.......x..x.x', rs: '...x..x....x..x.', ma: 'xxxxxxxxxxxxxxxx', cp: '....X.......X...', oh: '..x...x...x...x.' } });
beat({ name: 'Gqom Toms', bpm: 126, ir: 'car-park', len: 80, fill: 'toms', kn: { lt: { decay: 0.8 } },
  A: { bd: 'X.....X.....X...', lt: '...x.....x.....x', ht: '......x.....x...', ch: '..x...x...x...x.' },
  B: { bd: 'X.....X.....X...', lt: '...x.....x..x..x', ht: '......x.x...x...', ch: '..x...x...x...x.', cp: '........X.......' } });
beat({ name: 'Kuduro', bpm: 132, ir: 'room', len: 50, fill: 'toms',
  A: { bd: 'X...X...X...X...', sd: '...x..x....x..x.', ht: '..x.......x.....', mt: '.......x.......x', ch: 'xxxxxxxxxxxxxxxx' },
  B: { bd: 'X...X...X...X...', sd: '...x..x....x..x.', ht: '..x...x...x...x.', lt: '.......x.......x', ch: 'xxxxxxxxxxxxxxxx', cb: 'x...x...x...x...' } });
beat({ name: 'Samba Sketch', bpm: 100, ir: 'small-church', len: 40, fill: 'toms', comp: false,
  A: { bd: 'X..xX..xX..xX..x', lc: '..x...x...x...x.', hc: '...x......x..x..', cb: 'x..x..x.x..x..x.', ma: 'xxxxxxxxxxxxxxxx', rs: '....x.......x...' },
  B: { bd: 'X..xX..xX..xX..x', lc: '..x.x.x...x.x.x.', hc: '...x...x..x..x..', cb: 'x..x..x.x..x..x.', ma: 'xxxxxxxxxxxxxxxx', cl: 'x.x..x.x.x..x.x.' } });
// == funk, disco, pop ==
beat({ name: 'Funk Ghosts', bpm: 100, groove: ['swing 54', 100], ir: 'room', len: 50, fill: 'sd', kn: { sd: { snappy: 0.6 } },
  A: { bd: 'X.x.......x..x..', sd: '....X..x.x..X..x', ch: 'xxxxxxxxxxxxxxxx', oh: '..............x.' },
  B: { bd: 'X.x....x..x.....', sd: '....X..x.x.xX..x', ch: 'xxxxxxxxxxxxxxxx', oh: '......x.......x.', cb: 'x.......x.......' } });
beat({ name: 'Disco 118', bpm: 118, ir: 'plate', len: 80, fill: 'toms',
  A: { bd: 'X...X...X...X...', sd: '....X.......X...', ch: 'x...x...x...x...', oh: '..x...x...x...x.' },
  B: { bd: 'X...X...X...X...', sd: '....X.......X...', cp: '....X.......X...', ch: 'xxxxxxxxxxxxxxxx', oh: '..x...x...x...x.', ma: 'x.xxx.xxx.xxx.xx' } });
beat({ name: 'Gated 80s', bpm: 118, ir: 'gated', len: 127, fill: 'toms', kn: { sd: { tone: 0.6, snappy: 0.7 } },
  mix: { sd: [112, 63, 60], lt: [102, 40, 40], mt: [102, 63, 40], ht: [102, 86, 40] }, comp: { thresh: -14, ratio: 4 },
  A: { bd: 'X.......X.x.....', sd: '....X.......X...', ch: 'x.x.x.x.x.x.x.x.' },
  B: { bd: 'X.......X.x.....', sd: '....X.......X...', ch: 'x.x.x.x.x.x.x.x.', cp: '....x.......x...', cy: 'X...............' } });
beat({ name: 'Synthwave', bpm: 100, ir: 'hall', len: 110, fill: 'toms', kn: { sd: { decay: 0.7 } },
  mix: { sd: [110, 63, 45], cp: [96, 63, 40] },
  A: { bd: 'X.......X.......', sd: '....X.......X...', cp: '....X.......X...', ch: 'xxxxxxxxxxxxxxxx' },
  B: { bd: 'X.......X.x.....', sd: '....X.......X...', cp: '....X.......X...', ch: 'xxxxxxxxxxxxxxxx', oh: '..x...x...x...x.' } });
beat({ name: 'Synth Pop', bpm: 122, ir: 'plate', len: 90, fill: 'toms', duck: 0.3,
  A: { bd: 'X...X...X...X...', cp: '....X.......X...', sd: '....x.......x...', ch: 'x.x.x.x.x.x.x.x.', ma: '..x...x...x...x.' },
  B: { bd: 'X...X...X..xX...', cp: '....X.......X...', sd: '....x.......x..x', ch: 'xxxxxxxxxxxxxxxx', cb: '..x.......x.....' } });
beat({ name: 'Slow Jam', bpm: 68, groove: ['triplet', 80], ir: 'hall', len: 100, fill: 'none', kn: { bd: { decay: 0.8 } },
  mix: { sd: [100, 63, 40], cp: [96, 63, 36] }, comp: { thresh: -18, ratio: 3 },
  A: { bd: 'X......x..x.....', cp: '....X.......X...', ch: 'x.xxx.xxx.xxx.xx', oh: '..............x.' },
  B: { bd: 'X......x..x..x..', cp: '....X.......X...', sd: '....x.......x...', ch: 'x.xxx.xxx.xxx.xx', rs: '......x.......x.' } });
// == fast and odd ==
beat({ name: 'Footwork 160', bpm: 160, ir: 'room', len: 40, fill: 'none', kn: { bd: { decay: 0.7 } },
  A: { bd: 'X..x..x...x..x..', cp: '........X.......', ch: '..x...x...x...x.', rs: 'x..x..x..x..x...' },
  B: { bd: 'X..x..x.X..x..x.', cp: '........X.......', ch: 'x.xxx.xxx.xxx.xx', rs: 'x..x..x..x..x...', ht: '...........x..x.' } });
beat({ name: 'Jersey Club', bpm: 140, ir: 'room', len: 40, fill: 'none',
  A: { bd: 'X...X...X.X.X...', cp: '....X.......X...', ch: 'x.x.x.x.x.x.x.x.', oh: '..............x.' },
  B: { bd: 'X...X...X.X.X.x.', cp: '....X.......X.x.', ch: 'x.x.x.x.x.x.x.x.', cb: 'x.......x.......' } });
beat({ name: 'Gallop', bpm: 138, groove: ['gallop', 100], ir: 'plate', len: 60, fill: 'toms',
  A: { bd: 'X...X...X...X...', cp: '....X.......X...', ch: 'x.xxx.xxx.xxx.xx', oh: '..x...x...x...x.' },
  B: { bd: 'X...X...X...X...', cp: '....X.......X...', ch: 'x.xxx.xxx.xxx.xx', ht: '...x...x...x....', mt: '.x...x...x...x..' } });
beat({ name: 'Cathedral Pulse', bpm: 70, ir: 'cathedral', len: 120, fill: 'none', comp: false, duck: 0,
  mix: { bd: [118, 63, 30], sd: [96, 63, 70], cy: [80, 40, 60], rs: [90, 86, 70] },
  A: { bd: 'X.........x.....', sd: '........X.......', rs: '.....x.........x', cy: 'X...............' },
  B: { bd: 'X.........x..x..', sd: '........X.......', rs: '.....x.....x...x', ch: '..x...x...x...x.' } });
beat({ name: 'Reverse Swells', bpm: 90, ir: 'reverse', len: 110, fill: 'none',
  mix: { sd: [104, 63, 55], cp: [100, 63, 50], oh: [86, 50, 40] },
  A: { bd: 'X......x..X.....', sd: '....X.......X...', ch: 'x.x.x.x.x.x.x.x.', oh: '...........x....' },
  B: { bd: 'X......x..X..x..', cp: '....X.......X...', ch: 'x.x.x.x.x.x.x.x.', oh: '...x.......x....' } });
beat({ name: 'Piano Room', bpm: 96, groove: ['laid back', 100], ir: 'inside-piano', len: 80, fill: 'sd',
  mix: { sd: [104, 63, 30], ch: [86, 70, 20] },
  A: { bd: 'X.......x.X.....', sd: '....X.......X...', ch: 'x.x.x.x.x.x.x.x.', rs: '.......x........' },
  B: { bd: 'X.......x.X..x..', sd: '....X.......X...', ch: 'x.xxx.x.x.xxx.x.', cl: '..x.......x.....' } });
beat({ name: 'Midiverb Funk', bpm: 108, groove: ['push-pull', 100], ir: 'midiverb-ii', len: 90, fill: 'toms',
  A: { bd: 'X..x....X.x.....', sd: '....X.......X...', cp: '....x.......x...', ch: 'x.x.x.x.x.x.x.x.', cb: '......x.......x.' },
  B: { bd: 'X..x....X.x..x..', sd: '....X..x....X...', ch: 'x.xxx.xxx.xxx.xx', oh: '..............x.', cb: '......x.......x.' } });
beat({ name: 'Wood Shop', bpm: 112, ir: 'wood-shop', len: 70, fill: 'toms', comp: false,
  A: { bd: 'X.......X.......', cl: 'x..x..x...x..x..', rs: '....x.......x...', lc: '..x.....x.x.....', ma: 'x.x.x.x.x.x.x.x.' },
  B: { bd: 'X.....x.X.......', cl: 'x..x..x...x..x..', rs: '....x.......x...', mc: '..x...x...x.x...', hc: '.x.......x......', ma: 'x.x.x.x.x.x.x.x.' } });
beat({ name: 'Bedroom Tape', bpm: 86, groove: ['drunk', 100], ir: 'empty-bedroom', len: 70, fill: 'none', dist: [15, 0],
  kn: { ch: { tone: 0.3 } }, mix: { ch: [80, 66, 10] }, comp: { thresh: -18, ratio: 4 },
  A: { bd: 'X.......x.x.....', sd: '....X.......X...', ch: 'x.x.x.x.x.x.x.x.' },
  B: { bd: 'X.....x...x..x..', sd: '....X.......X.x.', ch: 'x.x.x.x.xxx.x.x.', ma: '..x...x...x...x.' } });

// ---- build each preset ----
const steps = (s) => s.length;
function lanes(def) {
  const len = Math.max(16, ...Object.values(def).map(steps));
  const bars = Math.min(4, Math.ceil(len / 16));
  const L = Object.fromEntries(IDS.map((id) => [id, { on: new Array(64).fill(0), acc: new Array(64).fill(0) }]));
  for (const id in def) {
    if (!L[id]) throw new Error('no such sound ' + id);
    const s = def[id];
    if (s.length % 16 || !/^[.xX]+$/.test(s)) throw new Error(`a lane of ${s.length} steps: ${s}`);
    // (a lane shorter than the pattern repeats)
    for (let i = 0; i < bars * 16; i++) { const c = s[i % s.length]; L[id].on[i] = c === '.' ? 0 : 1; L[id].acc[i] = c === 'X' ? 1 : 0; }
  }
  return { L, bars };
}
const clone = (o) => JSON.parse(JSON.stringify(o));
// the main pattern with a fill over its last beat
function withFill(p, kind) {
  const q = clone(p.L), end = p.bars * 16, from = end - 4;
  const clear = (id) => { for (let i = from; i < end; i++) { q[id].on[i] = 0; q[id].acc[i] = 0; } };
  const put = (id, pat) => { for (let i = 0; i < 4; i++) if (pat[i] !== '.') { q[id].on[from + i] = 1; q[id].acc[from + i] = pat[i] === 'X' ? 1 : 0; } };
  if (kind === 'none') { // a stop: just the hats, then the kick on the last 16th
    for (const id of ['bd', 'sd', 'cp']) clear(id); put('bd', '...x');
  } else if (kind === 'toms') { for (const id of ['bd', 'sd', 'cp', 'lt', 'mt', 'ht']) clear(id); put('ht', 'X...'); put('mt', '.xx.'); put('lt', '...X'); }
  else if (kind === 'cp') { for (const id of ['sd', 'cp']) clear(id); put('cp', 'x.xX'); }
  else { for (const id of ['sd', 'cp']) clear(id); put('sd', 'xxxX'); }
  return { L: q, bars: p.bars };
}
const without = (p, ids) => { const q = clone(p.L); for (const id of ids) q[id] = { on: new Array(64).fill(0), acc: new Array(64).fill(0) }; return { L: q, bars: p.bars }; };
const only = (p, keep) => without(p, IDS.filter((id) => !keep.includes(id)));

const out = [], names = new Set();
for (const b of B) {
  if (names.has(b.name)) throw new Error('two beats named ' + b.name);
  if (b.name.length > 16) throw new Error(b.name + ' is longer than 16 characters');
  names.add(b.name);
  const A = lanes(b.A), Bv = lanes(b.B);
  const pats = [A, Bv, withFill(A, b.fill || 'sd'), without(A, ['bd']), only(A, ['bd', 'ch', 'oh', 'ma'])];
  const p = clone(base);
  p.name = b.name;
  const s = p.song;
  s.tempo = b.bpm;
  s.groove = { type: b.groove ? b.groove[0] : 'straight', depth: b.groove ? b.groove[1] : 100 };
  const c = b.comp === false ? { comp: false } : { comp: true, thresh: -12, ratio: 3, ...(b.comp || {}) };
  s.master = { ...s.master, ...c, duckOn: (b.duck ?? 0.25) > 0, duck: b.duck || 0.25 };
  const f = p.fx3.params;
  f.ir = b.ir || 'plate';
  f.verb = { ...f.verb, len: b.len ?? 100 };
  f.dist = { ...f.dist, mix: b.dist ? b.dist[0] : 0, type: b.dist ? b.dist[1] : 0 };
  const values = {};
  for (const id of IDS) values[id] = { ...KNOBS[id], ...(b.kn?.[id] || {}) };
  for (const id in b.kn || {}) for (const k in b.kn[id]) if (!(k in KNOBS[id])) throw new Error(`${b.name}: ${id} has no knob ${k}`);
  const vmix = {};
  for (const id of IDS) { const [vol, pan, verb] = b.mix?.[id] || MIX0[id]; vmix[id] = { verb, pan, vol }; }
  // (kept small: only the lanes that play, cut to the pattern's bars; the app fills in the rest, g8Clean, and
  // patterns 6 to 8 start empty)
  const slim = (q) => Object.fromEntries(IDS.filter((id) => q.L[id].on.some(Boolean))
    .map((id) => [id, { on: q.L[id].on.slice(0, q.bars * 16), acc: q.L[id].acc.slice(0, q.bars * 16) }]));
  p.e808 = { values, vmix, pats: pats.map(slim), lens: [...pats.map((q) => q.bars), 1, 1, 1], cur: 0 };
  out.push(p);
}
const file = new URL('../presets/beats.json', import.meta.url);
writeFileSync(file, JSON.stringify({ elixir: 1, presets: out }) + '\n');
console.log(`${out.length} beats -> presets/beats.json`);
