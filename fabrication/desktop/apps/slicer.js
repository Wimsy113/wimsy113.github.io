/* =====================================================================
   SLICER APP
   Reproduces the structure of the supplied Bambu Studio "Prepare" tab
   screenshot: nav row, secondary toolbar, left sidebar (printer / nozzle
   / filament / process / parameter list), and viewport (build plate,
   axis gizmo, plate badge, bottom bar, view cube, visibility strip).

   This is not a slicing engine. Nothing here computes a real slice,
   talks to a printer, or invents technical specifications -- the
   Majin Buu facts used below (height, print time, finishing time,
   material) are the real figures already published on its process
   page / given directly by Krystyna, not estimates.

   Only the "Prepare" tab has a supplied reference, so it is the only
   tab with real content. Preview / Device / Project / Calibration are
   rendered present (matching the reference's own nav row) but inert --
   the same disabled-but-visible treatment the reference itself already
   uses for its "Print plate" button -- until reference material for
   those views exists.
   ===================================================================== */
(function (global) {
  'use strict';

  var PRINTERS = ['Bambu Lab P1S', 'Bambu Lab A2L', 'Bambu Lab A1'];

  var PROJECT = {
    name: 'Majin Buu',
    file: 'majin_buu.3mf',
    image: '../images/workbench/majin-buu-full.jpg',
    href: 'majin-buu/',
    height: '~4 ft',
    printTime: '~3 weeks',
    finishTime: '5+ months',
    material: 'ELEGOO Rapid PETG'
  };

  var QUALITY_GROUPS = [
    { title: 'Layer height', rows: [
      ['Layer height', '0.2', 'mm'],
      ['Initial layer height', '0.2', 'mm']
    ], check: 'Mixed color sublayer' },
    { title: 'Line width', rows: [
      ['Default', '0.42', 'mm'],
      ['Initial layer', '0.5', 'mm'],
      ['Initial layer infill', '0.5', 'mm'],
      ['Outer wall', '0.42', 'mm'],
      ['Inner wall', '0.45', 'mm'],
      ['Top surface', '0.42', 'mm'],
      ['Sparse infill', '0.45', 'mm'],
      ['Internal solid infill', '0.42', 'mm'],
      ['Support', '0.42', 'mm']
    ] },
    { title: 'Seam', rows: [], select: ['Seam position', 'Aligned'], check: 'Seam placement away from overhangs (experimental)' }
  ];

  var INERT_SUBTABS = ['Strength', 'Speed', 'Support', 'Others'];
  var INERT_NAVTABS = ['Preview', 'Device', 'Project', 'Calibration'];

  function el(tag, cls, html) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (html != null) n.innerHTML = html;
    return n;
  }

  function icon(paths, viewBox) {
    return '<svg viewBox="' + (viewBox || '0 0 24 24') + '" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' + paths + '</svg>';
  }

  // A small, consistent set of simplified geometric glyphs standing in for
  // Bambu Studio's own toolbar icon artwork -- approximations of shape and
  // grouping, not a pixel-accurate reproduction of its icons.
  var TOOL_ICONS = [
    ['Add primitive', icon('<rect x="4" y="4" width="16" height="16" rx="1.5" stroke="currentColor" stroke-width="1.4"/><path d="M12 8v8M8 12h8" stroke="currentColor" stroke-width="1.4"/>')],
    ['Arrange', icon('<rect x="3" y="3" width="7" height="7" stroke="currentColor" stroke-width="1.3"/><rect x="14" y="3" width="7" height="7" stroke="currentColor" stroke-width="1.3"/><rect x="3" y="14" width="7" height="7" stroke="currentColor" stroke-width="1.3"/><rect x="14" y="14" width="7" height="7" stroke="currentColor" stroke-width="1.3"/>')],
    ['Mirror', icon('<path d="M12 3v18" stroke="currentColor" stroke-width="1.3"/><path d="M5 7l5 5-5 5" stroke="currentColor" stroke-width="1.3" fill="none"/><path d="M19 7l-5 5 5 5" stroke="currentColor" stroke-width="1.3" fill="none"/>')],
    ['Move', icon('<path d="M12 3v18M3 12h18" stroke="currentColor" stroke-width="1.3"/><path d="M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l3 3" stroke="currentColor" stroke-width="1.1"/>')],
    ['Rotate', icon('<path d="M4 12a8 8 0 1 1 2.6 5.9" stroke="currentColor" stroke-width="1.4" fill="none"/><path d="M4 17v-5h5" stroke="currentColor" stroke-width="1.4" fill="none"/>')],
    ['Scale', icon('<path d="M4 20V14M4 20h6" stroke="currentColor" stroke-width="1.4"/><path d="M20 4v6M20 4h-6" stroke="currentColor" stroke-width="1.4"/><path d="M20 4L13 11M4 20l7-7" stroke="currentColor" stroke-width="1.2"/>')],
    ['Place on face', icon('<path d="M12 3l9 5-9 5-9-5 9-5z" stroke="currentColor" stroke-width="1.3" fill="none"/><path d="M3 13l9 5 9-5" stroke="currentColor" stroke-width="1.2" fill="none"/>')],
    ['Text', icon('<path d="M5 6h14M12 6v12" stroke="currentColor" stroke-width="1.5"/>')],
    ['Cut', icon('<path d="M4 20L20 4M9 9L4 4M9 15l-5 5" stroke="currentColor" stroke-width="1.3" fill="none"/><circle cx="7" cy="7" r="1.6" fill="currentColor"/><circle cx="7" cy="17" r="1.6" fill="currentColor"/>')],
    ['Support painting', icon('<circle cx="12" cy="12" r="8" stroke="currentColor" stroke-width="1.3" fill="none"/><path d="M12 7v10M7 12h10" stroke="currentColor" stroke-width="1"/>')],
    ['Seam painting', icon('<path d="M4 4l16 16M4 12h4M16 4v4" stroke="currentColor" stroke-width="1.3"/>')],
    ['Measure', icon('<path d="M4 17L17 4" stroke="currentColor" stroke-width="1.3"/><path d="M6 15l2 2M9 12l2 2M12 9l2 2M15 6l2 2" stroke="currentColor" stroke-width="1.1"/>')]
  ];

  function fieldRow(label, value, unit) {
    return '<div class="fd-sl-field">' +
      '<label>' + label + '</label>' +
      '<span class="fd-sl-field__input"><input type="text" value="' + value + '" aria-label="' + label + '"><em>' + unit + '</em></span>' +
    '</div>';
  }

  function render(body) {
    body.classList.add('fd-sl');
    body.innerHTML =
      '<div class="fd-sl-nav">' +
        '<button type="button" class="fd-sl-nav__home" aria-label="Home" title="Home">' + icon('<path d="M4 11l8-6 8 6M6 10v9h12v-9" stroke="currentColor" stroke-width="1.4" fill="none"/>') + '</button>' +
        '<div class="fd-sl-nav__tabs" role="tablist" aria-label="Slicer sections">' +
          '<button type="button" class="fd-sl-nav__tab is-active" role="tab" aria-selected="true" data-tab="prepare">' +
            icon('<rect x="4" y="4" width="16" height="16" rx="1" stroke="currentColor" stroke-width="1.4" fill="none"/>') + '<span>Prepare</span>' +
          '</button>' +
          INERT_NAVTABS.map(function (t) {
            return '<button type="button" class="fd-sl-nav__tab" role="tab" aria-selected="false" aria-disabled="true" title="Not part of this iteration yet" data-tab="' + t.toLowerCase() + '">' +
              icon('<rect x="4" y="4" width="16" height="16" rx="1" stroke="currentColor" stroke-width="1.2" fill="none"/>') + '<span>' + t + '</span></button>';
          }).join('') +
        '</div>' +
        '<div class="fd-sl-nav__actions">' +
          '<button type="button" class="fd-sl-iconbtn" aria-label="Layout options">' + icon('<rect x="4" y="4" width="7" height="7" stroke="currentColor" stroke-width="1.2"/><rect x="13" y="4" width="7" height="7" stroke="currentColor" stroke-width="1.2"/><rect x="4" y="13" width="7" height="7" stroke="currentColor" stroke-width="1.2"/><rect x="13" y="13" width="7" height="7" stroke="currentColor" stroke-width="1.2"/>') + '</button>' +
          '<button type="button" class="fd-sl-chev" aria-label="More plate options">&#9662;</button>' +
          '<button type="button" class="fd-sl-slice-btn" aria-label="Slice plate">Slice plate</button>' +
          '<button type="button" class="fd-sl-chev" aria-label="More slice options">&#9662;</button>' +
          '<button type="button" class="fd-sl-print-btn" aria-disabled="true" aria-label="Print plate (unavailable)">Print plate</button>' +
        '</div>' +
      '</div>' +

      '<div class="fd-sl-toolbar" role="toolbar" aria-label="Object tools">' +
        TOOL_ICONS.map(function (t, i) {
          return (i === 2 || i === 6 || i === 9 ? '<span class="fd-sl-toolbar__sep" aria-hidden="true"></span>' : '') +
            '<button type="button" class="fd-sl-toolbar__btn" aria-label="' + t[0] + '" title="' + t[0] + '">' + t[1] + '</button>';
        }).join('') +
      '</div>' +

      '<div class="fd-sl-main">' +
        '<aside class="fd-sl-sidebar" aria-label="Print settings">' +
          '<button type="button" class="fd-sl-collapse" aria-label="Collapse sidebar">&laquo;</button>' +
          '<div class="fd-sl-sidebar__scroll">' +

            '<div class="fd-sl-section">' +
              '<div class="fd-sl-section__head"><span>Printer</span><button type="button" class="fd-sl-iconbtn fd-sl-iconbtn--sm" aria-label="Printer settings">' + icon('<circle cx="12" cy="12" r="2.4" stroke="currentColor" stroke-width="1.2"/><path d="M12 3v2.4M12 18.6V21M21 12h-2.4M5.4 12H3M18 6l-1.7 1.7M7.7 16.3 6 18M18 18l-1.7-1.7M7.7 7.7 6 6" stroke="currentColor" stroke-width="1.1"/>') + '</button></div>' +
              '<div class="fd-sl-printerrow">' +
                '<button type="button" class="fd-sl-printercard" id="fdPrinterCard">' +
                  '<span class="fd-sl-printercard__icon">' + icon('<rect x="4" y="5" width="16" height="14" rx="1" stroke="currentColor" stroke-width="1.3" fill="none"/><path d="M8 9h8M8 13h5" stroke="currentColor" stroke-width="1.1"/>') + '</span>' +
                  '<span class="fd-sl-printercard__label">' + PRINTERS[0] + '</span>' +
                  '<span class="fd-sl-printercard__chev">&#9662;</span>' +
                '</button>' +
                '<div class="fd-sl-platecard" aria-hidden="true">' +
                  '<span class="fd-sl-platecard__icon">' + icon('<rect x="4" y="4" width="16" height="16" rx="1" stroke="currentColor" stroke-width="1.2" fill="none"/>') + '</span>' +
                  '<span class="fd-sl-platecard__label">Textured&hellip;</span>' +
                '</div>' +
                '<button type="button" class="fd-sl-syncbtn">' + icon('<path d="M4 12a8 8 0 0 1 14-5.3M20 12a8 8 0 0 1-14 5.3" stroke="currentColor" stroke-width="1.3" fill="none"/><path d="M18 3v4h-4M6 21v-4h4" stroke="currentColor" stroke-width="1.3"/>') + '<span>Sync info</span></button>' +
              '</div>' +
              '<div id="fdPrinterMenu" class="fd-sl-menu" hidden role="menu" aria-label="Choose printer">' +
                PRINTERS.map(function (p) { return '<button type="button" role="menuitemradio" class="fd-sl-menu__item">' + p + '</button>'; }).join('') +
              '</div>' +
            '</div>' +

            '<div class="fd-sl-section fd-sl-section--tight">' +
              '<div class="fd-sl-label">Nozzle</div>' +
              '<div class="fd-sl-inline">' +
                '<span class="fd-sl-inline__lbl">Diameter</span><span class="fd-sl-select">0.4 &#9662;</span>' +
                '<span class="fd-sl-inline__lbl">Flow</span><span class="fd-sl-select">Standard &#9662;</span>' +
              '</div>' +
            '</div>' +

            '<div class="fd-sl-section">' +
              '<div class="fd-sl-section__head"><span>Project Filaments</span><button type="button" class="fd-sl-iconbtn fd-sl-iconbtn--sm" aria-label="Edit filaments">' + icon('<path d="M4 20l1-4 11-11 3 3-11 11-4 1z" stroke="currentColor" stroke-width="1.2" fill="none"/>') + '</button></div>' +
              '<div class="fd-sl-filamentrow">' +
                '<span class="fd-sl-label">Filament</span>' +
                '<button type="button" class="fd-sl-iconbtn fd-sl-iconbtn--sm" aria-label="Add filament">+</button>' +
                '<button type="button" class="fd-sl-iconbtn fd-sl-iconbtn--sm" aria-label="Remove filament">&minus;</button>' +
              '</div>' +
              '<div class="fd-sl-swatchrow">' +
                '<span class="fd-sl-swatch" style="--sw:#1a1a1a">1</span>' +
                '<span class="fd-sl-select fd-sl-select--grow">' + PROJECT.material + ' &#9662;</span>' +
              '</div>' +
            '</div>' +

            '<div class="fd-sl-section fd-sl-section--tight">' +
              '<div class="fd-sl-processrow">' +
                '<span class="fd-sl-label">Process</span>' +
                '<span class="fd-sl-pill is-active">Global</span><span class="fd-sl-pill">Objects</span>' +
                '<span class="fd-sl-toggle"><span class="fd-sl-switch is-on"></span>Advanced</span>' +
              '</div>' +
              '<div class="fd-sl-preset"><span>0.20mm Standard @BBL A1</span><button type="button" aria-label="Save preset">&#128190;</button><button type="button" aria-label="Search presets">&#128269;</button></div>' +
              '<div class="fd-sl-subtabs" role="tablist" aria-label="Parameter groups">' +
                '<button type="button" class="fd-sl-subtab is-active" role="tab" aria-selected="true">Quality</button>' +
                INERT_SUBTABS.map(function (t) { return '<button type="button" class="fd-sl-subtab" role="tab" aria-selected="false" aria-disabled="true" title="Not part of this iteration yet">' + t + '</button>'; }).join('') +
              '</div>' +
            '</div>' +

            '<div class="fd-sl-params">' +
              QUALITY_GROUPS.map(function (g) {
                var out = '<div class="fd-sl-group"><h3>' + g.title + '</h3>';
                out += g.rows.map(function (r) { return fieldRow(r[0], r[1], r[2]); }).join('');
                if (g.select) out += '<div class="fd-sl-field"><label>' + g.select[0] + '</label><span class="fd-sl-select">' + g.select[1] + ' &#9662;</span></div>';
                if (g.check) out += '<label class="fd-sl-check"><input type="checkbox">' + g.check + '</label>';
                out += '</div>';
                return out;
              }).join('') +
            '</div>' +
          '</div>' +
        '</aside>' +

        '<div class="fd-sl-viewport" aria-label="Build plate viewport">' +
          '<div class="fd-sl-plate">' +
            '<div class="fd-sl-plate__clip" aria-hidden="true"></div>' +
            '<div class="fd-sl-plate__label">Bambu Textured PEI Plate</div>' +
            '<a class="fd-sl-object" href="' + PROJECT.href + '" aria-label="Open the Majin Buu process page">' +
              '<img src="' + PROJECT.image + '" alt="">' +
              '<span class="fd-sl-object__tag">' + PROJECT.file + '</span>' +
            '</a>' +
            '<div class="fd-sl-axis" aria-hidden="true">' +
              '<span class="fd-sl-axis__x"></span><span class="fd-sl-axis__y"></span><span class="fd-sl-axis__z"></span>' +
            '</div>' +
            '<span class="fd-sl-plate__num">01</span>' +
          '</div>' +

          '<div class="fd-sl-viewstrip" aria-hidden="true">' +
            '<button type="button">' + icon('<rect x="3" y="3" width="8" height="8" stroke="currentColor" stroke-width="1.2"/><rect x="13" y="3" width="8" height="8" stroke="currentColor" stroke-width="1.2"/><rect x="3" y="13" width="8" height="8" stroke="currentColor" stroke-width="1.2"/><rect x="13" y="13" width="8" height="8" stroke="currentColor" stroke-width="1.2"/>') + '</button>' +
            '<button type="button">' + icon('<rect x="4" y="4" width="16" height="12" rx="1" stroke="currentColor" stroke-width="1.2" fill="none"/><circle cx="8.5" cy="9" r="1.3" fill="currentColor"/><path d="M4 15l5-4 4 3 3-2 4 3" stroke="currentColor" stroke-width="1.1" fill="none"/>') + '</button>' +
            '<button type="button">' + icon('<path d="M4 6h16M4 12h16M4 18h10" stroke="currentColor" stroke-width="1.3"/>') + '</button>' +
            '<button type="button">' + icon('<rect x="5" y="4" width="14" height="16" rx="1.5" stroke="currentColor" stroke-width="1.3" fill="none"/><path d="M9 4v4h6V4" stroke="currentColor" stroke-width="1.1"/>') + '</button>' +
            '<button type="button">' + icon('<path d="M2 12s4-6 10-6 10 6 10 6-4 6-10 6-10-6-10-6z" stroke="currentColor" stroke-width="1.2" fill="none"/><circle cx="12" cy="12" r="2.4" stroke="currentColor" stroke-width="1.2"/>') + '</button>' +
          '</div>' +

          '<div class="fd-sl-bottombar">' +
            '<span class="fd-sl-bottombar__icon">' + icon('<rect x="4" y="4" width="16" height="16" rx="1" stroke="currentColor" stroke-width="1.2" fill="none"/>') + '</span>' +
            '<span class="fd-sl-bottombar__icon">' + icon('<circle cx="12" cy="12" r="8" stroke="currentColor" stroke-width="1.2" fill="none"/>') + '</span>' +
            '<span class="fd-sl-bottombar__text">PLA / ABS / PETG</span>' +
            '<span class="fd-sl-bottombar__warn">&#9650; HOT SURFACE</span>' +
            '<span class="fd-sl-bottombar__icon" style="margin-left:auto">' + icon('<rect x="4" y="9" width="16" height="3" stroke="currentColor" stroke-width="1" fill="none"/>') + '</span>' +
            '<span class="fd-sl-bottombar__icon">' + icon('<rect x="6" y="6" width="12" height="12" stroke="currentColor" stroke-width="1" fill="none"/>') + '</span>' +
            '<span class="fd-sl-bottombar__icon">' + icon('<path d="M4 12l8-8 8 8-8 8z" stroke="currentColor" stroke-width="1" fill="none"/>') + '</span>' +
          '</div>' +

          '<div class="fd-sl-viewcube" aria-hidden="true">' +
            '<div class="fd-sl-viewcube__face">Top</div>' +
            '<div class="fd-sl-viewcube__face fd-sl-viewcube__face--front">Front</div>' +
            '<button type="button" class="fd-sl-viewcube__settings" aria-label="View options">' + icon('<circle cx="12" cy="12" r="2.4" stroke="currentColor" stroke-width="1.2"/><path d="M12 3v2.4M12 18.6V21M21 12h-2.4M5.4 12H3M18 6l-1.7 1.7M7.7 16.3 6 18M18 18l-1.7-1.7M7.7 7.7 6 6" stroke="currentColor" stroke-width="1.1"/>') + '</button>' +
          '</div>' +
        '</div>' +
      '</div>';

    // ---- wiring: present-but-inert affordances only; no invented
    // functionality beyond showing/hiding what the reference itself
    // already shows (menus open/close, tabs switch which group is
    // marked active). Nothing here simulates slicing. ----
    var printerCard = body.querySelector('#fdPrinterCard');
    var printerMenu = body.querySelector('#fdPrinterMenu');
    printerCard.addEventListener('click', function () {
      var open = !printerMenu.hidden;
      printerMenu.hidden = open;
      printerCard.setAttribute('aria-expanded', String(!open));
    });
    printerMenu.querySelectorAll('.fd-sl-menu__item').forEach(function (btn) {
      btn.addEventListener('click', function () {
        printerCard.querySelector('.fd-sl-printercard__label').textContent = btn.textContent;
        printerMenu.hidden = true;
        printerCard.setAttribute('aria-expanded', 'false');
      });
    });

    body.querySelectorAll('.fd-sl-nav__tab[aria-disabled], .fd-sl-subtab[aria-disabled]').forEach(function (btn) {
      btn.addEventListener('click', function (e) { e.preventDefault(); });
    });
  }

  global.FabSlicerApp = {
    id: 'slicer',
    title: 'majin_buu.3mf — Slicer',
    shortTitle: 'Slicer',
    width: 1180,
    height: 760,
    minWidth: 760,
    minHeight: 480,
    openMaximized: true,
    render: render
  };
})(window);
