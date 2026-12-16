// C++ port of dsp/cache-build.js: one voice's cached circuit hits at the given knobs, made off the audio thread (the
// plugin's cache renders; the page's Web Workers did this in JavaScript, about 3.5 times slower).
#pragma once
#include "Json.h"
#include <cstdint>
#include <functional>
#include <string>
#include <vector>

namespace t8 {

struct BuiltCache {
    Json info;                 // as the JS's: { sr, scale, normal, accent, level, dryNormal?, dryAccent?, knobs? }
    std::vector<int16_t> pcm;
};
// values: the page's knobs for the voice ({ id: value }); variants: hits per accent level.
// progress(done, total), and now and then (-1, 0) just to ask: false stops the build (the result is then false and out is left as it was).
bool buildCache(const std::string& id, const Json& values, int variants, const std::function<bool(int, int)>& progress, BuiltCache& out);

} // namespace t8
