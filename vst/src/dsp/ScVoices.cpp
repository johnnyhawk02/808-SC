// C++ port of voices/sc/: the SC voices (bass-808.js, snare.js, snare-808.js, tom-808.js, rim-808.js, clap-808.js,
// cowbell-808.js, cymbal-808.js, hats-808.js, metal.js, dsp.js), the calibration (sc-calibration.js) and the wrappers
// that map the kit's knobs onto them (sc-voices.js). Operation for operation as the JavaScript, so the two match
// sample by sample (vst/tests/voices.cpp with MODEL=sc).
#include "ScVoices.h"
#include "VoicesCircuit.h"
#include <algorithm>
#include <cstring>
#include <limits>
#include <map>
#include <vector>

namespace t8 {

namespace {

const double PI = M_PI;
inline double clamp01(double v) { return std::min(std::max(v, 0.0), 1.0); }
inline double jsRound(double x) { return std::floor(x + 0.5); }
// s ** ((clamp01(v) - 0.5) * 2)
inline double span(double v, double s) { return std::pow(s, (clamp01(v) - 0.5) * 2); }
// the SC voices' own map3: lo·(mid/lo)^(2p) .. mid·(hi/mid)^(2p−1)
inline double map3s(double p, double lo, double mid, double hi) { return p < 0.5 ? lo * std::pow(mid / lo, 2 * p) : mid * std::pow(hi / mid, 2 * p - 1); }
inline double onePoleA(double f, double sr) { return 1 - std::exp(-2 * PI * std::min(f, sr * 0.45) / sr); }
// a frequency multiplier as an SC knob that spans x1/s .. xs around 0.5
inline double spanKnob(double m, double s) { return 0.5 + std::log(m) / (2 * std::log(s)); }

// ---- dsp.js ----
double sgnpow(double x, double e) {
    const double y = std::pow(std::abs(x), e);
    if (!std::isfinite(y)) return 0;
    return x < 0 || (x == 0 && std::signbit(x)) ? -y : y;
}
double follow(double c, int os) { return os == 1 || c >= 1 ? c : 1 - std::pow(1 - c, 1.0 / os); }
int histLen(double sr) { return std::max(1, (int) jsRound(sr * 0.001)); }

struct XorShift64 {
    uint64_t x;
    explicit XorShift64(uint64_t seed) : x(seed) {}
    double next() {
        x ^= x << 13; x ^= x >> 7; x ^= x << 17;
        return (double) (x >> 11) / 9007199254740992.0 * 2 - 1;
    }
};
struct XorShift32 {
    uint32_t x;
    explicit XorShift32(uint32_t seed) : x(seed) {}
    double next() {
        x ^= x << 13; x ^= x >> 17; x ^= x << 5;
        const float a = (float) x, b = (float) ((double) a / 4294967296.0);
        return (double) (float) ((double) b * 2 - 1);
    }
};

double besselI0(double x) {
    double sum = 1, term = 1;
    for (int k = 1; k < 50; k++) { term *= std::pow(x / (2 * k), 2); sum += term; if (term < 1e-12 * sum) break; }
    return sum;
}

// ---- sc-calibration.js ----
const std::map<std::string, std::array<double, 2>> SC_GAIN = {
    { "bd", { 0.18198, 0.1853 } }, { "sd", { 0.17303, 0.32017 } }, { "lt", { 0.10329, 0.28647 } }, { "mt", { 0.0814, 0.21954 } },
    { "ht", { 0.11803, 0.31081 } }, { "lc", { 0.19013, 0.32406 } }, { "mc", { 0.11038, 0.19446 } }, { "hc", { 0.17207, 0.26243 } },
    { "rs", { 0.11146, 0.25474 } }, { "cl", { 0.53741, 0.82584 } }, { "cp", { 0.83724, 2.0094 } }, { "ma", { 1.3114, 2.0369 } },
    { "cb", { 0.1887, 0.2112 } }, { "cy", { 236.32, 382.02 } }, { "oh", { 0.29085, 0.30801 } }, { "ch", { 0.14436, 0.12819 } },
};
struct Trim { const char* knob; double lo, hi; };
const std::map<std::string, std::vector<Trim>> SC_TRIM = {
    { "bd", { { "tone", -0.5, 0.3 }, { "decay", 1.3, -0.4 }, { "pitch", -7.4, 2.4 }, { "click", -2.1, 2.3 }, { "attack", -7.3, -1.2 } } },
    { "sd", { { "tone", -1, -2.2 }, { "snappy", -1.2, 2.6 }, { "pitch", -4.3, 4.5 }, { "decay", 1.4, -1.6 }, { "wires", 0, -0.5 }, { "snapdec", -0.6, 0.5 } } },
    { "lt", { { "tuning", -2.4, 3.3 }, { "pitch", -6.1, 4.7 }, { "decay", -4.6, 5.3 }, { "noise", 2.3, -7.5 } } },
    { "mt", { { "tuning", -2.5, 3.5 }, { "pitch", -5.4, 4.6 }, { "decay", -3.7, 5.2 }, { "noise", 3.2, -9.1 } } },
    { "ht", { { "tuning", -2.6, 3.4 }, { "pitch", -5.1, 4.9 }, { "decay", -4.7, 5.1 }, { "noise", 3, -8.4 } } },
    { "lc", { { "tuning", -2.1, 2.6 }, { "pitch", -4.3, 4.1 }, { "decay", -9.2, 9.4 } } },
    { "mc", { { "tuning", -2.3, 2.7 }, { "pitch", -4.4, 3.5 }, { "decay", -9.2, 9.4 } } },
    { "hc", { { "tuning", -2.2, 2.6 }, { "pitch", -4.4, 0.3 }, { "decay", -8.9, 9.3 } } },
    { "rs", { { "pitch", 1.1, -0.8 }, { "decay", 3, -7 }, { "click", -0.1, 0.1 } } },
    { "cl", { { "pitch", -4.1, -2.4 }, { "decay", -2, 0.2 } } },
    { "cp", { { "snap", 0, -0.3 }, { "pitch", -1.3, 0.4 }, { "decay", -0.1, 0.1 }, { "spacing", -2.3, 0.2 } } },
    { "ma", { { "pitch", -3, 14.8 }, { "decay", 0.9, 0.3 } } },
    { "cb", { { "pitch", 3.2, -4.8 }, { "decay", 1.3, -6.2 }, { "detune", -0.9, -2.8 }, { "ring", -10.5, 11.8 } } },
    { "cy", { { "tone", -0.2, -0.8 }, { "decay", -0.2, 0 }, { "pitch", 0.2, -0.3 }, { "spread", 0.2, 2 } } },
    { "oh", { { "decay", 0.5, 0 }, { "pitch", -0.7, 1.2 }, { "spread", 0.2, 1.4 }, { "tone", -5, -3.2 } } },
    { "ch", { { "pitch", -0.8, 1.2 }, { "decay", 1.8, -0.6 }, { "spread", 0.2, 3.3 }, { "tone", -3.5, 0.2 } } },
};
// dsp/calibration.js LEVEL: the LEVEL pot's gain at 1/4 and 1/2 rotation
const std::map<std::string, std::array<double, 2>> LEVEL = {
    { "bd", { 0.25, 0.5 } }, { "sd", { 0.0342, 0.1338 } }, { "lt", { 0.0306, 0.1203 } }, { "mt", { 0.0314, 0.1234 } },
    { "ht", { 0.0315, 0.1239 } }, { "lc", { 0.0304, 0.1195 } }, { "mc", { 0.0306, 0.1202 } }, { "hc", { 0.0311, 0.1224 } },
    { "rs", { 0.0312, 0.1225 } }, { "cl", { 0.0303, 0.1193 } }, { "cp", { 0.0339, 0.132 } }, { "ma", { 0.06, 0.2212 } },
    { "cb", { 0.0279, 0.1099 } }, { "cy", { 0.055, 0.2035 } }, { "oh", { 0.049, 0.1824 } }, { "ch", { 0.0659, 0.2349 } },
};
double levelLaw(const std::array<double, 2>& pts, double l) {
    l = clamp(l, 0, 1);
    const double g25 = pts[0], g50 = pts[1];
    if (l <= 0.25) return g25 * l / 0.25;
    if (l <= 0.5) return g25 * std::pow(g50 / g25, (l - 0.25) / 0.25);
    return g50 * std::pow(1 / g50, (l - 0.5) / 0.5);
}

// ---- bass-808.js ----
class Bass808 {
public:
    explicit Bass808(double sr_) : sr(sr_) { cA = 1 - std::exp(-2 * PI * 400 / sr); }
    void trigger(double velocity) { pending = true; acc = clamp01(velocity - 1); }
    double tick(double tune, double tone, double dec, double pamt, double vol, double click, double hold) {
        const double f0K = 49.448, glideC = 0.10995, glideKC = 0.26297, d0 = 0.051816, d5 = 0.30798, d1 = 0.8824,
            fast = 2.396, seg = 0.0048509, kick1 = 1.6009, kick2 = 0.31928, clickC = 0.78865, accent = 2.07, gain = 8.64;
        if (!(vol == volKey)) { volKey = vol; lvlT = sgnpow(vol, 1.12); }
        lvl += 0.02 * (lvlT - lvl);
        if (!(tone == toneKey)) {
            toneKey = tone;
            const double vr = 10e3 * std::pow(1 - clamp01(tone), 2) + 1;
            const double R = 220 + (vr * 10e3) / (vr + 10e3);
            tA = 1 - std::exp(-2 * PI * std::min(1 / (2 * PI * R * 0.1e-6), sr * 0.45) / sr);
        }
        if (pending) {
            pending = false;
            t10 = map3s(clamp01(dec), d0, d5, d1);
            f0 = f0K * std::pow(1.5, (clamp01(tune) - 0.5) * 2) * pitch;
            q = PI * f0K * t10 / std::log(10.0);
            gK = std::exp(-1 / (glideKC * t10 * sr));
            glide = glideC * 2 * clamp01(pamt);
            amp = 1 + (accent - 1) * acc;
            t = 0; g = 1;
            segN = std::max(1.0, jsRound(seg * std::pow(3.0, (clamp01(hold) - 0.5) * 2) * sr));
            clickK = clickC * 2 * clamp01(click);
            res(f0 * (1 + glide) * fast);
            kick(amp * kick1);
        }
        if (t > sr * 6) return 0;
        const double tt = t++;
        if (tt == segN) { res(f0 * (1 + glide * g)); kick(amp * kick2); }
        else if (tt > segN && (((int64_t) tt) & 15) == 0) res(f0 * (1 + glide * g));
        g *= gK;
        double x = 0;
        if (pulseN > 0) { pulseN -= 1; x = pulseH; }
        const double v3 = x - ic2;
        const double v1 = a1 * ic1 + a2 * v3;
        const double v2 = ic2 + a2 * ic1 + a3 * v3;
        ic1 = 2 * v1 - ic1; ic2 = 2 * v2 - ic2;
        double y = k * v1;
        const double ck = tt < sr * 0.001 ? amp * clickK : 0;
        cz += cA * (ck - cz);
        y += ck - cz;
        tz += tA * (y - tz);
        return tz * lvl * gain;
    }
    double pitch = 1, lvl = 0;
private:
    void res(double f_) {
        f_ = std::min(f_, sr * 0.45);
        f = f_;
        gg = std::tan(PI * f / sr); k = 1 / q;
        a1 = 1 / (1 + gg * (gg + k)); a2 = gg * a1; a3 = gg * a2;
    }
    void kick(double a) {
        const double s = std::abs(std::sin(PI * f * 0.001));
        pulseH = a / (2 * k * std::max(s, 0.05));
        pulseN = std::max(1.0, jsRound(0.001 * sr));
    }
    double sr, t = 1e9, amp = 0, g = 0, segN = 0, f = 48, q = 10;
    double ic1 = 0, ic2 = 0, gg = 0, k = 1, a1 = 0, a2 = 0, a3 = 0, pulseN = 0, pulseH = 0, tz = 0, tA = 0, cz = 0, cA;
    double volKey = std::numeric_limits<double>::quiet_NaN(), lvlT = 0, toneKey = std::numeric_limits<double>::quiet_NaN();
    bool pending = false;
    double f0 = 48, t10 = 0.3, acc = 0, gK = 0, glide = 0, clickK = 0;
};

// ---- snare-808.js ----
struct SnareKnobs { double tone = 0.5, snappy = 0.5, decay = 0.5, ndec = 0.5, wires = 0.5, color = 0.25; };
class SnareBase {
public:
    virtual ~SnareBase() = default;
    virtual void prepare(const SnareKnobs& k) = 0;
    virtual void trigger(double velocity) = 0;
    virtual double tick(double bal, double pitchKnob) = 0;
    double pitch = 1;
};

class Snare808 : public SnareBase {
    struct Drum {
        double ic1 = 0, ic2 = 0, k = 1, a1 = 0, a2 = 0, a3 = 0, f = 100;
        void set(double f_, double q, double sr) {
            f = std::min(f_, sr * 0.45);
            const double g = std::tan(PI * f / sr); k = 1 / q;
            a1 = 1 / (1 + g * (g + k)); a2 = g * a1; a3 = g * a2;
        }
        double height(double amp) const { return amp / (2 * k * std::max(std::abs(std::sin(PI * f * 0.001)), 0.05)); }
        double tick(double x) {
            const double v3 = x - ic2, v1 = a1 * ic1 + a2 * v3, v2 = ic2 + a2 * ic1 + a3 * v3;
            ic1 = 2 * v1 - ic1; ic2 = 2 * v2 - ic2;
            return k * v1;
        }
    };
    static constexpr double fLo = 173.4, qLo = 15.6, fHi = 311.96, qHi = 9.3346, kLo = 0.16556, kHi = 0.25863, nK = 1.4254,
        nAtt = 9.2e-6, nDec = 0.033062, nLp = 861.69, outLp = 9227.3, wiresF = 2750, wiresQ = 0.731, VB = 4.44, VB_ACC = 8.88, gain = 13.73;
public:
    explicit Snare808(double sr_, uint32_t seed = 808) : sr(sr_), noise(seed) {
        att = std::exp(-1 / (nAtt * sr));
        nA = onePoleA(nLp, sr); oA = onePoleA(outLp, sr); cA = onePoleA(1 / (2 * PI * 27e3 * 0.01e-6), sr);
        vb = VB;
    }
    void prepare(const SnareKnobs& kk) override {
        const double wires = kk.wires;
        if (!hasK || kk.tone != o.tone) {
            const double t = clamp01(kk.tone), R = 100e3, ra = std::max(1.0, t * R), rb = std::max(1.0, R - ra);
            const double load = 100e3 / ((ra * rb) / R + 100e3);
            gLo = (rb / R) * load; gHi = (ra / R) * load;
        }
        if (!hasK || kk.ndec != o.ndec) dec = std::exp(-1 / (nDec * span(kk.ndec, 3) * sr));
        if (!hasK || wires != o.wires) {
            const double w = 2 * PI * std::min(wiresF * span(wires, 2), sr * 0.45) / sr;
            const double cw = std::cos(w), al = std::sin(w) / (2 * wiresQ), a0 = 1 + al;
            hb[0] = (1 + cw) / 2 / a0; hb[1] = -(1 + cw) / a0; hb[2] = (1 + cw) / 2 / a0; hb[3] = -2 * cw / a0; hb[4] = (1 - al) / a0;
        }
        o = kk; hasK = true;
    }
    void trigger(double velocity) override { pending = true; vb = VB + (VB_ACC - VB) * clamp01(velocity - 1); }
    double tick(double bal, double pitchKnob) override {
        if (pending && hasK) { pending = false; start(pitchKnob); }
        double xl = 0, xh = 0;
        if (pulseN > 0) { pulseN -= 1; xl = hLo; xh = hHi; }
        const double b = clamp01(bal);
        const double drum = (gLo * lo.tick(xl) + gHi * hi.tick(xh)) * std::min(1.0, 2 - 2 * b);
        eC *= dec;
        eS = eC + (eS - eC) * att;
        double snap = 0;
        if (eS > 1e-6 || eC > 1e-6) {
            nz += nA * (noise.next() * eS - nz);
            const double x = nz;
            const double y = hb[0] * x + hb[1] * x1 + hb[2] * x2 - hb[3] * y1 - hb[4] * y2;
            x2 = x1; x1 = x; y2 = y1; y1 = y;
            cz += cA * (y - cz);
            snap = (y - cz) * std::min(1.0, 2 * b);
        }
        oz += oA * (drum + snap - oz);
        return oz * gain;
    }
private:
    void start(double pitchKnob) {
        const double m = span(pitchKnob, 1.5) * pitch, d = span(o.decay, 3);
        lo.set(fLo * m, qLo * d, sr); hi.set(fHi * m, qHi * d, sr);
        hLo = lo.height(vb * kLo); hHi = hi.height(vb * kHi);
        pulseN = std::max(1.0, jsRound(0.001 * sr));
        const double s = clamp01(o.snappy);
        eC = std::max(0.0, vb * (1e3 + 10e3 * s) / 11e3 - 0.6) * nK;
    }
    double sr; XorShift32 noise; Drum lo, hi;
    double pulseN = 0, hLo = 0, hHi = 0, eC = 0, eS = 0, att, dec = 0, gLo = 0.5, gHi = 0.5;
    SnareKnobs o; bool hasK = false;
    double nA, nz = 0, oA, oz = 0, cA, cz = 0, hb[5] = { 0, 0, 0, 0, 0 }, x1 = 0, x2 = 0, y1 = 0, y2 = 0, vb; bool pending = false;
};

// ---- snare.js (design 1) ----
class Snare1 : public SnareBase {
public:
    explicit Snare1(double sr_) : sr(sr_), hist((size_t) histLen(sr_), 0.0), noise(0x9E3779B97F4A7C15ull) { prepare(SnareKnobs {}); }
    void prepare(const SnareKnobs& k) override {
        const double fa = 165.2, fb = 331.1, lowDbPerTone = -13.5, highDbPerTone = 16.3, highTrim = 1.33, tabBc = -0.0021,
            noiseDecay = 0.88, noiseHpHz = 3000, noiseLp1Hz = 4500, noiseLpHz = 5000, noiseGain = 0.676;
        const double pN = (k.snappy - 0.5) * 2 * -0.1 + 2.5;
        const double ndecP = pN != 1 ? sgnpow(k.ndec, pN) : k.ndec;
        const double nT = (ndecP * 3.111 + 0.555) * noiseDecay;
        c.cN1 = std::exp(-1 / (0.0288 * nT * sr));
        c.c10ms = std::exp(-1 / (0.01 * sr));
        c.colorK = k.color * 0.4 + 0.8;
        c.cN2 = std::exp(-1 / ((k.snappy * 0.1 + 0.133) * sr * nT));
        const double kq = 1 / ((2 - c.colorK) * 0.7);
        const double wires = std::pow(2.0, (std::min(std::max(k.wires, 0.0), 1.0) - 0.5) * 2);
        c.g = std::tan(std::min(noiseHpHz * c.colorK * wires, sr * 0.45) * PI / sr);
        const double invSr = 1 / sr;
        c.alpha = invSr / (invSr + 1.034817575e-4);
        const double dec1 = sgnpow(k.decay, 1.1);
        const double dec4 = sgnpow(k.decay, 4.0);
        const double td = (0.07 + 1.666 * dec4) * sr;
        double r1 = 1, r2 = 1;
        if (td != 0) { r1 = std::exp(-4.5 / td); r2 = std::exp(-3 / td); }
        const double tone = std::min(std::max(k.tone, -0.5), 1.5) - 0.5;
        c.toneR = 0.552 * std::pow(10.0, lowDbPerTone * tone / 20);
        c.toneT = 0.448 * highTrim * std::pow(10.0, highDbPerTone * tone / 20);
        auto onePole = [this](double hz) { return 1 - std::exp(-2 * PI * hz / sr); };
        c.negGk = -(kq + c.g);
        c.denom = c.g * c.g + kq * c.g + 1;
        c.r1 = std::min(r1, 0.999999); c.r2 = std::min(r2, 0.999999);
        c.dampA = 3 - 2.112 * dec1; c.dampB = 3 - 2.667 * dec1;
        c.snapK = snappyGain(k.snappy) * 1.222;
        c.nlp = onePole(noiseLpHz); c.nlp1 = onePole(noiseLp1Hz);
        c.nGain = 20 * noiseGain; c.fa = fa; c.fb = fb; c.tabB = tabBc;
        c.e2Mix = k.snappy * 0.0001 + 0.0005;
    }
    void trigger(double velocity) override { gateLeft = std::max(1.0, jsRound(0.001 * sr)); velIn = velocity; }
    double tick(double bal, double pitchKnob) override {
        const double nz5 = noise.next() * 5;
        double ta = 0;
        if (gateLeft > 0) { gateLeft -= 1; ta = 1; }
        balS += (bal - balS) * 0.0303030303;
        const double balP = sgnpow(balS, 1.05);
        const double freqA = (1.25 - 0.5 * balP) * c.fa;
        const double freqB = (balS * 0.67 + 0.66) * c.fb;
        pitchS += (pitchKnob - pitchS) * 0.0303030303;
        const double pm = (pitchS * 1.333 + 0.333 + 0.033) * pitch;
        const double delayed = hist[(size_t) histPos];
        if (delayed + ta != 0) g = ta;
        if (ta > 0 && prevTa <= 0) vel = velIn;
        prevTa = ta;
        const double gv = g * vel * 1.2;
        const double gvt = 0.1 < gv ? gv : 0;
        const double coef = envN < gvt ? c.c10ms : c.cN1;
        e2 = gv > 0.1 && prevGv <= 0.1 ? gv : e2 * c.cN2;
        prevGv = gv;
        envN += (gvt - envN) * (1 - coef);
        const double x = e2 * c.e2Mix + envN;
        p2 += (x - p2) * (x > p2 ? 0.0833333333333 : 1);
        const double hp = c.denom != 0 ? ((std::max(nz5, 0.0) - 0.0563) * p2 * c.snapK + c.negGk * ic1 - ic2) / c.denom : 0;
        p3 += (gv - p3) * (gv > p3 ? 1 : 0.0151515151515);
        const double wa = (freqA * pm + p3 * 80) * 2 * PI / sr;
        const double wb = (freqB * pm + p3 * 80) * 2 * PI / sr;
        const double v1 = c.g * hp + ic1;
        const double v2 = c.g * v1 + ic2;
        ic1 = 2 * v1 - ic1; ic2 = 2 * v2 - ic2;
        const double d = gv - prevGv2;
        prevGv2 = gv;
        e0 += (d - e0) * (e0 < d ? 0.5 : 1);
        e1 += (d - e1) * (e1 < d ? 1 : 0.5);
        const double esel = d > 0 ? e0 : e1;
        const double xexc = gv * 0.1 + esel;
        const double sa = std::sin(wa), ca = std::cos(wa);
        const double ya = c.r1 * (bA * ca + aA * sa) - xexc;
        nLp += (hp - nLp) * c.nlp1;
        const double tabA = -0.000199999994947575;
        const double ya2 = ya + ya * tabA * c.dampA;
        const double oscA = (ya2 * 0.2 + xexc * -0.2) * c.toneR;
        nLp2 += (nLp - nLp2) * c.nlp;
        const double nOut = nLp2 * c.nGain * c.colorK;
        const double sb = std::sin(wb), cb = std::cos(wb);
        const double click = gv * 0.12;
        const double yb = c.r2 * (bB * cb - aB * sb) + click;
        const double aA2 = c.r1 * (aA * ca - bA * sa);
        const double aB2 = c.r2 * (aB * cb + bB * sb);
        const double yb2 = yb + c.tabB * yb * c.dampB;
        const double t = (yb2 * -0.3 + click * -0.2) * c.toneT + oscA;
        lpOut += (t - lpOut) * c.alpha;
        const double out = lpOut * 6 + click * -7 + nOut;
        bA = ya2; bB = yb2; aA = aA2; aB = aB2;
        hist[(size_t) histPos] = ta;
        histPos = (histPos + 1) % (int) hist.size();
        return out;
    }
private:
    static double snappyGain(double s) {
        static const double t[5] = { 0, 0.266, 2.92, 5.69, 8.13 };
        const double x = s * 4;
        const int i = (int) std::min(std::max(std::floor(x), 0.0), 3.0);
        return t[i] + (t[i + 1] - t[i]) * (x - i);
    }
    struct Co { double cN1, c10ms, cN2, colorK, g, negGk, denom, alpha, r1, r2, dampA, dampB, toneT, toneR, snapK, nlp, nlp1, nGain, fa, fb, tabB, e2Mix; } c {};
    double sr;
    double balS = 0.5, pitchS = 0.5, gateLeft = 0, velIn = 0, vel = 0, prevTa = 0, g = 0;
    std::vector<double> hist; int histPos = 0;
    double envN = 0, e2 = 0, prevGv = 0, p2 = 0, p3 = 0, ic1 = 0, ic2 = 0, nLp = 0, nLp2 = 0, prevGv2 = 0, e0 = 0, e1 = 0;
    double aA = 0, bA = 0, aB = 0, bB = 0, lpOut = 0;
    XorShift64 noise;
};

// ---- tom-808.js ----
struct TomFit { double f0, f5, f1, g0, g1, t10, sw, swT, nK, nDec, nLp, gain; };
const TomFit& tomFit(const std::string& key) {
    static const std::map<std::string, TomFit> T = {
        { "lt", { 79.72, 87.91, 94.47, 0.6449, 1.165, 0.2048, 0.3102, 0.001523, 69.9, 0.1339, 1.587, 9.77 } },
        { "mt", { 129.4, 135.8, 148.3, 0.5521, 0.9786, 0.1275, 0.1062, 1.002, 63.6, 0.1436, 1.041, 12.9 } },
        { "ht", { 161, 187.2, 199.3, 0.5063, 0.8871, 0.08124, 0.6703, 0.2891, 48.2, 0.143, 0.5886, 28.0 } },
        { "lc", { 175.2, 191.5, 213.9, 0.8144, 1.214, 0.1815, 0.01041, 1, 0, 0, 0, 9.07 } },
        { "mc", { 251.9, 275.8, 307.9, 0.8089, 1.156, 0.09413, 0, 0.01, 0, 0, 0, 9.93 } },
        { "hc", { 368.7, 402.6, 449.8, 0.8302, 1.213, 0.08624, 0, 0.01, 0, 0, 0, 10.5 } },
    };
    return T.at(key);
}
class Tom808 {
public:
    Tom808(int slot, double sr_, uint64_t seed, int os) : sr(sr_), noise(seed | 1ull) {
        static const char* const KEYS[3][2] = { { "lt", "lc" }, { "mt", "mc" }, { "ht", "hc" } };
        keys[0] = KEYS[slot][0]; keys[1] = KEYS[slot][1];
        k02 = follow(0.02, os);
        noiseGain = std::sqrt((double) os);
        F = &tomFit(keys[0]);
        const double w = 2 * PI * 271 / sr, c = std::cos(w), al = std::sin(w) / (2 * 0.74), a0 = 1 + al;
        pb[0] = (1 - c) / 2 / a0; pb[1] = (1 - c) / a0; pb[2] = (1 - c) / 2 / a0; pb[3] = -2 * c / a0; pb[4] = (1 - al) / a0;
    }
    void trigger(double velocity, bool tomMode) {
        tom = tomMode;
        F = &tomFit(keys[tom ? 0 : 1]);
        tKey = NaN;
        amp = 1 + (2 - 1) * clamp01(velocity - 1);
        pulseN = std::max(1.0, jsRound(0.001 * sr));
        pulseH = -1;
        sw = F->sw;
        swK = std::exp(-1 / (F->swT * sr));
        nE = F->nK ? amp : 0;
    }
    double tick(double tune, double dec, double atk, double flt) {
        tuneS += (tune - tuneS) * k02;
        decS += (dec - decS) * k02;
        fltS += (flt - fltS) * k02;
        if (tuneS != tKey || decS != dKey || fltS != fKey) { tKey = tuneS; dKey = decS; fKey = fltS; set(); }
        double x = 0;
        if (pulseN > 0) {
            if (pulseH < 0) pulseH = ringH * amp;
            pulseN -= 1; x = pulseH;
        }
        const double v3 = x - ic2;
        const double v1 = a1 * ic1 + a2 * v3;
        const double v2 = ic2 + a2 * ic1 + a3 * v3;
        ic1 = 2 * v1 - ic1; ic2 = 2 * v2 - ic2;
        double y = k * v1 * (1 - sw);
        sw *= swK;
        if (tom && nE > 1e-6) {
            const double n = noise.next() * noiseGain;
            const double p = pb[0] * n + p1;
            p1 = pb[1] * n - pb[3] * p + p2;
            p2 = pb[2] * n - pb[4] * p;
            const double a = clamp01(atk), amt = a < 0.5 ? 2 * a : std::pow(8.0, 2 * a - 1);
            const double s = p * nE * F->nK * amt;
            nl = nB * s + nB * ns - nA * nl; ns = s;
            nE *= nK;
            y += nl;
        }
        return y * F->gain;
    }
    double pitch = 1, tKey = NaN;
private:
    static constexpr double NaN = std::numeric_limits<double>::quiet_NaN();
    void set() {
        const double t = tuneS;
        const double f = std::min(map3s(t, F->f0, F->f5, F->f1) * pitch, sr * 0.45);
        const double lvl = t < 0.5 ? lerp(F->g0, 1, t * 2) : lerp(1, F->g1, t * 2 - 1);
        const double q = PI * f * F->t10 * span(decS, 3) / std::log(10.0);
        g = std::tan(PI * f / sr); k = 1 / q;
        a1 = 1 / (1 + g * (g + k)); a2 = g * a1; a3 = g * a2;
        ringH = lvl / (2 * k * std::max(std::abs(std::sin(PI * f * 0.001)), 0.05));
        if (F->nK) {
            nK = std::exp(-1 / (F->nDec * span(decS, 3) * sr));
            const double K = std::tan(PI * std::min(F->nLp * span(fltS, 4), sr * 0.45) / sr);
            nB = K / (1 + K); nA = (K - 1) / (K + 1);
        }
    }
    const char* keys[2];
    double sr, k02, noiseGain; XorShift64 noise; const TomFit* F; bool tom = true;
    double tuneS = 0.5, decS = 0.5, fltS = 0.5, dKey = NaN, fKey = NaN, ns = 0, ringH = 0;
    double g = 0, k = 1, a1 = 0, a2 = 0, a3 = 0, ic1 = 0, ic2 = 0, pulseN = 0, pulseH = 0, amp = 0, sw = 0, swK = 0;
    double p1 = 0, p2 = 0, pb[5] = {}, nl = 0, nE = 0, nK = 0, nB = 0, nA = 0;
};

// ---- rim-808.js ----
struct RimKnobs { double tune = 0.5, dec = 0.5, osc1 = 0.5, osc2 = 0.5, flt = 0, res = 0.5; };
class Rim808 {
    struct Ring {
        double y1 = 0, y2 = 0, c = 0, r2 = 0, out = 0;
        void start(double f, double q, double a, double sr) {
            const double w = 2 * PI * std::min(f, sr * 0.45) / sr, r = std::exp(-PI * f / (q * sr));
            c = 2 * r * std::cos(w); r2 = r * r;
            y2 = 0; y1 = a * r * std::sin(w); out = 0;
        }
        double tick() { const double y = out; const double n = c * y1 - r2 * y2; out = y1; y2 = y1; y1 = n; return y; }
    };
    static constexpr double fH = 1883.8, qH = 12.59, fL = 473.25, qL = 7.984, kH = 0.1879, kL = 0.07698, eKc = 0.4078, eTau = 0.0043177,
        vca = 13.242, mute = 0.013039, muteTau = 0.0023122, hpF = 586.4, hpQ = 2.872, rsGain = 6.84,
        fC = 2478.4, ring = 0.45523, kC = 0.3709, clMute = 0.022501, clMuteTau = 1.29e-5, floorC = 0.022808, floorTau = 0.235,
        thA = 0.23969, thW = 0.010401, clGain = 1.51, VB = 4.44, VB_ACC = 8.88;
public:
    explicit Rim808(double sr_) : sr(sr_) {}
    void trigger(double velocity, bool rim) { rimMode = rim; vb = VB + (VB_ACC - VB) * clamp01(velocity - 1); pending = true; }
    double tick(const RimKnobs& k) {
        if (pending) { pending = false; start(k); }
        if (!on) return 0;
        const double tt = t++;
        if (tt > muteN) m *= mK;
        double y;
        if (rimMode) {
            const double s = hi.tick() + lo.tick();
            const double pull = s > 0 ? s * g : 0;
            const double v = -(pull < e ? pull : e);
            e *= eK;
            const double h = hb[0] * v + hb[1] * x1 + hb[2] * x2 - hb[3] * h1 - hb[4] * h2;
            x2 = x1; x1 = v; h2 = h1; h1 = h;
            y = h * m * rsGain;
        } else {
            if (tt > muteN) fl *= flK;
            const double r = hi.tick() * (fl + (1 - floorC) * m);
            const double pulse = tt > muteN && tt < muteN + thN ? vb * thA : 0;
            th += thK * (pulse - th);
            y = (r + th) * clGain;
        }
        if (tt > sr * 3) on = false;
        return y;
    }
private:
    void start(const RimKnobs& k) {
        const double d = span(k.dec, 3), mm = span(k.tune, 2);
        t = 0; m = 1; on = true;
        if (rimMode) {
            hi.start(fH * mm, qH, vb * kH * 2 * std::max(k.osc2, 0.0), sr);
            lo.start(fL * mm, qL, vb * kL * 2 * std::max(k.osc1, 0.0), sr);
            e = vb * eKc; eK = std::exp(-1 / (eTau * d * sr));
            g = vca * span(k.res, 3);
            muteN = jsRound(mute * d * sr); mK = std::exp(-1 / (muteTau * d * sr));
            const double w = 2 * PI * std::min(hpF * (1 + 3 * clamp01(k.flt)), sr * 0.45) / sr;
            const double cw = std::cos(w), al = std::sin(w) / (2 * hpQ), a0 = 1 + al;
            hb[0] = (1 + cw) / 2 / a0; hb[1] = -(1 + cw) / a0; hb[2] = (1 + cw) / 2 / a0; hb[3] = -2 * cw / a0; hb[4] = (1 - al) / a0;
        } else {
            hi.start(fC * mm, PI * fC * ring / std::log(10.0), vb * kC, sr);
            muteN = jsRound(clMute * d * sr); mK = std::exp(-1 / (clMuteTau * d * sr));
            fl = floorC; flK = std::exp(-1 / (floorTau * d * sr));
            thN = jsRound(thW * sr); thK = 1 - std::exp(-1 / (thW * sr));
            th = 0;
        }
    }
    double sr; Ring hi, lo; bool rimMode = true, pending = false, on = false;
    double vb = VB, t = 0, e = 0, eK = 0, g = 0, muteN = 0, mK = 0, m = 0, fl = 0, flK = 0, thN = 0, thK = 0, th = 0;
    double hb[5] = {}, x1 = 0, x2 = 0, h1 = 0, h2 = 0;
};

// ---- clap-808.js ----
struct Biquad {
    double b0 = 0, b1 = 0, b2 = 0, a1 = 0, a2 = 0, x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    void set(bool bp, double fc, double q, double sr) {
        const double w = 2 * PI * std::min(fc, sr * 0.45) / sr, cw = std::cos(w), al = std::sin(w) / (2 * q), a0 = 1 + al;
        if (bp) { b0 = al / a0; b1 = 0; b2 = -al / a0; }
        else { b0 = (1 + cw) / 2 / a0; b1 = -(1 + cw) / a0; b2 = b0; }
        a1 = -2 * cw / a0; a2 = (1 - al) / a0;
    }
    double run(double x) { const double y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; return y; }
};
struct OnePoleBl {
    bool lp; double a1 = 0, b0 = 0, b1 = 0, x1 = 0, y1 = 0;
    OnePoleBl(bool lp_, double fc, double sr) : lp(lp_) { set(fc, sr); }
    void set(double fc, double sr) {
        const double K = std::tan(PI * std::min(fc, sr * 0.45) / sr);
        a1 = (K - 1) / (K + 1);
        if (lp) { b0 = K / (1 + K); b1 = b0; } else { b0 = 1 / (1 + K); b1 = -b0; }
    }
    double run(double x) { const double y = b0 * x + b1 * x1 - a1 * y1; x1 = x; y1 = y; return y; }
};
struct ClapKnobs { bool maracas = false; double offset = 0.5, clps = 0.5, dec = 0.5, tail = 0.5, rev = 0.5, flt = 0.5; };
constexpr double CLAP_BPF = 1079.8, CLAP_BPQ = 2.6;
class Clap808 {
    static constexpr double drive = 1.2831, tooth = 0.011667, win = 0.028223, tTau = 0.0040433, lTau = 0.032754, expK = 1.4608,
        vA = 0.029425, vAtt = 0.04171, vDec = 0.46987, vLpF = 2200, vLev = 0.141, thump = 0.010681,
        maAtt = 0.012621, maHold = 0.021841, maRel = 0.001999, maHp1F = 912.32, maHpF = 10111, maHpQ = 1.7524, maLpF = 2764.7, maGain = 7.82, gain = 8.15;
    static constexpr double NOISE_GAIN = 0.866;
    static double decayK(double t, double sr) { return std::exp(-1 / (std::max(t, 1e-5) * sr)); }
public:
    Clap808(double sr_, uint32_t seed) : sr(sr_), noise(seed), vLp(true, vLpF, sr_), thHp(false, 20, sr_), maHp1(false, maHp1F, sr_), maLp(true, maLpF, sr_) {
        bp.set(true, CLAP_BPF, CLAP_BPQ, sr); maHp.set(false, maHpF, maHpQ, sr);
        ek = std::exp(expK) - 1;
    }
    void trigger(const ClapKnobs& k) {
        maracas = k.maracas;
        t = 0;
        if (maracas) {
            const double d = span(k.dec, 3), a = span(k.offset, 2), m = span(k.flt, 2);
            aK = decayK(maAtt * d * a, sr); rK = decayK(maRel * d, sr);
            holdN = jsRound(maHold * d * sr);
            maHp1.set(maHp1F * m, sr); maHp.set(false, maHpF * m, maHpQ, sr);
            return;
        }
        const double s = span(k.offset, 2), tl = span(k.tail, 3);
        toothN = std::max(1.0, jsRound(tooth * s * sr));
        fast = decayK(tTau * s, sr);
        winN = jsRound(win * span(k.clps, 2.2) * sr);
        slow = decayK(lTau * span(k.dec, 3), sr);
        vDk = decayK(vDec * tl, sr);
        vAk = decayK(vAtt, sr);
        rev = 2 * std::min(std::max(k.rev, 0.0), 1.0);
        wet = rev * vA * std::pow(tl, vLev);
        vLp.set(vLpF * span(k.flt, 4), sr);
        saw = 1; vC = 1;
    }
    double tick() {
        const double tt = t;
        if (tt > sr * 4) return 0;
        t = tt + 1;
        const double n = noise.next() * NOISE_GAIN;
        if (maracas) {
            e = tt < holdN ? 1 + (e - 1) * aK : e * rK;
            if (tt > holdN && e < 1e-6) t = 1e9;
            return maLp.run(maHp.run(maHp1.run(n * e))) * maGain;
        }
        if (tt < winN) { saw *= fast; if (tt > 0 && std::fmod(tt, toothN) == 0) saw = 1; }
        else { if (tt == winN) saw = 1; saw *= slow; }
        const double g = (std::exp(expK * saw) - 1) / ek;
        vC *= vDk;
        vS = vC + (vS - vC) * vAk;
        const double nz = bp.run(n);
        const double clap = std::tanh(nz * drive) * g;
        const double verb = vLp.run(nz * vS * wet);
        const double th = thHp.run(saw * thump * rev);
        if (vC < 1e-5 && saw < 1e-5) t = 1e9;
        return (clap + verb + th) * gain;
    }
    Biquad bp;
private:
    double sr; XorShift32 noise;
    OnePoleBl vLp, thHp, maHp1; Biquad maHp; OnePoleBl maLp;
    double ek; bool maracas = false;
    double t = 1e9, saw = 0, vC = 0, vS = 0, e = 0, toothN = 1, winN = 0, fast = 0, slow = 0, vDk = 0, vAk = 0, wet = 1, rev = 1, holdN = 0, aK = 0, rK = 0;
};

// ---- cowbell-808.js ----
class Cowbell808 {
    static constexpr double gLo = 0.85348, gHi = 0.76358, bpF = 887.04, bpQ = 5.9232, fast = 0.0082663, slow = 0.12656, mixS = 0.14238,
        inHp = 3065.7, outHp = 328.8, gain = 147.9;
public:
    Cowbell808(double sr_, int os) : sr(sr_) {
        kS = follow(0.0151515151515, os);
        setB(bpQ);
        auto hp = [this](double f, double& b, double& a) { const double K2 = std::tan(PI * f / sr); b = 1 / (1 + K2); a = (K2 - 1) / (K2 + 1); };
        hp(inHp, ib, ia); hp(outHp, ob, oa);
    }
    void trigger(double velocity) { pending = true; amp = 1 + (2 - 1) * clamp01(velocity - 1); }
    double tick(double cb1, double cb2, double vol, double dec, double ring) {
        lvlS += (vol - lvlS) * kS;
        decS += (dec - decS) * kS;
        if (decS != dKey) {
            dKey = decS;
            const double d = std::pow(3.0, (clamp01(decS) - 0.5) * 2);
            kF = std::exp(-1 / (fast * d * sr)); kSl = std::exp(-1 / (slow * d * sr));
        }
        if (pending) { pending = false; eF = std::max(eF, amp * (1 - mixS)); eS = std::max(eS, amp * mixS); }
        if (ring != ringKey) { ringKey = ring; setB(bpQ * std::pow(3.0, (clamp01(ring) - 0.5) * 2)); }
        eF *= kF; eS *= kSl;
        const double e = eF + eS;
        const double g = ((1 - cb1) * 0.5 * gLo + (1 - cb2) * 0.5 * gHi) * e;
        const double hi = ib * (g - ix) - ia * iy; ix = g; iy = hi;
        const double y = b[0] * hi + b[1] * x1 + b[2] * x2 - b[3] * y1 - b[4] * y2;
        x2 = x1; x1 = hi; y2 = y1; y1 = y;
        const double o = ob * (y - ox) - oa * oy; ox = y; oy = o;
        return o * lvlS * gain;
    }
    double lvlS = 0;
private:
    void setB(double q) {
        const double w = 2 * PI * bpF / sr, al = std::sin(w) / (2 * q), a0 = 1 + al;
        b[0] = al / a0; b[1] = 0; b[2] = -al / a0; b[3] = -2 * std::cos(w) / a0; b[4] = (1 - al) / a0;
    }
    double sr, kS, decS = 0.5, dKey = std::numeric_limits<double>::quiet_NaN(), eF = 0, eS = 0, kF = 0, kSl = 0;
    bool pending = false; double amp = 1, ringKey = 0.5;
    double b[5] = {}, x1 = 0, x2 = 0, y1 = 0, y2 = 0, ib = 0, ia = 0, ob = 0, oa = 0, ix = 0, iy = 0, ox = 0, oy = 0;
};

// ---- cymbal-808.js ----
using Section = std::array<double, 5>;
Section onePoleS(bool lp, double fc, double sr) {
    const double K = std::tan(PI * std::min(fc, sr * 0.45) / sr), a1 = (K - 1) / (K + 1);
    return lp ? Section { K / (1 + K), K / (1 + K), 0, a1, 0 } : Section { 1 / (1 + K), -1 / (1 + K), 0, a1, 0 };
}
Section hp2(double fc, double q, double sr) {
    const double w = 2 * PI * std::min(fc, sr * 0.45) / sr, cw = std::cos(w), al = std::sin(w) / (2 * q), a0 = 1 + al;
    return { (1 + cw) / 2 / a0, -(1 + cw) / a0, (1 + cw) / 2 / a0, -2 * cw / a0, (1 - al) / a0 };
}
struct Chain {
    std::vector<Section> c; std::vector<double> z;
    explicit Chain(std::vector<Section> s) : c(std::move(s)), z(c.size() * 2, 0.0) {}
    double run(double x) {
        for (size_t i = 0, j = 0; i < c.size(); i++, j += 2) {
            const Section& s = c[i]; const double y = s[0] * x + z[j];
            z[j] = s[1] * x - s[3] * y + z[j + 1];
            z[j + 1] = s[2] * x - s[4] * y;
            x = y;
        }
        return x;
    }
};
class Cymbal808 {
    static constexpr double tauA = 0.033977, tauB = 0.13642, th = 0.00089655, thLong = 0.005665, tauLong = 0.38346, tauLowSmooth = 0.0726,
        kHi = 12.147, bHi = 0.11778, kLo = 2.9529, bLo = -0.012079, qA = 7.5231, qB = 0.98788, qLow = 0.6628, lpOut = 3024.8, accent = 1.6;
    const double a0 = std::exp(-1.397), b0 = std::exp(-0.35575), bLong = std::exp(-2.753),
        gA = std::exp(-1.2509), gB = std::exp(-1.9637), gLow = std::exp(-2.1248);
public:
    Cymbal808(double sr_, int os) : sr(sr_),
        fA({ onePoleS(false, 7090, sr_), hp2(8840, qA, sr_) }), fB({ hp2(8840, qB, sr_) }),
        fLow({ hp2(2500, qLow, sr_), onePoleS(false, 159, sr_), onePoleS(true, 482, sr_) }), fOut({ onePoleS(true, lpOut, sr_) }) {
        k02 = follow(0.02, os);
        dA = std::exp(-1 / (tauA * sr)); dB = std::exp(-1 / (tauB * sr));
        kSmooth = 1 - std::exp(-1 / (tauLowSmooth * sr));
    }
    void trigger(double value) {
        const double amp = 1 + (accent - 1) * std::min(std::max(value - 1, 0.0), 1.0);
        eA = std::max(eA, a0 * amp); eB = std::max(eB, b0 * amp); eLong = std::max(eLong, amp);
    }
    double tick(double hi, double lo, double vol, double tone, double dec) {
        if (!(vol == volKey)) { volKey = vol; lvlT = sgnpow(vol, 1.12); }
        lvlS += (lvlT - lvlS) * k02;
        toneS += (tone - toneS) * k02;
        decS += (dec - decS) * k02;
        if (toneS != toneKey) { toneKey = toneS; toneWeights(toneS); }
        if (decS != decKey) {
            decKey = decS;
            const double tau = std::max(tauLong * (0.47 + 2 * decS), 0.01);
            dLong = std::exp(-1 / (tau * sr));
        }
        eA *= dA; eB *= dB; eLong *= dLong;
        const double lng = std::max(0.0, eLong - thLong);
        eLow += (lng - eLow) * kSmooth;
        const double envA = std::max(0.0, eA - th);
        const double envB = std::max(0.0, eB - th) + bLong * lng;
        const double gHi = 0.5 * (1 - std::tanh(kHi * (hi - bHi)));
        const double gLo = 0.5 * (1 - std::tanh(kLo * (lo - bLo)));
        const double a = fA.run(envA * gHi) * gA;
        const double b = fB.run(envB * gHi) * gB;
        const double l = fLow.run(eLow * gLo) * gLow;
        return fOut.run(wA * a + wL * (b + l)) * lvlS;
    }
    double lvlS = 0;
private:
    void toneWeights(double tone) {
        const double t = std::min(std::max(tone, 0.0), 1.0);
        auto par = [](double a, double b) { return (a * b) / (a + b); };
        const double zA = par(std::max(20e3 * t, 1.0), 22e3);
        const double zL = par(20e3 * (1 - t) + 2.2e3, 15e3);
        wA = (zA / (22e3 + zA) / 22e3) * 1e4; wL = (zL / (5e3 + zL) / 15e3) * 0.5e4;
    }
    double sr, k02, dA, dB, kSmooth;
    Chain fA, fB, fLow, fOut;
    double eA = 0, eB = 0, eLong = 0, eLow = 0, toneS = 0.5, decS = 1;
    double volKey = std::numeric_limits<double>::quiet_NaN(), lvlT = 0, toneKey = std::numeric_limits<double>::quiet_NaN(), decKey = std::numeric_limits<double>::quiet_NaN();
    double wA = 0, wL = 0, dLong = 0;
};

// ---- hats-808.js ----
struct HatFit { double bpF, bpQ, vca, e, att, dec, cut0, cut5, cut1, dump, hpF, hpQ, lp, gain; };
const HatFit OH_FIT { 5096, 5.844, 13.75, 0.3081, 0.0121, 0.2311, 0.03961, 0.6256, 1.066, 0.009703, 7830, 7.28, 8084, 17.6 };
const HatFit CH_FIT { 7033, 1.699, 40.63, 0.3817, 0.002217, 0.01497, 0, 0, 0, 0, 11746, 2.351, 13904, 44.5 };
class Hat {
public:
    Hat(double sr_, const HatFit& F_) : sr(sr_), F(F_) {
        const double g = std::tan(PI * std::min(F.bpF, sr * 0.45) / sr), kk = 1 / F.bpQ;
        k = kk; a1 = 1 / (1 + g * (g + kk)); a2 = g * a1; a3 = g * a2;
        aK = std::exp(-1 / (F.att * sr));
        dK = std::exp(-1 / (F.dec * sr));
        dumpK = F.dump ? std::exp(-1 / (F.dump * sr)) : 0;
        lA = 1 - std::exp(-2 * PI * std::min(F.lp, sr * 0.45) / sr);
    }
    void setTone(double tone) {
        if (tone == toneKey) return;
        toneKey = tone;
        const double w = 2 * PI * std::min(F.hpF * span(tone, 2), sr * 0.45) / sr;
        const double cw = std::cos(w), al = std::sin(w) / (2 * F.hpQ), a0 = 1 + al;
        hb[0] = (1 + cw) / 2 / a0; hb[1] = -(1 + cw) / a0; hb[2] = (1 + cw) / 2 / a0; hb[3] = -2 * cw / a0; hb[4] = (1 - al) / a0;
    }
    // cutSec < 0: never
    void fire(double amp, double decSec, double cutSec) {
        eC = amp * F.e; t = 0;
        dK = std::exp(-1 / (decSec * sr));
        cutN = cutSec < 0 ? -1 : jsRound(cutSec * sr);
    }
    void choke() { dK = dumpK; cutN = -1; }
    double tick(double x) {
        const double v3 = x - ic2, v1 = a1 * ic1 + a2 * v3, v2 = ic2 + a2 * ic1 + a3 * v3;
        ic1 = 2 * v1 - ic1; ic2 = 2 * v2 - ic2;
        const double b = k * v1;
        if (t++ == cutN) dK = dumpK;
        eC *= dK;
        e = eC + (e - eC) * aK;
        if (e < 1e-6 && eC < 1e-6 && std::abs(lz) < 1e-7) return 0;
        const double pull = b > 0 ? b * F.vca : 0;
        const double v = -(pull < e ? pull : e);
        const double y = hb[0] * v + hb[1] * x1 + hb[2] * x2 - hb[3] * y1 - hb[4] * y2;
        x2 = x1; x1 = v; y2 = y1; y1 = y;
        lz += lA * (y - lz);
        return lz * F.gain;
    }
private:
    double sr; HatFit F;
    double k, a1, a2, a3, ic1 = 0, ic2 = 0, aK, dK, dumpK, lA, lz = 0;
    double hb[5] = {}, x1 = 0, x2 = 0, y1 = 0, y2 = 0, toneKey = std::numeric_limits<double>::quiet_NaN();
    double eC = 0, e = 0, t = 1e9, cutN = -1;
};
class Hats808 {
public:
    explicit Hats808(double sr) : open(sr, OH_FIT), closed(sr, CH_FIT) { open.setTone(0.5); closed.setTone(0.5); }
    void triggerClosed(double v) { pendC = 1 + (2 - 1) * clamp01(v - 1); }
    void triggerOpen(double v) { pendO = 1 + (2 - 1) * clamp01(v - 1); }
    struct Out { double open = 0, closed = 0; };
    Out tick(double raw, double chDec, double ohDec, double chTone, double ohTone) {
        if (pendC != 0) { closed.fire(pendC, CH_FIT.dec * span(chDec, 3), -1); open.choke(); pendC = 0; }
        if (pendO != 0) { open.fire(pendO, OH_FIT.dec, map3s(clamp01(ohDec), OH_FIT.cut0, OH_FIT.cut5, OH_FIT.cut1)); pendO = 0; }
        open.setTone(ohTone); closed.setTone(chTone);
        const double x = raw * 1;
        Out o; o.open = open.tick(x); o.closed = closed.tick(x);
        return o;
    }
    Hat open, closed;
private:
    double pendO = 0, pendC = 0;
};

} // namespace

// ---- metal.js ----
static const double SM_MS[6] = { 4.869810045, 3.285189867, 2.705450058, 1.913139969, 1.850000024, 1.25 };
static const double CB_HZ[2] = { 540.54, 800.0 };
static double smGm() { double a = 0; for (double v : SM_MS) a = a + std::log(v); return std::exp(a / 6); }
static double shapeK(double v, double pw) {
    const double x = 2 * v - 1;
    double m = std::pow(std::abs(x), pw);
    if (!std::isfinite(m)) m = 0;
    return 0.5 + (x >= 0 ? 0.5 : -0.5) * m;
}
double ScMetal::Pulse::step(double period, double duty) {
    if (0 >= duty) { flag = 0; return 0; }
    if (duty >= 1) { flag = 1; return 1; }
    phase += 1 / std::max(period, 1.0);
    if (flag != 0) {
        if (phase > duty) { flag = 0; phase -= std::floor(phase + 1 - duty); }
    } else if (phase > 0) flag = 1;
    return flag;
}
double ScMetal::highpass(Bq& st, double x, double k, double q) {
    const double k2 = k * k;
    const double d = 1 + k / q + k2;
    const double inv = 1 / d;
    const double a1n = (k2 - 1) * -2 / d;
    const double a2 = (1 - k / q + k2) / d;
    const double y = inv * x - 2 * inv * st.x1 + inv * st.x2 + a1n * st.y1 - a2 * st.y2;
    st.x2 = st.x1; st.x1 = x; st.y2 = st.y1; st.y1 = y;
    return y;
}
ScMetal::ScMetal(double sr_, int os) : sr(sr_) {
    kS = follow(0.0303030303, os);
    g = std::tan(2 * PI * std::min(sr * 0.25, 3333.0) / sr);
    k1 = std::tan(44717.42765 / (2 * sr));
    k2 = std::tan(21633.00596 / (2 * sr));
    for (double& k : key) k = std::numeric_limits<double>::quiet_NaN();
    for (int i = 0; i < 6; i++) periods[i] = SM_MS[i];
}
const ScMetal::Out& ScMetal::tick(const Knobs& k) {
    const double ms = sr * 0.001;
    const double sp = k.spread;
    if (sp != spread) {
        spread = sp;
        const double v = std::min(std::max(sp, 0.0), 1.0), e = v < 0.5 ? 0.25 + 1.5 * v : 1 + 3 * (v - 0.5);
        static const double GM = smGm();
        for (int i = 0; i < 6; i++) periods[i] = e == 1 ? SM_MS[i] : GM * std::pow(SM_MS[i] / GM, e);
    }
    dutyS += (k.duty - dutyS) * kS;
    voltS += (k.volt - voltS) * kS;
    pwS += (k.cbPw - pwS) * kS;
    tuneS += (k.cbTune - tuneS) * kS;
    const double HH_POW = 2.33;
    if (key[0] != dutyS) { key[0] = dutyS; shaped[0] = sgnpow(shapeK(dutyS, HH_POW), 0.6) * 0.4 + 0.2; }
    if (key[1] != pwS) { key[1] = pwS; shaped[1] = sgnpow(shapeK(pwS, HH_POW), 0.6) * 0.4 + 0.2; }
    if (key[2] != voltS) { key[2] = voltS; shaped[2] = 1.5 - shapeK(voltS, HH_POW); }
    if (key[3] != tuneS) { key[3] = tuneS; shaped[3] = 1.5 - shapeK(tuneS, HH_POW); }
    const double duty = shaped[0], cbDuty = shaped[1], voltF = shaped[2], tuneF = shaped[3];
    double sum = 0;
    for (int i = 0; i < 6; i++) {
        const double f = osc[i].step(ms * periods[i] * voltF / pitch, duty);
        low[i] = 1 - f;
        sum += low[i];
    }
    const double m = 0.5 * sum;
    const double v = (g * m + lpS) / (1 + g);
    lpS = v + g * (m - v);
    const double hi = highpass(hp1, v, k1, 3.33);
    const double lo = highpass(hp2, v, k2, 3.22);
    const double f1 = cb[0].step(ms * (CB_HZ[0] / 540.54 * 1.850000024) * (1.5 - k.cbO1) * tuneF, cbDuty);
    const double f2 = cb[1].step(ms * (CB_HZ[1] / 800.0 * 1.25) * (1.5 - k.cbO2) * tuneF, cbDuty);
    const double c1 = k.cbFromHats ? low[4] : f1;
    const double c2 = k.cbFromHats ? low[5] : f2;
    out.raw = m; out.hi = hi; out.lo = lo; out.cb1 = (c1 - 0.5) * 2; out.cb2 = (c2 - 0.5) * 2;
    return out;
}

ScMetalBus::ScMetalBus(double sr, double pitch, double spread) : metal(sr * 2, 2) { retune(pitch, spread); }
ScMetalBus& ScMetalBus::get(int n2) {
    if (fresh && (int) raw.size() >= n2) return *this;
    if ((int) raw.size() < n2) for (auto* v : { &raw, &hi, &lo, &cb1, &cb2 }) v->assign((size_t) n2, 0.0);
    for (int i = 0; i < n2; i++) {
        const auto& o = metal.tick(knobs);
        raw[(size_t) i] = o.raw; hi[(size_t) i] = o.hi; lo[(size_t) i] = o.lo; cb1[(size_t) i] = o.cb1; cb2[(size_t) i] = o.cb2;
    }
    fresh = true;
    return *this;
}

// ---- the half-band decimator (dsp.js) ----
ScVoice::Decimator::Decimator() {
    const int taps = 47; const double beta = 7.5, m = (taps - 1) / 2.0;
    double sum = 0; std::vector<double> rawH;
    for (int i = 0; i < taps; i++) {
        const double nn = i - m;
        const double sinc = nn == 0 ? 0.5 : std::fmod(nn, 2) == 0 ? 0 : std::sin(PI * nn / 2) / (PI * nn);
        const double w = besselI0(beta * std::sqrt(1 - std::pow(nn / m, 2))) / besselI0(beta);
        rawH.push_back(sinc * w);
        sum += sinc * w;
    }
    for (int i = 0; i < taps; i++) { const double h = rawH[(size_t) i] / sum; if (h != 0) { nz.push_back(i); hz.push_back(h); } }
    n = taps; buf.assign((size_t) taps * 2, 0.0);
}
void ScVoice::Decimator::in(double x) { pos = (pos + 1) % n; buf[(size_t) pos] = x; buf[(size_t) (pos + n)] = x; }
double ScVoice::Decimator::push(double a, double b) {
    in(a); in(b);
    const int start = pos + 1;
    double y = 0;
    for (size_t j = 0; j < nz.size(); j++) y += hz[j] * buf[(size_t) (start + nz[j])];
    return y;
}

// ---- the wrappers (sc-voices.js) ----
static const double QUIET = 1e-7, SLEEP = 0.25;

ScVoice::ScVoice(double sr_, const std::string& id_, std::vector<ParamSpec> spec, int os_) : Voice(sr_, std::move(spec)), id(id_), os(os_) {
    if (os == 2) dec = std::make_unique<Decimator>();
    auto it = SC_GAIN.find(id);
    if (it != SC_GAIN.end()) { gN = it->second[0]; gA = it->second[1]; }
}
void ScVoice::trigger(double accent) {
    const double a = clamp(accent, 0, 1);
    g = lerp(gN, gA, a);
    isAwake = true; idle = 0;
    fire(1 + a);
}
double ScVoice::levelGain() const {
    double kg = 1;
    auto t = SC_TRIM.find(id);
    if (t != SC_TRIM.end()) {
        double db = 0;
        for (const Trim& T : t->second) { const double v = clamp(p(T.knob, 0.5), 0, 1); db += v < 0.5 ? T.lo * (1 - 2 * v) : T.hi * (2 * v - 1); }
        kg = std::pow(10.0, db / 20);
    }
    auto l = LEVEL.find(id);
    return (l != LEVEL.end() ? levelLaw(l->second, p("level")) : clamp(p("level"), 0, 1)) * kg;
}
void ScVoice::render(float* out, int n) {
    if (!isAwake) return;
    prepare(n);
    const double lvl = levelGain() * g, quiet = sr * SLEEP;
    for (int i = 0; i < n; i++) {
        double y;
        if (os == 2) { const double a = tick(2 * i); const double b = tick(2 * i + 1); y = dec->push(a, b); }
        else y = tick(i);
        out[i] += y * lvl;
        if (std::abs(y) < QUIET) { if (++idle > quiet) { isAwake = false; break; } } else idle = 0;
    }
}

namespace {

class BDsc : public ScVoice {
public:
    BDsc(double sr, const std::vector<ParamSpec>& s) : ScVoice(sr, "bd", s, 1), v(sr) { v.lvl = 1; }
    void fire(double vel) override { v.pitch = pitchMul(p("pitch")); v.trigger(vel); }
    double tick(int) override { return v.tick(0.5, p("tone"), p("decay"), 0.5, 1, p("click"), p("attack")); }
    Bass808 v;
};

class SDsc : public ScVoice {
public:
    SDsc(double sr, const std::vector<ParamSpec>& s) : ScVoice(sr, "sd", s, 1), v1(sr), v2(sr) { v = &v2; }
    void setDesign(int n) override { design = n == 1 ? 1 : 2; }
    void fire(double vel) override { v = design == 1 ? (SnareBase*) &v1 : (SnareBase*) &v2; prepare(0); v->pitch = pitchMul(p("pitch")); v->trigger(vel); }
    void prepare(int) override {
        SnareKnobs k; k.tone = p("tone"); k.snappy = p("snappy"); k.decay = p("decay"); k.ndec = p("snapdec"); k.wires = p("wires"); k.color = 0.25;
        v->prepare(k);
    }
    double tick(int) override { return v->tick(0.5, 0.5) * 1; }
    Snare1 v1; Snare808 v2; SnareBase* v; int design = 2;
};

class TomSc : public ScVoice {
public:
    TomSc(double sr, const std::vector<ParamSpec>& s, const std::string& id_)
        : ScVoice(sr, id_, s, 2), isTom(id_[1] == 't'),
          v(slotOf(id_), sr * 2, (uint64_t) (0x1111 * (slotOf(id_) + 1) + (isTom ? 0 : 7)), 2) {}
    static int slotOf(const std::string& i) { return i == "lt" || i == "lc" ? 0 : i == "mt" || i == "mc" ? 1 : 2; }
    void fire(double vel) override { prepare(0); v.trigger(vel, isTom); }
    void prepare(int) override {
        const double m = pitchMul(p("pitch"));
        if (m != v.pitch) { v.pitch = m; v.tKey = std::numeric_limits<double>::quiet_NaN(); }
        kDec = spanKnob(tomDecay(id, p("decay"))[0], 3);
        const double nz = clamp(p("noise", 0.5), 0, 1);
        kAtk = nz < 0.5 ? nz : 0.5 + (nz - 0.5) * std::log(3.0) / std::log(8.0);
        kTune = p("tuning");
    }
    double tick(int) override { return v.tick(kTune, kDec, kAtk, 0.5); }
    bool isTom; Tom808 v; double kTune = 0.5, kDec = 0.5, kAtk = 0.5;
};

class RSsc : public ScVoice {
public:
    RSsc(double sr, const std::vector<ParamSpec>& s, const std::string& id_ = "rs") : ScVoice(sr, id_, s, 2), v(sr * 2), rim(id_ == "rs") {}
    void fire(double vel) override { prepare(0); v.trigger(vel, rim); }
    void prepare(int) override { k.tune = spanKnob(pitchMul(p("pitch")), 2); k.dec = p("decay"); k.res = p("click", 0.5); }
    double tick(int) override { return v.tick(k); }
    Rim808 v; bool rim; RimKnobs k;
};

class CPsc : public ScVoice {
public:
    CPsc(double sr, const std::vector<ParamSpec>& s) : ScVoice(sr, "cp", s, 1), v(sr, 0x12345678u) {}
    void fire(double) override {
        v.bp.set(true, CLAP_BPF * pitchMul(p("pitch")), CLAP_BPQ, sr);
        ClapKnobs k; k.maracas = false; k.offset = p("spacing"); k.clps = 0.5; k.dec = 0.5; k.tail = p("decay");
        k.rev = 0.5 * (1 - clamp(p("snap", 0), 0, 1)); k.flt = 0.5;
        v.trigger(k);
    }
    double tick(int) override { return v.tick(); }
    Clap808 v;
};

class MAsc : public ScVoice {
public:
    MAsc(double sr, const std::vector<ParamSpec>& s) : ScVoice(sr, "ma", s, 1), v(sr, 0x2468ace1u) {}
    void fire(double) override { ClapKnobs k; k.maracas = true; k.dec = p("decay"); k.offset = 0.5; k.flt = spanKnob(pitchMul(p("pitch")), 2); v.trigger(k); }
    double tick(int) override { return v.tick(); }
    Clap808 v;
};

class CBsc : public ScVoice {
public:
    CBsc(double sr, const std::vector<ParamSpec>& s) : ScVoice(sr, "cb", s, 2), v(sr * 2, 2), bus(sr) { v.lvlS = 1; }
    void fire(double vel) override { v.trigger(vel); }
    void prepare(int n) override {
        static const double GM = std::sqrt(CB_HZ[0] * CB_HZ[1]);
        const double m = pitchMul(p("pitch")), s = spreadExp(p("detune"));
        bus.knobs.cbO1 = 1.5 - 1 / (m * std::pow(CB_HZ[0] / GM, s - 1));
        bus.knobs.cbO2 = 1.5 - 1 / (m * std::pow(CB_HZ[1] / GM, s - 1));
        bus.begin(); b = &bus.get(2 * n);
    }
    double tick(int j) override { return v.tick(b->cb1[(size_t) j], b->cb2[(size_t) j], 1, p("decay"), p("ring")); }
    Cowbell808 v; ScMetalBus bus; ScMetalBus* b = nullptr;
};

class MetalSc : public ScVoice {
public:
    MetalSc(double sr, const std::string& id_, const std::vector<ParamSpec>& s, ScMetalBus* shared_) : ScVoice(sr, id_, s, 2), shared(shared_) {}
    ScMetalBus* bank(int n) {
        const double m = pitchMul(p("pitch")), s = p("spread", 0.5);
        if (std::abs(m - 1) < 1e-9 && std::abs(s - 0.5) < 1e-9) { own.reset(); return &shared->get(2 * n); }
        if (!own) own = std::make_unique<ScMetalBus>(sr);
        own->retune(m, s); own->begin();
        return &own->get(2 * n);
    }
    void prepare(int n) override { b = bank(n); }
    ScMetalBus* shared; std::unique_ptr<ScMetalBus> own; ScMetalBus* b = nullptr;
};

class CYsc : public MetalSc {
public:
    CYsc(double sr, const std::vector<ParamSpec>& s, ScMetalBus* sh) : MetalSc(sr, "cy", s, sh), v(sr * 2, 2) { v.lvlS = 1; }
    void fire(double vel) override { v.trigger(vel); }
    double tick(int j) override { return v.tick(b->hi[(size_t) j], b->lo[(size_t) j], 1, p("tone"), p("decay")); }
    Cymbal808 v;
};
class OHsc : public MetalSc {
public:
    OHsc(double sr, const std::vector<ParamSpec>& s, ScMetalBus* sh) : MetalSc(sr, "oh", s, sh), v(sr * 2) {}
    void fire(double vel) override { v.triggerOpen(vel); }
    void choke() override { v.open.choke(); }
    double tick(int j) override { return v.tick(b->raw[(size_t) j], 0.5, p("decay"), 0.5, p("tone")).open; }
    Hats808 v;
};
class CHsc : public MetalSc {
public:
    CHsc(double sr, const std::vector<ParamSpec>& s, ScMetalBus* sh) : MetalSc(sr, "ch", s, sh), v(sr * 2) {}
    void fire(double vel) override { v.triggerClosed(vel); }
    double tick(int j) override { return v.tick(b->raw[(size_t) j], p("decay"), 0.5, p("tone"), 0.5).closed; }
    Hats808 v;
};

} // namespace

std::unique_ptr<ScVoice> makeSc(const std::string& id, double sr, const std::vector<ParamSpec>& spec, ScMetalBus* bus) {
    if (id == "bd") return std::make_unique<BDsc>(sr, spec);
    if (id == "sd") return std::make_unique<SDsc>(sr, spec);
    if (id == "lt" || id == "mt" || id == "ht" || id == "lc" || id == "mc" || id == "hc") return std::make_unique<TomSc>(sr, spec, id);
    if (id == "rs") return std::make_unique<RSsc>(sr, spec);
    if (id == "cl") return std::make_unique<RSsc>(sr, spec, "cl");
    if (id == "cp") return std::make_unique<CPsc>(sr, spec);
    if (id == "ma") return std::make_unique<MAsc>(sr, spec);
    if (id == "cb") return std::make_unique<CBsc>(sr, spec);
    if (id == "cy") return std::make_unique<CYsc>(sr, spec, bus);
    if (id == "oh") return std::make_unique<OHsc>(sr, spec, bus);
    if (id == "ch") return std::make_unique<CHsc>(sr, spec, bus);
    return nullptr;
}

} // namespace t8
