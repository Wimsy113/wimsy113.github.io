/* Majin Buu page behavior: section-nav active state, data-driven photo
   galleries (hidden when empty), a lightbox for enlarging photos, and
   mounting the independent 3D viewport. Reads window.MAJIN_BUU_DATA
   (majin-buu-data.js) -- no project content is hardcoded here. */
(function () {
  'use strict';

  var DATA = window.MAJIN_BUU_DATA || {};

  /* ---- Photo galleries ---- */
  var GALLERY_CLASSES = ['fab-work-item--a', 'fab-work-item--b', 'fab-work-item--c', 'fab-work-item--d'];

  function buildFigure(photo, index, total) {
    var item = document.createElement('div');
    var sizeClass = total === 1 ? 'fab-work-item--wide' : GALLERY_CLASSES[index % GALLERY_CLASSES.length];
    item.className = 'fab-work-item ' + sizeClass;

    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'mb-gallery-btn';
    btn.setAttribute('aria-label', 'Enlarge photo: ' + (photo.caption || photo.alt || 'project photo'));
    btn.dataset.src = photo.src;
    btn.dataset.alt = photo.alt || '';
    btn.dataset.caption = photo.caption || '';

    var figure = document.createElement('figure');
    var img = document.createElement('img');
    img.src = photo.src;
    img.alt = photo.alt || '';
    img.loading = 'lazy';
    figure.appendChild(img);
    btn.appendChild(figure);
    item.appendChild(btn);

    if (photo.caption) {
      var cap = document.createElement('div');
      cap.className = 'fab-work-cap';
      var h = document.createElement('h3');
      h.textContent = photo.caption;
      cap.appendChild(h);
      item.appendChild(cap);
    }
    return item;
  }

  function renderGalleries() {
    var galleries = document.querySelectorAll('[data-gallery]');
    galleries.forEach(function (el) {
      var key = el.getAttribute('data-gallery');
      var photos = (DATA.photos && DATA.photos[key]) || [];
      if (!photos.length) {
        el.hidden = true;
        return;
      }
      el.innerHTML = '';
      photos.forEach(function (photo, i) { el.appendChild(buildFigure(photo, i, photos.length)); });
      el.hidden = false;
    });
  }

  function renderProgress() {
    var wrap = document.querySelector('[data-progress-photo]');
    var photo = DATA.progress && DATA.progress.photo;
    if (!wrap) return;
    if (!photo) { wrap.hidden = true; return; }
    var btn = wrap.querySelector('.mb-gallery-btn');
    var img = wrap.querySelector('img');
    var cap = wrap.querySelector('[data-progress-caption]');
    img.src = photo.src;
    img.alt = photo.alt || '';
    if (btn) {
      btn.dataset.src = photo.src;
      btn.dataset.alt = photo.alt || '';
      btn.dataset.caption = photo.caption || '';
    }
    if (cap) cap.textContent = photo.caption || '';
    wrap.hidden = false;
  }

  /* ---- Lightbox ---- */
  function initLightbox() {
    var lb = document.getElementById('mbLightbox');
    if (!lb) return;
    var img = document.getElementById('mbLightboxImg');
    var cap = document.getElementById('mbLightboxCap');
    var closeBtn = document.getElementById('mbLightboxClose');
    var lastFocused = null;

    function open(src, alt, caption) {
      lastFocused = document.activeElement;
      img.src = src;
      img.alt = alt || '';
      cap.textContent = caption || '';
      lb.hidden = false;
      closeBtn.focus();
      document.addEventListener('keydown', onKeydown);
    }
    function close() {
      lb.hidden = true;
      img.src = '';
      document.removeEventListener('keydown', onKeydown);
      if (lastFocused && lastFocused.focus) lastFocused.focus();
    }
    function onKeydown(e) { if (e.key === 'Escape') close(); }

    closeBtn.addEventListener('click', close);
    lb.addEventListener('click', function (e) { if (e.target === lb) close(); });

    document.addEventListener('click', function (e) {
      var trigger = e.target.closest('.mb-gallery-btn');
      if (!trigger || !trigger.dataset.src) return;
      open(trigger.dataset.src, trigger.dataset.alt, trigger.dataset.caption);
    });
  }

  /* ---- Section nav active state ---- */
  function initSecNav() {
    var links = Array.prototype.slice.call(document.querySelectorAll('.mb-secnav a[href^="#"]'));
    if (!links.length) return;
    var sections = links
      .map(function (a) { return document.getElementById(a.getAttribute('href').slice(1)); })
      .filter(Boolean);
    if (!sections.length || !('IntersectionObserver' in window)) return;

    var current = null;
    function setActive(id) {
      if (id === current) return;
      current = id;
      links.forEach(function (a) {
        a.setAttribute('aria-current', a.getAttribute('href') === '#' + id ? 'true' : 'false');
      });
    }

    var observer = new IntersectionObserver(function (entries) {
      var visible = entries.filter(function (en) { return en.isIntersecting; });
      if (!visible.length) return;
      visible.sort(function (a, b) { return a.boundingClientRect.top - b.boundingClientRect.top; });
      setActive(visible[0].target.id);
    }, { rootMargin: '-15% 0px -70% 0px', threshold: [0, 1] });

    sections.forEach(function (s) { observer.observe(s); });
  }

  /* ---- 3D viewport ---- */
  function initViewer() {
    var el = document.getElementById('majinBuuViewport');
    if (!el || !window.createModelViewer) return;
    window.createModelViewer(el, DATA.viewer || {});
  }

  document.addEventListener('DOMContentLoaded', function () {
    renderGalleries();
    renderProgress();
    initLightbox();
    initSecNav();
    initViewer();
  });
})();
