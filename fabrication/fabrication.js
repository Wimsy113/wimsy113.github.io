/* Shared, minimal behavior for every /fabrication page: just the mobile
   menu toggle. Nothing here assumes any particular page's content, so it's
   safe to include unchanged on every fabrication page. */
(function () {
  'use strict';
  var toggle = document.getElementById('fabMenuToggle');
  var menu = document.getElementById('fabMobileMenu');
  if (!toggle || !menu) return;
  toggle.addEventListener('click', function () {
    var open = menu.classList.toggle('is-open');
    toggle.setAttribute('aria-expanded', String(open));
  });
  menu.addEventListener('click', function (e) {
    if (e.target.tagName === 'A') { menu.classList.remove('is-open'); toggle.setAttribute('aria-expanded', 'false'); }
  });
})();
