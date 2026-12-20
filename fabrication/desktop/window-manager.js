/* =====================================================================
   FABRICATION DESKTOP — WINDOW MANAGER
   App-agnostic, forked from /desktop/window-manager.js and re-skinned
   with macOS-style window chrome (traffic lights, centered title, no
   titlebar icon) instead of the Windows-style titlebar used there. The
   underlying drag/resize/focus/minimize/maximize/close behavior and the
   app-registration contract are the same on purpose, so both desktop
   environments stay easy to reason about side by side.
   ===================================================================== */
(function (global) {
  'use strict';

  var STORE_KEY = 'ke-fab-desktop-windows-v1';

  function FabWindowManager(opts) {
    this.surface = opts.surface;
    this.onChange = opts.onChange || function () {};
    this.windows = {};
    this.order = [];
    this.topZ = 10;
    this._loadState();
  }

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function uid() { return 'fw' + Math.random().toString(36).slice(2, 9); }

  FabWindowManager.prototype._loadState = function () {
    try {
      var raw = localStorage.getItem(STORE_KEY);
      this.savedGeometry = raw ? JSON.parse(raw) : {};
    } catch (e) { this.savedGeometry = {}; }
  };

  FabWindowManager.prototype._saveState = function () {
    try {
      var geo = {};
      Object.keys(this.windows).forEach(function (id) {
        var w = this.windows[id];
        geo[w.appId] = { x: w.x, y: w.y, width: w.width, height: w.height, maximized: w.maximized };
      }, this);
      localStorage.setItem(STORE_KEY, JSON.stringify(geo));
    } catch (e) {}
  };

  FabWindowManager.prototype.list = function () {
    return this.order.map(function (id) { return this.windows[id]; }, this).filter(Boolean);
  };

  FabWindowManager.prototype.findByApp = function (appId) {
    return this.list().filter(function (w) { return w.appId === appId; })[0];
  };

  /* app = { id, title, width, height, minWidth, minHeight, resizable, render(contentEl, win) } */
  FabWindowManager.prototype.open = function (app, overrides) {
    var existing = this.findByApp(app.id);
    if (existing) { this.focus(existing.id); this.restore(existing.id); return existing; }

    var saved = this.savedGeometry[app.id] || {};
    var baseX = 40 + (this.order.length % 6) * 26;
    var baseY = 20 + (this.order.length % 6) * 22;
    var width = saved.width || app.width || 560;
    var height = saved.height || app.height || 400;
    var x = clamp(typeof saved.x === 'number' ? saved.x : baseX, 0, Math.max(0, window.innerWidth - 120));
    var y = clamp(typeof saved.y === 'number' ? saved.y : baseY, 0, Math.max(0, window.innerHeight - 160));

    var id = uid();
    var el = document.createElement('section');
    el.className = 'fd-win';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-label', app.title);
    el.id = 'fdwin-' + id;
    el.style.width = width + 'px';
    el.style.height = height + 'px';
    el.style.left = x + 'px';
    el.style.top = y + 'px';
    el.innerHTML =
      '<header class="fd-win__bar" data-role="titlebar">' +
        '<div class="fd-win__lights">' +
          '<button type="button" class="fd-win__light fd-win__light--close" data-act="close" aria-label="Close ' + app.title + '"></button>' +
          '<button type="button" class="fd-win__light fd-win__light--min" data-act="min" aria-label="Minimize ' + app.title + '"></button>' +
          '<button type="button" class="fd-win__light fd-win__light--zoom" data-act="max" aria-label="Zoom ' + app.title + '"></button>' +
        '</div>' +
        '<h2 class="fd-win__title">' + app.title + '</h2>' +
      '</header>' +
      '<div class="fd-win__body" tabindex="-1"></div>' +
      (app.resizable === false ? '' : '<span class="fd-win__resize" data-role="resize" aria-hidden="true"></span>');

    this.surface.appendChild(el);

    var record = {
      id: id, appId: app.id, title: app.title, el: el,
      x: x, y: y, width: width, height: height,
      minWidth: app.minWidth || 320, minHeight: app.minHeight || 220,
      maximized: false, minimized: false,
      prevGeom: null
    };
    this.windows[id] = record;
    this.order.push(id);

    this._wireChrome(record, app);
    if (typeof app.render === 'function') {
      app.render(el.querySelector('.fd-win__body'), record);
    }

    if (saved.maximized || app.openMaximized) { this.maximize(id); }
    this.focus(id);
    this._saveState();
    this.onChange();
    return record;
  };

  FabWindowManager.prototype._wireChrome = function (record, app) {
    var self = this, el = record.el;
    var bar = el.querySelector('[data-role="titlebar"]');

    el.addEventListener('pointerdown', function () { self.focus(record.id); }, true);

    el.querySelector('[data-act="min"]').addEventListener('click', function () { self.minimize(record.id); });
    el.querySelector('[data-act="max"]').addEventListener('click', function () { self.toggleMaximize(record.id); });
    el.querySelector('[data-act="close"]').addEventListener('click', function () { self.close(record.id); });
    bar.addEventListener('dblclick', function (e) {
      if (e.target.closest('.fd-win__light')) return;
      self.toggleMaximize(record.id);
    });

    // ---- drag ----
    var drag = null;
    bar.addEventListener('pointerdown', function (e) {
      if (e.target.closest('.fd-win__light') || record.maximized) return;
      drag = { x: e.clientX, y: e.clientY, left: record.x, top: record.y };
      bar.setPointerCapture(e.pointerId);
      el.classList.add('is-dragging');
    });
    bar.addEventListener('pointermove', function (e) {
      if (!drag) return;
      var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      record.x = clamp(drag.left + dx, -record.width + 80, window.innerWidth - 80);
      record.y = clamp(drag.top + dy, 0, window.innerHeight - 40);
      el.style.left = record.x + 'px';
      el.style.top = record.y + 'px';
    });
    function endDrag() { if (drag) { drag = null; el.classList.remove('is-dragging'); self._saveState(); } }
    bar.addEventListener('pointerup', endDrag);
    bar.addEventListener('pointercancel', endDrag);

    // ---- resize ----
    var resizeHandle = el.querySelector('[data-role="resize"]');
    if (resizeHandle) {
      var rez = null;
      resizeHandle.addEventListener('pointerdown', function (e) {
        if (record.maximized) return;
        rez = { x: e.clientX, y: e.clientY, w: record.width, h: record.height };
        resizeHandle.setPointerCapture(e.pointerId);
        e.stopPropagation();
      });
      resizeHandle.addEventListener('pointermove', function (e) {
        if (!rez) return;
        record.width = clamp(rez.w + (e.clientX - rez.x), record.minWidth, window.innerWidth - record.x);
        record.height = clamp(rez.h + (e.clientY - rez.y), record.minHeight, window.innerHeight - record.y);
        el.style.width = record.width + 'px';
        el.style.height = record.height + 'px';
        e.stopPropagation();
      });
      function endRez() { if (rez) { rez = null; self._saveState(); } }
      resizeHandle.addEventListener('pointerup', endRez);
      resizeHandle.addEventListener('pointercancel', endRez);
    }

    el.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && document.activeElement && el.contains(document.activeElement)) {
        bar.querySelector('.fd-win__title') && self.focus(record.id);
      }
    });
  };

  FabWindowManager.prototype.focus = function (id) {
    var record = this.windows[id];
    if (!record) return;
    this.topZ += 1;
    record.el.style.zIndex = this.topZ;
    this.order = this.order.filter(function (x) { return x !== id; });
    this.order.push(id);
    this.list().forEach(function (w) { w.el.classList.toggle('is-active', w.id === id); });
    this.active = id;
    this.onChange();
  };

  FabWindowManager.prototype.minimize = function (id) {
    var record = this.windows[id];
    if (!record) return;
    record.minimized = true;
    record.el.classList.add('is-minimized');
    this.onChange();
  };

  FabWindowManager.prototype.restore = function (id) {
    var record = this.windows[id];
    if (!record) return;
    record.minimized = false;
    record.el.classList.remove('is-minimized');
    this.focus(id);
  };

  FabWindowManager.prototype.toggleMaximize = function (id) {
    var record = this.windows[id];
    if (!record) return;
    if (record.maximized) {
      record.maximized = false;
      record.el.classList.remove('is-maximized');
      if (record.prevGeom) {
        record.x = record.prevGeom.x; record.y = record.prevGeom.y;
        record.width = record.prevGeom.width; record.height = record.prevGeom.height;
        record.el.style.left = record.x + 'px'; record.el.style.top = record.y + 'px';
        record.el.style.width = record.width + 'px'; record.el.style.height = record.height + 'px';
      }
    } else {
      record.prevGeom = { x: record.x, y: record.y, width: record.width, height: record.height };
      record.maximized = true;
      record.el.classList.add('is-maximized');
    }
    this.focus(id);
    this._saveState();
  };

  FabWindowManager.prototype.maximize = function (id) {
    var record = this.windows[id];
    if (record && !record.maximized) this.toggleMaximize(id);
  };

  FabWindowManager.prototype.close = function (id) {
    var record = this.windows[id];
    if (!record) return;
    if (typeof record.onClose === 'function') record.onClose();
    record.el.remove();
    delete this.windows[id];
    this.order = this.order.filter(function (x) { return x !== id; });
    this._saveState();
    this.onChange();
  };

  global.FabDesktopWindowManager = FabWindowManager;
})(window);
