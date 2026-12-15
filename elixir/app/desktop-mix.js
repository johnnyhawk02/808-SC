// every slider's name fitted to its column (shortened as the perf knobs' are), on the laptop, as the pages come into view
// or change size
{
  const fit = () => { if (!mWide.matches) return; for (const fd of mFaders) { if (!fd.el.offsetParent || fd.el.closest('#m-faders')) continue; fd.el.dataset.full ||= fd.label; mFitLabel(fd.el); } };
  const ro = new ResizeObserver(fit);
  document.querySelectorAll('[data-m-panel]').forEach((p) => ro.observe(p));
  if (document.fonts) document.fonts.ready.then(fit);
}
