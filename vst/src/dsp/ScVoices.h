// C++ port of voices/sc/ (sc-voices.js and the voices it wraps): the synthetic ("SC", simplified circuit) model of
// each of the 16 voices, on the same knobs as the circuit and cached models.
#pragma once
#include "Core.h"
#include <array>
#include <cstdint>
#include <memory>

namespace t8 {

// Pulse oscillators of voices/sc/metal.js: six metal oscillators, the cowbell pair, their filters
class ScMetal {
public:
    ScMetal(double sr, int os);
    struct Knobs { double duty = 0.5, volt = 0.5, cbPw = 0.5, cbTune = 0.5, cbO1 = 0.5, cbO2 = 0.5; bool cbFromHats = false; double spread = 0.5; };
    struct Out { double raw = 0, hi = 0, lo = 0, cb1 = 0, cb2 = 0; };
    const Out& tick(const Knobs& k);
    double pitch = 1;
private:
    struct Pulse { double flag = 0, phase = 0; double step(double period, double duty); };
    struct Bq { double x1 = 0, x2 = 0, y1 = 0, y2 = 0; };
    static double highpass(Bq& st, double x, double k, double q);
    double sr, kS, g, k1, k2;
    double key[4], shaped[4] = { 0, 0, 0, 0 };
    double dutyS = 0.5, voltS = 0.5, pwS = 0.5, tuneS = 0.5;
    Pulse osc[6], cb[2];
    double lpS = 0; Bq hp1, hp2;
    double low[6] = {}, periods[6], spread = 0.5;
    Out out;
};

// six metal oscillators at twice the output rate, rendered once a block for every voice that reads them
class ScMetalBus {
public:
    explicit ScMetalBus(double sr, double pitch = 1, double spread = 0.5);
    void retune(double pitch, double spread) { metal.pitch = pitch; knobs.spread = spread; }
    void begin() { fresh = false; }
    ScMetalBus& get(int n2);
    ScMetal metal;
    ScMetal::Knobs knobs;
    std::vector<double> raw, hi, lo, cb1, cb2;
    bool fresh = false;
};

class ScVoice : public Voice {
public:
    ScVoice(double sr, const std::string& id, std::vector<ParamSpec> spec, int os);
    void trigger(double accent) override;
    void render(float* out, int n) override;
    bool awake() const override { return isAwake; }
    virtual void setDesign(int) {}
    std::string id;
protected:
    virtual void fire(double vel) = 0;
    virtual void prepare(int) {}
    virtual double tick(int j) = 0;
    double levelGain() const;
    int os;
    struct Decimator {
        Decimator();
        double push(double a, double b);
        std::vector<double> hz; std::vector<int> nz; std::vector<double> buf; int n = 47, pos = 0;
        void in(double x);
    };
    std::unique_ptr<Decimator> dec;
    bool isAwake = false; double idle = 0, g = 1, gN = 1, gA = 1;
};

std::unique_ptr<ScVoice> makeSc(const std::string& id, double sr, const std::vector<ParamSpec>& spec, ScMetalBus* bus);

} // namespace t8
