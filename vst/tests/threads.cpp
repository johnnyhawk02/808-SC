// Stress test for src/plugin/VoiceThreads.h (the voices' helper threads): 300,000 jobs of 10 tasks, the helpers
// sleeping now and then; every task must run once and run() must always return. 0.47.0-0.48.0 hung here within a few
// jobs (a helper finishing one job took a task of the next and dropped it), which is how Live came to abort.
//   g++ -O2 -std=c++17 -DJUCE_GLOBAL_MODULE_SETTINGS_INCLUDED=1 -I<JUCE>/modules -Isrc tests/threads.cpp \
//     <juce_core.o juce_audio_basics.o juce_core_CompilationTime.o> -pthread -ldl
#include "plugin/VoiceThreads.h"
#include <cstdio>
using namespace t8;
static std::atomic<long> sum{0};
int main(){ 
  VoiceThreads vt; vt.prepare(64, 44100);
  long jobs=0; auto t0=juce::Time::getMillisecondCounterHiRes();
  for(long j=0;j<300000;j++){ int n=10; vt.run(n,[](void*,int i){ volatile double x=0; for(int k=0;k<(i+1)*50;k++) x+=k; sum+=i; },nullptr); jobs++;
    if(j%50000==0 && j) { juce::Thread::sleep(15); } }  // (helpers go to sleep now and then)
  printf("jobs %ld sum %ld (expect %ld) time %.0f ms\n", jobs, sum.load(), jobs*45, juce::Time::getMillisecondCounterHiRes()-t0); }
