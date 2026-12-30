// Apply shared theme links before paint. New visitors start in dark mode.
(function () {
  var theme = 'dark';
  var sharedTheme = null;
  try {
    var requested = new URLSearchParams(window.location.search).get('theme');
    if (requested === 'light' || requested === 'dark') sharedTheme = requested;
  } catch (_) {}
  try {
    if (sharedTheme) localStorage.setItem('syncrotrex-theme', sharedTheme);
    else {
      var saved = localStorage.getItem('syncrotrex-theme');
      if (saved === 'light' || saved === 'dark') theme = saved;
    }
  } catch (_) {}
  if (sharedTheme) theme = sharedTheme;
  document.documentElement.setAttribute('data-theme', theme);
})();
