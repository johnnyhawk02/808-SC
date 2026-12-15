// ---- the randomisers' settings (Elixir Mobile): the ranges and chances each randomise button uses, edited in the
// hidden settings pop-up (tap ELIXIR) and kept in this browser. Percentages are 0..100; Lo/Hi pairs are ranges ----
const RAND0 = {
  every: { rushVoice: 1, genre: 1, energyLo: 45, energyHi: 90, fillsLo: 0, fillsHi: 100, groove: 1, depthLo: 5, depthHi: 50 },
  pattern: { genre: 1, energyLo: 35, energyHi: 95, fillsLo: 0, fillsHi: 100, groove: 1, depthLo: 50, depthHi: 100 },
  alterfx: { amount: 10 },
};
const RAND_KEY = 'elixir808-rand';
const RAND = (() => { let s = {}; try { s = JSON.parse(localStorage.getItem(RAND_KEY)) || {}; } catch (e) {} return Object.fromEntries(Object.entries(RAND0).map(([k, d]) => [k, { ...d, ...(s[k] || {}) }])); })();
const saveRand = () => { try { localStorage.setItem(RAND_KEY, JSON.stringify(RAND)); } catch (e) {} };
// a whole number from a Lo..Hi pair (either way round), and a yes for a percentage chance
const rRange = (a, b) => { const lo = Math.min(a, b), hi = Math.max(a, b); return lo + Math.floor(rnd() * (hi - lo + 1)); };
const rChance = (pct) => rnd() * 100 < pct;
let rngState = (Date.now() ^ 0x9e3779b9) >>> 0 || 1;
const rnd = () => { rngState ^= rngState << 13; rngState >>>= 0; rngState ^= rngState >>> 17; rngState ^= rngState << 5; rngState >>>= 0; return rngState / 4294967296; };
