// Apply an explicit preference before the page paints. First visits use light.
(function () {
  var theme = 'light';
  try { if (localStorage.getItem('syncrotrex-theme') === 'dark') theme = 'dark'; } catch (_) {}
  document.documentElement.setAttribute('data-theme', theme);
})();
