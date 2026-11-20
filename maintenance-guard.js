/* Route-level gate for every real page. Loaded right after
   maintenance-config.js. If maintenance mode is on, this tags the page
   noindex/nofollow and bounces to maintenance.html before anything else
   on the page runs. maintenance.html itself does not load this file, so
   there's no redirect loop.

   Limitation (static hosting, no server-side routing): this only works
   for visitors whose browser executes JavaScript. Anyone with JS
   disabled, a search engine that doesn't render JS, or a cached/CDN
   copy of a page served before this script runs can still see the raw
   HTML underneath for a moment, or entirely if JS never runs. There is
   no way to fully block direct access to a static file on GitHub Pages
   without a server in front of it. */
(function () {
  'use strict';
  if (!window.PORTFOLIO_MAINTENANCE_MODE) return;

  try {
    var meta = document.createElement('meta');
    meta.name = 'robots';
    meta.content = 'noindex, nofollow';
    document.head.appendChild(meta);
  } catch (e) {}

  var path = location.pathname.replace(/^\/+/, '');
  var depth = path.indexOf('/') > -1 ? path.split('/').length - 1 : 0;
  var prefix = new Array(depth + 1).join('../');
  location.replace(prefix + 'maintenance.html');
})();
