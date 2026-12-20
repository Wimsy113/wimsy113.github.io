/* =====================================================================
   FABRICATION DESKTOP — SHELL
   Boots the macOS-style menu bar, dock and window surface, and wires
   them to the window manager + app registry. Opens the Slicer in the
   foreground by default.
   ===================================================================== */
(function () {
  'use strict';

  var windowsEl = document.getElementById('fdWindows');
  var dockEl = document.getElementById('fdDock');
  var clockEl = document.getElementById('fdClock');
  var appNameEl = document.getElementById('fdAppName');
  var announcer = document.getElementById('fdAnnouncer');

  var wm = new window.FabDesktopWindowManager({
    surface: windowsEl,
    onChange: onWindowsChanged
  });

  var DOCK_ITEMS = [
    { kind: 'app', id: 'slicer', label: 'Slicer', icon: dockIcon('fab') },
    { kind: 'link', id: 'ux', label: 'UX Portfolio', href: '../ux/', icon: dockIcon('ux') },
    { kind: 'sep' },
    { kind: 'trash', label: 'Trash', icon: dockIcon('trash') }
  ];

  function dockIcon(name) {
    var g = {
      fab: '<path d="M16 4l11 7v10l-11 7-11-7V11z" fill="url(#fdg1)"/><path d="M16 4v24M5 11l11 7 11-7" stroke="#050505" stroke-opacity=".45"/><circle cx="16" cy="16" r="2.6" fill="var(--fd-accent)"/><defs><linearGradient id="fdg1" x1="0" y1="0" x2="32" y2="32"><stop stop-color="#eef2ea"/><stop offset="1" stop-color="#1b1d1a"/></linearGradient></defs>',
      ux: '<rect x="5" y="5" width="22" height="22" rx="2" fill="url(#fdg2)"/><path d="M10 21l5-7 4 4 3-5 4 6" stroke="var(--fd-accent)" stroke-width="1.6" fill="none"/><defs><linearGradient id="fdg2" x1="0" y1="0" x2="27" y2="27"><stop stop-color="#c7cdc0"/><stop offset="1" stop-color="#1b1d1a"/></linearGradient></defs>',
      trash: '<path d="M9 9h14l-1.4 18a2 2 0 0 1-2 1.8H12.4a2 2 0 0 1-2-1.8L9 9z" fill="url(#fdg3)"/><path d="M7 9h18l-1 3H8z" fill="#454b46"/><path d="M13 5h6l1 2H12z" fill="#929b94"/><defs><linearGradient id="fdg3" x1="0" y1="0" x2="23" y2="28"><stop stop-color="#929b94"/><stop offset="1" stop-color="#20231f"/></linearGradient></defs>'
    };
    return '<svg viewBox="0 0 32 32" aria-hidden="true">' + g[name] + '</svg>';
  }

  function openApp(id) {
    var app = window.FabDesktopApps.byId(id);
    if (!app) return;
    wm.open(app);
    announce(app.title + ' opened');
  }

  function announce(msg) {
    if (announcer) announcer.textContent = msg;
  }

  // ---------------- Dock ----------------
  function buildDock() {
    dockEl.innerHTML = '';
    DOCK_ITEMS.forEach(function (item) {
      if (item.kind === 'sep') {
        dockEl.appendChild(document.createElement('span')).className = 'fd-dock__sep';
        return;
      }
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'fd-dock__item';
      btn.innerHTML = item.icon + '<span class="fd-dock__tip">' + item.label + '</span>' +
        (item.kind === 'app' ? '<span class="fd-dock__dot" aria-hidden="true" hidden></span>' : '');
      btn.setAttribute('aria-label', item.label);

      if (item.kind === 'app') {
        btn.dataset.appId = item.id;
        btn.addEventListener('click', function () { openApp(item.id); });
      } else if (item.kind === 'link') {
        btn.addEventListener('click', function () { window.location.href = item.href; });
      } else if (item.kind === 'trash') {
        btn.setAttribute('aria-disabled', 'true');
        btn.title = 'Empty';
      }
      dockEl.appendChild(btn);
    });
  }

  function onWindowsChanged() {
    var open = wm.list();
    dockEl.querySelectorAll('.fd-dock__item[data-app-id]').forEach(function (btn) {
      var running = open.some(function (w) { return w.appId === btn.dataset.appId; });
      var dot = btn.querySelector('.fd-dock__dot');
      if (dot) dot.hidden = !running;
      btn.classList.toggle('is-running', running);
    });
    if (appNameEl) {
      var active = open.filter(function (w) { return w.id === wm.active; })[0];
      var app = active && window.FabDesktopApps.byId(active.appId);
      appNameEl.textContent = app ? (app.shortTitle || app.title) : 'Finder';
    }
    buildWindowMenu();
  }

  // ---------------- Menu bar ----------------
  var menuDefs = {
    file: { label: 'File', items: null },
    edit: { label: 'Edit', items: null },
    view: { label: 'View', items: null },
    go: {
      label: 'Go', items: [
        { label: 'UX Portfolio', action: function () { window.location.href = '../ux/'; } },
        { label: 'krystynaewing.com', action: function () { window.location.href = '../index.html'; } }
      ]
    },
    window: { label: 'Window', items: null, dynamic: buildWindowMenuItems },
    help: { label: 'Help', items: null }
  };

  function buildWindowMenuItems() {
    var open = wm.list();
    var items = [
      { label: 'Minimize', action: function () { if (wm.active) wm.minimize(wm.active); } },
      { label: 'Zoom', action: function () { if (wm.active) wm.toggleMaximize(wm.active); } },
      { label: 'Close Window', action: function () { if (wm.active) wm.close(wm.active); } }
    ];
    if (open.length) {
      items.push({ sep: true });
      open.forEach(function (w) {
        items.push({ label: w.title, current: w.id === wm.active, action: function () { wm.restore(w.id); } });
      });
    }
    return items;
  }

  var openMenuKey = null;
  var menubarEl = document.getElementById('fdMenubar');

  function closeMenus() {
    menubarEl.querySelectorAll('.fd-menubar__dropdown').forEach(function (d) { d.remove(); });
    menubarEl.querySelectorAll('.fd-menubar__item').forEach(function (b) { b.setAttribute('aria-expanded', 'false'); });
    openMenuKey = null;
  }

  function openMenu(key, btn) {
    closeMenus();
    var def = menuDefs[key];
    var items = def.dynamic ? def.dynamic() : def.items;
    var dd = document.createElement('div');
    dd.className = 'fd-menubar__dropdown';
    dd.setAttribute('role', 'menu');
    if (!items || !items.length) {
      dd.innerHTML = '<span class="fd-menubar__dropdown-empty">No commands yet</span>';
    } else {
      items.forEach(function (it) {
        if (it.sep) { dd.appendChild(document.createElement('span')).className = 'fd-menubar__dropdown-sep'; return; }
        var mi = document.createElement('button');
        mi.type = 'button';
        mi.className = 'fd-menubar__dropdown-item' + (it.current ? ' is-current' : '');
        mi.setAttribute('role', 'menuitem');
        mi.textContent = it.label;
        mi.addEventListener('click', function () { closeMenus(); it.action(); });
        dd.appendChild(mi);
      });
    }
    btn.parentElement.appendChild(dd);
    btn.setAttribute('aria-expanded', 'true');
    openMenuKey = key;
  }

  function buildWindowMenu() {
    if (openMenuKey === 'window') {
      var btn = menubarEl.querySelector('[data-menu="window"]');
      if (btn) openMenu('window', btn);
    }
  }

  function buildMenubar() {
    menubarEl.querySelectorAll('.fd-menubar__item').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        var key = btn.dataset.menu;
        if (openMenuKey === key) { closeMenus(); return; }
        openMenu(key, btn);
      });
    });
    document.addEventListener('click', closeMenus);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeMenus(); });
  }

  function tickClock() {
    var d = new Date();
    var days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    var h = d.getHours(), ampm = h >= 12 ? 'PM' : 'AM';
    h = h % 12; if (h === 0) h = 12;
    var m = String(d.getMinutes()).padStart(2, '0');
    clockEl.textContent = days[d.getDay()] + ' ' + (d.getMonth() + 1) + '/' + d.getDate() + '  ' + h + ':' + m + ' ' + ampm;
  }

  // ---------------- Boot ----------------
  buildDock();
  buildMenubar();
  tickClock();
  setInterval(tickClock, 15000);
  openApp('slicer');
})();
