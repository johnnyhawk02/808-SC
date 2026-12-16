#include "CacheBuild.h"
#include "VoicesCircuit.h"
#include <algorithm>
#include <cmath>
#include <cstring>
#include <memory>

namespace t8 {

static constexpr double SR = 48000, VOLT_SCALE = 1.0 / 24;

static double maxLen(const std::string& id) {
    if (id == "cy") return 3;
    if (id == "oh") return 2.5;
    if (id == "bd") return 2;
    if (id == "lt" || id == "mt" || id == "ht") return 1.5;
    return 1.2;
}
static bool usesNoise(const std::string& id) { for (const char* x : { "sd", "lt", "mt", "ht", "cp", "ma" }) if (id == x) return true; return false; }
static bool usesMetal(const std::string& id) { for (const char* x : { "cb", "cy", "oh", "ch" }) if (id == x) return true; return false; }
static double fixed(double x, double k) { return std::floor(x * k + 0.5) / k; } // (+x.toFixed(n), near enough)

static std::vector<float> trim(const std::vector<float>& x) {
    float peak = 0; for (float y : x) peak = std::max(peak, std::abs(y));
    size_t end = x.size(); while (end > 1 && std::abs(x[end - 1]) < peak * 1e-3) end--;
    const size_t fade = std::min(end, (size_t) std::lround(0.005 * SR));
    std::vector<float> y(x.begin(), x.begin() + (long) std::min(x.size(), end + fade));
    for (size_t i = 0; i < fade && end + i < y.size(); i++) y[end + i] *= (float) (1 - (double) i / (double) fade);
    if (!y.empty()) y.back() = 0;
    return y;
}

bool buildCache(const std::string& id, const Json& values, int VN, const std::function<bool(int, int)>& progress, BuiltCache& out) {
    VN = std::max(1, VN);
    NoiseBus noise(SR); MetalCircuit metal(SR);
    std::unique_ptr<Voice> v = makeCircuit(id, SR, Shared { &noise, &metal });
    if (!v) return false;
    const bool isBD = id == "bd", noiseOn = usesNoise(id), metalOn = usesMetal(id);
    metal.active = [metalOn] { return metalOn; };
    auto live = [](const std::string& k) { return k == "level" || k == "snap" || k == "accent"; };
    // the knobs baked in: the voice's own (but the live ones) and its schematic parts, as the page gave them
    Json knobs = Json::object();
    for (auto& q : v->params) {
        if (live(q.id)) continue;
        const Json& x = values[q.id.c_str()];
        knobs.set(q.id, x.isNumber() ? x.num() : q.def);
        if (x.isNumber()) v->set(q.id, x.num());
    }
    for (auto& kv : values.entries()) {
        if (live(kv.first) || !kv.second.isNumber() || v->has(kv.first.c_str())) continue;
        knobs.set(kv.first, kv.second.num()); v->set(kv.first, kv.second.num());
    }
    v->set("level", 1);

    uint32_t s = 0x808u + (uint32_t) id[0] * 977u + (uint32_t) id[1];
    auto rnd = [&s] { s ^= s << 13; s ^= s >> 17; s ^= s << 5; return s / 4294967296.0; };
    std::vector<float> buf;
    struct Stopped {};
    int polls = 0;
    auto render = [&](int n) { // (one voice, as the kit renders it solo: into buf, volts)
        if (progress && ++polls % 64 == 0 && !progress(-1, 0)) throw Stopped {};
        buf.assign((size_t) n, 0.f);
        if (noiseOn) noise.render(n);
        metal.render(n);
        v->render(buf.data(), n);
        for (auto& y : buf) { const double x = (double) y * VOLT_SCALE; y = (float) ((x > 1 || x < -1 ? std::tanh(x) : x) / VOLT_SCALE); }
    };
    auto awake = [&] { return isBD ? static_cast<BDCircuit*>(v.get())->idle < 3 * SR : v->awake(); };
    auto rest = [&] {
        for (int t = 0; t < 4 * SR && awake(); t += 128) render(128);
        for (int t = 0; t < 0.1 * SR; t += 128) render(128);
    };
    struct St { uint32_t noise; double vc[6]; double jitter; };
    auto variant = [&] {
        St st; st.noise = (uint32_t) (rnd() * 4294967295.0); if (!st.noise) st.noise = 1;
        noise.s = st.noise;
        for (int i = 0; i < 6; i++) metal.osc[(size_t) i].vc = st.vc[i] = 2.2 + 0.6 * rnd();
        v->trigScale = st.jitter = 1 + 0.03 * (rnd() - 0.5);
        return st;
    };
    auto again = [&](const St& st) { noise.s = st.noise; for (int i = 0; i < 6; i++) metal.osc[(size_t) i].vc = st.vc[i]; v->trigScale = st.jitter; };
    const bool hasSnap = v->has("snap");
    auto hit = [&](double accent) {
        const int n = (int) std::lround(maxLen(id) * SR);
        v->trigger(accent);
        render(n);
        return buf;
    };
    const int total = 2 * VN * (hasSnap ? 2 : 1) + 9;
    int done = 0;
    auto tick = [&] { return !progress || progress(++done, total); };

    try {
    rest();
    std::vector<std::vector<float>> hits[4]; // normal, accent, dryNormal, dryAccent
    for (int key = 0; key < 2; key++) for (int k = 0; k < VN; k++) {
        const St st = variant(); const double acc = key;
        std::vector<float> full = trim(hit(acc)); rest();
        if (!tick()) return false;
        hits[key].push_back(full);
        if (hasSnap) {
            v->set("snap", 1); rest(); again(st);
            std::vector<float> dry = hit(acc); dry.resize(std::min(dry.size(), full.size()));
            rest(); v->set("snap", 0); rest();
            if (!tick()) return false;
            hits[2 + key].push_back(std::move(dry));
        }
    }
    // LEVEL knob: gain of the same hit at level 0, 1/8 .. 1 (RMS ratio)
    auto rms = [](const std::vector<float>& x) { double a = 0; for (float y : x) a += (double) y * y; return x.empty() ? 0 : std::sqrt(a / (double) x.size()); };
    double level[9] = {}, ref = 0;
    for (int l = 8; l >= 0; l--) {
        v->set("level", l / 8.0); rest();
        s = 0x1234567; variant(); v->trigScale = 1;
        const double r = rms(hit(0)); if (l == 8) ref = r;
        level[l] = ref > 0 ? fixed(r / ref, 1e5) : 0;
        rest();
        if (!tick()) return false;
    }
    v->trigScale = 1;
    // pack: 16-bit, one scale per voice
    float peak = 0;
    for (int g = 0; g < 2; g++) for (auto& x : hits[g]) for (float y : x) peak = std::max(peak, std::abs(y));
    const double scale = peak * 1.001;
    size_t len = 0; for (auto& g : hits) for (auto& x : g) len += x.size();
    BuiltCache r; r.pcm.assign(len, 0);
    Json ranges[4] = { Json::array(), Json::array(), Json::array(), Json::array() };
    size_t o = 0;
    for (int g = 0; g < 4; g++) for (auto& x : hits[g]) {
        Json rg = Json::array(); rg.push((double) o); rg.push((double) x.size()); ranges[g].push(std::move(rg));
        for (size_t i = 0; i < x.size(); i++) r.pcm[o + i] = scale > 0 ? (int16_t) std::floor(x[i] / scale * 32767 + 0.5) : 0;
        o += x.size();
    }
    Json info = Json::object();
    info.set("sr", SR); info.set("scale", fixed(scale, 1e6));
    info.set("normal", ranges[0]); info.set("accent", ranges[1]);
    Json lv = Json::array(); for (double x : level) lv.push(x);
    info.set("level", std::move(lv));
    if (hasSnap) { info.set("dryNormal", ranges[2]); info.set("dryAccent", ranges[3]); }
    if (knobs.size()) info.set("knobs", std::move(knobs));
    r.info = std::move(info);
    out = std::move(r);
    return true;
    } catch (Stopped&) { return false; }
}

} // namespace t8
