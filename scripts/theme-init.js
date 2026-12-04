// Apply an explicit preference before the page paints. First visits stay dark.
(function () {
  var theme = 'dark';
  try { if (localStorage.getItem('syncrotrex-theme') === 'light') theme = 'light'; } catch (_) {}
  document.documentElement.setAttribute('data-theme', theme);
})();
