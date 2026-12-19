// ======================================================================
(function () {
  paintAll();
  const ctx = document.getElementById('picture').getContext('2d');
  renderToCanvas(ctx, {});
  window.atelierDone = true;
})();
