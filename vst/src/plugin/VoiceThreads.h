// The 808's voices rendered side by side: a few realtime helper threads, joined to the host's audio workgroup (on
// macOS, so the system schedules them with the audio thread and Live's own), take the kit's voice groups with the
// audio thread. Nothing here locks or allocates on the audio thread: tasks are handed out by one atomic counter, a
// helper that is still asleep when the work is done simply finds nothing left.
#pragma once
#include <juce_audio_basics/juce_audio_basics.h>
#include "dsp/Kit.h"
#include <atomic>
#include <memory>
#include <vector>

namespace t8 {

class VoiceThreads : public TaskRunner {
public:
    VoiceThreads() {
        // (helpers: the cores less two, at most three; with the audio thread that's up to four voice groups at a time)
        const int n = juce::jlimit(0, 3, juce::SystemStats::getNumPhysicalCpus() - 2);
        for (int i = 0; i < n; i++) helpers.push_back(std::make_unique<Helper>(*this, i));
    }
    ~VoiceThreads() override { for (auto& h : helpers) h->stopThread(1000); }

    // the audio settings: the helpers are realtime threads with about a block's processing time
    void prepare(int block, double sampleRate) {
        for (auto& h : helpers) {
            if (h->isThreadRunning()) continue;
            h->startRealtimeThread(juce::Thread::RealtimeOptions {}.withApproximateAudioProcessingTime(std::max(64, block), sampleRate));
        }
    }
    void setWorkgroup(const juce::AudioWorkgroup& wg) {
        const juce::SpinLock::ScopedLockType l(wgLock);
        workgroup = wg; wgEpoch++;
    }

    void run(int n, void (*fn)(void*, int), void* ctx) override {
        if (helpers.empty() || n <= 1 || off.load(std::memory_order_relaxed)) { for (int i = 0; i < n; i++) fn(ctx, i); return; }
        jobFn.store(fn, std::memory_order_relaxed); jobCtx.store(ctx, std::memory_order_relaxed); jobN.store(n, std::memory_order_relaxed);
        pending.store(n, std::memory_order_relaxed);
        const uint64_t gen = (word.load(std::memory_order_relaxed) >> 32) + 1;
        word.store(gen << 32, std::memory_order_release);
        for (auto& h : helpers) if (h->sleeping.load(std::memory_order_acquire)) h->notify();
        work();
        // the groups the helpers took: a few µs. (Should a task ever be lost, with no helper busy, the audio thread
        // never waits more than 2 ms: it stops using the helpers and renders alone from then on.)
        int64_t idleSince = 0;
        while (pending.load(std::memory_order_acquire) > 0) {
            if (busy.load(std::memory_order_acquire) > 0) { idleSince = 0; continue; }
            const int64_t now = juce::Time::getHighResolutionTicks();
            if (idleSince == 0) idleSince = now;
            else if (now - idleSince > juce::Time::secondsToHighResolutionTicks(0.002)) { off.store(true); pending.store(0); break; }
        }
    }

private:
    // take the current job's tasks until there are none left. (A task index handed out is always run, whatever job
    // the taker woke for: one taken by a helper still finishing the last job belongs to the new one, whose data was
    // published before its generation. 0.47.0 dropped it, the audio thread waited for it for ever and Live aborted.)
    void work() {
        for (;;) {
            busy.fetch_add(1, std::memory_order_acq_rel);
            const uint64_t w = word.fetch_add(1, std::memory_order_acq_rel);
            const int i = (int) (w & 0xffffffffu);
            if (i >= jobN.load(std::memory_order_relaxed)) { busy.fetch_sub(1, std::memory_order_acq_rel); return; }
            jobFn.load(std::memory_order_relaxed)(jobCtx.load(std::memory_order_relaxed), i);
            pending.fetch_sub(1, std::memory_order_acq_rel);
            busy.fetch_sub(1, std::memory_order_acq_rel);
        }
    }

    struct Helper : juce::Thread {
        Helper(VoiceThreads& o, int i) : juce::Thread("808 SC voices " + juce::String(i + 1)), owner(o) {}
        void run() override {
            juce::WorkgroupToken token; int epoch = -1;
            uint64_t done = 0;
            while (!threadShouldExit()) {
                if (epoch != owner.wgEpoch.load()) {
                    const juce::SpinLock::ScopedLockType l(owner.wgLock);
                    epoch = owner.wgEpoch.load();
                    if (owner.workgroup) owner.workgroup.join(token);
                }
                // a new job: help with it
                const uint64_t gen = owner.word.load(std::memory_order_acquire) >> 32;
                if (gen != done) { done = gen; owner.work(); continue; }
                // none: watch for the next for a moment (a host block is several of the kit's 64-sample blocks, close
                // together), then sleep until the audio thread wakes us
                bool more = false;
                const auto until = juce::Time::getHighResolutionTicks() + juce::Time::secondsToHighResolutionTicks(0.0003);
                while (juce::Time::getHighResolutionTicks() < until)
                    if ((owner.word.load(std::memory_order_acquire) >> 32) != done) { more = true; break; }
                if (more) continue;
                sleeping.store(true, std::memory_order_release);
                if ((owner.word.load(std::memory_order_acquire) >> 32) == done) wait(20);
                sleeping.store(false, std::memory_order_release);
            }
        }
        VoiceThreads& owner;
        std::atomic<bool> sleeping { false };
    };

    std::vector<std::unique_ptr<Helper>> helpers;
    std::atomic<uint64_t> word { 0 };  // job generation (high 32 bits) and next task (low 32)
    std::atomic<int> pending { 0 }, busy { 0 }; // (tasks not yet done; takers between taking and finishing)
    std::atomic<bool> off { false };   // (helpers given up on: see run)
    std::atomic<void (*)(void*, int)> jobFn { nullptr }; std::atomic<void*> jobCtx { nullptr }; std::atomic<int> jobN { 0 };
    juce::SpinLock wgLock; juce::AudioWorkgroup workgroup; std::atomic<int> wgEpoch { 0 };
};

} // namespace t8
