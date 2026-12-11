// Rewrite book links that point at the analyzer so they work when the book is
// served from /book/ on GitHub Pages, from the Vite preview server, and from
// `mdbook serve` on another port. `?app=http://localhost:4173/` overrides.
(function () {
  var params = new URLSearchParams(window.location.search);
  var override = params.get('app');
  var appRoot = null;

  if (override) {
    appRoot = override;
  } else {
    var marker = '/book/';
    var index = window.location.pathname.indexOf(marker);
    if (index >= 0) {
      appRoot = window.location.pathname.slice(0, index + 1);
    } else if (
      window.location.port === '3001' ||
      (window.location.hostname === 'localhost' && window.location.port !== '')
    ) {
      appRoot = 'http://localhost:5173/';
    } else {
      appRoot = '/';
    }
  }

  if (appRoot.charAt(appRoot.length - 1) !== '/') appRoot += '/';

  document.querySelectorAll('a[data-example]').forEach(function (link) {
    var id = link.getAttribute('data-example');
    if (!id) return;
    var url = appRoot + '?example=' + encodeURIComponent(id);
    var tab = link.getAttribute('data-tab');
    var setup = link.getAttribute('data-setup');
    if (tab) url += '&tab=' + encodeURIComponent(tab);
    if (setup !== null && setup !== '') url += '&setup=' + encodeURIComponent(setup);
    link.setAttribute('href', url);
  });

  document.querySelectorAll('a[data-app]').forEach(function (link) {
    var mode = link.getAttribute('data-mode');
    link.setAttribute('href', mode ? appRoot + '?mode=' + encodeURIComponent(mode) : appRoot);
  });
})();
