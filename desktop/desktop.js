/* =====================================================================
   DESKTOP BOOTSTRAP
   Wires the shell together: icons, taskbar, Start menu, context menu,
   tray clock, wallpaper and CRT preference. Exposes window.Desktop
   with openApp() so app content (app-registry.js) can open sibling
   apps without reaching into the window manager directly.
   ===================================================================== */
(function () {
  'use strict';

  var PREFS_KEY = 'ke-desktop-prefs-v1';
  var prefs = { crt: true, wallpaper: 'default' };
  try { Object.assign(prefs, JSON.parse(localStorage.getItem(PREFS_KEY) || '{}')); } catch (e) {}
  function savePrefs() { try { localStorage.setItem(PREFS_KEY, JSON.stringify(prefs)); } catch (e) {} }

  var desktopEl = document.getElementById('desktop');
  desktopEl.setAttribute('data-crt', prefs.crt ? 'on' : 'off');
  desktopEl.setAttribute('data-wallpaper', prefs.wallpaper);

  var wm = new window.DesktopWindowManager({
    surface: document.getElementById('dWindows'),
    onChange: renderTaskbar
  });

  var DESKTOP_ICONS = [
    { id: 'explorer', title: 'File Explorer' },
    { id: 'ux', title: 'UX Projects' },
    { id: 'artwork', title: 'Artwork' },
    { id: 'fabrication', title: 'Fabrication' },
    { id: 'resume', title: 'Resume.txt' },
    { id: 'about', title: 'About Me' },
    { id: 'music', title: 'Music Player' },
    { id: 'disk', title: 'Unknown Disk' },
    { id: 'bin', title: 'Recycle Bin' }
  ];

  function announce(msg) {
    var a = document.getElementById('dAnnouncer');
    if (a) a.textContent = msg;
  }

  function openApp(id) {
    var app = window.DesktopApps.byId(id);
    if (!app) return;
    wm.open(app);
    announce(app.title + ' opened');
  }
  window.Desktop = { openApp: openApp, wm: wm, prefs: prefs };

  /* ---------------- Desktop icons ---------------- */
  var iconsEl = document.getElementById('dMain');
  DESKTOP_ICONS.forEach(function (shortcut) {
    var app = window.DesktopApps.byId(shortcut.id);
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'd-icon';
    btn.innerHTML = '<span class="d-icon__glyph">' + window.DesktopApps.iconOf(app.icon) + '</span><span class="d-icon__label">' + shortcut.title + '</span>';
    btn.addEventListener('click', function () {
      iconsEl.querySelectorAll('.d-icon.is-selected').forEach(function (n) { n.classList.remove('is-selected'); });
      btn.classList.add('is-selected');
    });
    btn.addEventListener('dblclick', function () { openApp(shortcut.id); });
    btn.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openApp(shortcut.id); }
    });
    iconsEl.appendChild(btn);
  });
  // Classic Portfolio: a real navigation link, not a window.
  var classicIcon = document.createElement('a');
  classicIcon.className = 'd-icon';
  classicIcon.href = '../index.html';
  classicIcon.innerHTML = '<span class="d-icon__glyph">' + window.DesktopApps.iconOf('classic') + '</span><span class="d-icon__label">Classic Portfolio</span>';
  iconsEl.appendChild(classicIcon);

  iconsEl.addEventListener('click', function (e) {
    if (e.target === iconsEl) iconsEl.querySelectorAll('.d-icon.is-selected').forEach(function (n) { n.classList.remove('is-selected'); });
  });

  /* ---------------- Taskbar ---------------- */
  var taskbarApps = document.getElementById('dTaskbarApps');
  function renderTaskbar() {
    taskbarApps.innerHTML = '';
    wm.list().forEach(function (w) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'd-taskbar__app' + (wm.active === w.id && !w.minimized ? ' is-active' : '');
      b.innerHTML = (w.icon ? window.DesktopApps.iconOf(w.icon) : '') + '<span>' + w.title + '</span>';
      b.setAttribute('aria-pressed', String(wm.active === w.id && !w.minimized));
      b.addEventListener('click', function () {
        if (w.minimized) { wm.restore(w.id); }
        else if (wm.active === w.id) { wm.minimize(w.id); }
        else { wm.focus(w.id); }
      });
      taskbarApps.appendChild(b);
    });
  }

  /* ---------------- Tray clock ---------------- */
  var clockEl = document.getElementById('dClock');
  function tick() {
    var d = new Date();
    var h = d.getHours(), m = d.getMinutes();
    var ampm = h >= 12 ? 'PM' : 'AM';
    h = h % 12; if (h === 0) h = 12;
    clockEl.textContent = h + ':' + (m < 10 ? '0' : '') + m + ' ' + ampm;
  }
  tick(); setInterval(tick, 10000);

  /* ---------------- Menus (Start + context) share one builder ---------------- */
  function menuItem(label, iconName, onClick) {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'd-menu__item'; b.setAttribute('role', 'menuitem');
    b.innerHTML = (iconName ? window.DesktopApps.iconOf(iconName) : '') + '<span>' + label + '</span>';
    b.addEventListener('click', onClick);
    return b;
  }
  function sep() { var s = document.createElement('div'); s.className = 'd-menu__sep'; s.setAttribute('role', 'separator'); return s; }

  function closeMenus() {
    [startMenu, contextMenu].forEach(function (m) { m.hidden = true; });
    startBtn.setAttribute('aria-expanded', 'false');
  }

  var startBtn = document.getElementById('dStartBtn');
  var startMenu = document.getElementById('dStartMenu');
  function buildStartMenu() {
    startMenu.innerHTML = '';
    var brand = document.createElement('div');
    brand.className = 'd-menu__brand';
    brand.textContent = 'System';
    startMenu.appendChild(brand);
    DESKTOP_ICONS.forEach(function (s) {
      startMenu.appendChild(menuItem(s.title, window.DesktopApps.byId(s.id).icon, function () { openApp(s.id); closeMenus(); }));
    });
    startMenu.appendChild(sep());
    startMenu.appendChild(menuItem('Classic Portfolio', 'classic', function () { location.href = '../index.html'; }));
    startMenu.appendChild(sep());
    var crtBtn = menuItem(prefs.crt ? 'Disable CRT Effect' : 'Enable CRT Effect', null, function () {
      prefs.crt = !prefs.crt; savePrefs();
      desktopEl.setAttribute('data-crt', prefs.crt ? 'on' : 'off');
      closeMenus();
    });
    startMenu.appendChild(crtBtn);
  }
  startBtn.addEventListener('click', function () {
    var willOpen = startMenu.hidden;
    closeMenus();
    if (willOpen) { buildStartMenu(); startMenu.hidden = false; startBtn.setAttribute('aria-expanded', 'true'); startMenu.querySelector('.d-menu__item').focus(); }
  });

  var contextMenu = document.getElementById('dContextMenu');
  desktopEl.addEventListener('contextmenu', function (e) {
    if (e.target.closest('.d-win') || e.target.closest('.d-taskbar')) return;
    e.preventDefault();
    contextMenu.innerHTML = '';
    contextMenu.appendChild(menuItem('Open File Explorer', 'explorer', function () { openApp('explorer'); closeMenus(); }));
    contextMenu.appendChild(sep());
    contextMenu.appendChild(menuItem(prefs.crt ? 'Disable CRT Effect' : 'Enable CRT Effect', null, function () {
      prefs.crt = !prefs.crt; savePrefs(); desktopEl.setAttribute('data-crt', prefs.crt ? 'on' : 'off'); closeMenus();
    }));
    contextMenu.appendChild(sep());
    contextMenu.appendChild(menuItem('Classic Portfolio', 'classic', function () { location.href = '../index.html'; }));
    contextMenu.style.left = Math.min(e.clientX, window.innerWidth - 220) + 'px';
    contextMenu.style.top = Math.min(e.clientY, window.innerHeight - 200) + 'px';
    contextMenu.hidden = false;
    contextMenu.querySelector('.d-menu__item').focus();
  });

  document.addEventListener('pointerdown', function (e) {
    if (!e.target.closest('.d-menu') && !e.target.closest('#dStartBtn')) closeMenus();
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') closeMenus();
  });

  renderTaskbar();
})();
