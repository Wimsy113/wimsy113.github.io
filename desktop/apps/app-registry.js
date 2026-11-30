/* =====================================================================
   APP REGISTRY
   Every desktop app/shortcut is registered here: its icon, its window
   defaults, and a render(bodyEl, winRecord) function that fills a
   window's body the first time it opens. Nothing here duplicates a
   case study -- apps that point at existing pages just link to them.
   ===================================================================== */
(function (global) {
  'use strict';

  function svg(inner, viewBox) {
    return '<svg viewBox="' + (viewBox || '0 0 32 32') + '" fill="none" xmlns="http://www.w3.org/2000/svg">' + inner + '</svg>';
  }

  // A small, consistent icon language: a beveled metal tile shape with a
  // green-lit motif inside, rather than a flat glyph library.
  var ICONS = {
    explorer: svg('<path d="M4 10l3-4h9l2 3h10v15a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V10z" fill="url(#g1)" stroke="#102008" stroke-width="1"/><path d="M4 10h24v3H4z" fill="#79B92C" fill-opacity=".35"/><defs><linearGradient id="g1" x1="0" y1="0" x2="32" y2="32"><stop stop-color="#D5DCD6"/><stop offset=".5" stop-color="#454B46"/><stop offset="1" stop-color="#171A17"/></linearGradient></defs>'),
    folder: svg('<path d="M4 9l2-3h8l2 3h12v16a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V9z" fill="url(#g2)"/><rect x="4" y="9" width="24" height="3" fill="#386B13" fill-opacity=".5"/><defs><linearGradient id="g2" x1="0" y1="0" x2="28" y2="26"><stop stop-color="#929B94"/><stop offset="1" stop-color="#20231f"/></linearGradient></defs>'),
    art: svg('<circle cx="16" cy="16" r="12" fill="url(#g3)"/><path d="M10 18c2-6 10-9 13-5-1 4-7 7-13 5z" fill="#050505" fill-opacity=".55"/><circle cx="12" cy="13" r="1.6" fill="#B5E65B"/><defs><radialGradient id="g3"><stop stop-color="#D5DCD6"/><stop offset=".6" stop-color="#454B46"/><stop offset="1" stop-color="#171A17"/></radialGradient></defs>'),
    fab: svg('<path d="M16 3l12 7v12l-12 7-12-7V10z" fill="url(#g4)"/><path d="M16 3v24M4 10l12 7 12-7" stroke="#050505" stroke-opacity=".5"/><circle cx="16" cy="16" r="3" fill="#79B92C"/><defs><linearGradient id="g4" x1="0" y1="0" x2="32" y2="32"><stop stop-color="#D5DCD6"/><stop offset="1" stop-color="#20231f"/></linearGradient></defs>'),
    person: svg('<rect x="5" y="4" width="22" height="24" rx="1" fill="url(#g5)"/><circle cx="16" cy="12" r="4" fill="#050505" fill-opacity=".6"/><path d="M9 23c1.5-4 5-5 7-5s5.5 1 7 5" stroke="#79B92C" stroke-width="1.4" fill="none"/><defs><linearGradient id="g5" x1="0" y1="0" x2="27" y2="28"><stop stop-color="#929B94"/><stop offset="1" stop-color="#171A17"/></linearGradient></defs>'),
    doc: svg('<path d="M8 3h11l5 5v21H8z" fill="url(#g6)"/><path d="M19 3v5h5" fill="#050505" fill-opacity=".5"/><path d="M11 16h10M11 20h10M11 24h6" stroke="#B5E65B" stroke-width="1.1"/><defs><linearGradient id="g6" x1="0" y1="0" x2="24" y2="29"><stop stop-color="#D5DCD6"/><stop offset="1" stop-color="#454B46"/></linearGradient></defs>'),
    music: svg('<rect x="3" y="7" width="26" height="18" rx="1" fill="url(#g7)"/><circle cx="10" cy="16" r="4" fill="#050505"/><circle cx="10" cy="16" r="1.4" fill="#79B92C"/><rect x="17" y="11" width="9" height="3" fill="#B5E65B" fill-opacity=".8"/><rect x="17" y="16" width="7" height="2" fill="#386B13"/><rect x="17" y="19" width="9" height="2" fill="#386B13"/><defs><linearGradient id="g7" x1="0" y1="0" x2="29" y2="25"><stop stop-color="#929B94"/><stop offset="1" stop-color="#171A17"/></linearGradient></defs>'),
    disk: svg('<rect x="5" y="4" width="22" height="24" fill="url(#g8)"/><rect x="9" y="4" width="11" height="9" fill="#171A17"/><rect x="11" y="6" width="7" height="5" fill="#050505"/><rect x="8" y="18" width="16" height="8" fill="#050505" fill-opacity=".5"/><circle cx="22" cy="22" r="1.3" fill="#79B92C"/><defs><linearGradient id="g8" x1="0" y1="0" x2="27" y2="28"><stop stop-color="#D5DCD6"/><stop offset="1" stop-color="#454B46"/></linearGradient></defs>'),
    bin: svg('<path d="M9 9h14l-1.4 18a2 2 0 0 1-2 1.8H12.4a2 2 0 0 1-2-1.8L9 9z" fill="url(#g9)"/><path d="M7 9h18l-1 3H8z" fill="#454B46"/><path d="M13 5h6l1 2H12z" fill="#929B94"/><path d="M13 13v11M16 13v11M19 13v11" stroke="#050505" stroke-opacity=".6"/><defs><linearGradient id="g9" x1="0" y1="0" x2="23" y2="28"><stop stop-color="#929B94"/><stop offset="1" stop-color="#20231f"/></linearGradient></defs>'),
    classic: svg('<path d="M16 4l11 9v15H5V13z" fill="url(#g10)"/><path d="M12 28v-9h8v9" fill="#050505" fill-opacity=".55"/><path d="M16 4l11 9-2 2-9-7-9 7-2-2z" fill="#D5DCD6"/><defs><linearGradient id="g10" x1="0" y1="0" x2="27" y2="28"><stop stop-color="#929B94"/><stop offset="1" stop-color="#171A17"/></linearGradient></defs>')
  };

  function iconOf(name) { return ICONS[name] || ICONS.doc; }

  function caseRow(href, title, meta) {
    return '<li><a href="' + href + '">' + title + (meta ? '<span class="d-app__meta">' + meta + '</span>' : '') + '</a></li>';
  }

  var APPS = [
    {
      id: 'explorer', title: 'File Explorer', icon: 'explorer', width: 560, height: 420,
      render: function (el) {
        el.innerHTML =
          '<div class="d-app">' +
            '<h3>/ root</h3>' +
            '<p>Everything on this machine, one level down.</p>' +
            '<ul class="d-app__list">' +
              '<li><button type="button" data-open="ux">' + iconOf('folder') + ' UX Projects</button></li>' +
              '<li><button type="button" data-open="artwork">' + iconOf('art') + ' Artwork</button></li>' +
              '<li><button type="button" data-open="fabrication">' + iconOf('fab') + ' Fabrication</button></li>' +
              '<li><button type="button" data-open="about">' + iconOf('person') + ' About Me</button></li>' +
              '<li><button type="button" data-open="resume">' + iconOf('doc') + ' Resume.txt</button></li>' +
              '<li><button type="button" data-open="disk">' + iconOf('disk') + ' Unknown Disk</button></li>' +
              '<li><button type="button" data-open="bin">' + iconOf('bin') + ' Recycle Bin</button></li>' +
            '</ul>' +
          '</div>';
        el.querySelectorAll('[data-open]').forEach(function (b) {
          b.addEventListener('click', function () { global.Desktop.openApp(b.getAttribute('data-open')); });
        });
      }
    },
    {
      id: 'ux', title: 'UX Projects', icon: 'folder', width: 540, height: 420,
      render: function (el) {
        el.innerHTML =
          '<div class="d-app">' +
            '<h3>UX Projects</h3>' +
            '<p>Public case studies, unchanged -- this just opens the real page.</p>' +
            '<ul class="d-app__list">' +
              caseRow('../work/hazadapt-resiliencepoint.html', 'ResiliencePoint', 'HazAdapt · 2023\u20132024') +
              caseRow('../work/hazadapt.html', 'HazAdapt', 'LoCo & Prep Checks · 2022\u2013present') +
              caseRow('../work/true-link.html', 'True Link Financial', 'Financial UX · 2020\u20132021') +
              caseRow('../work/welldone-monitoring.html', 'WellDone', 'Monitoring · 2022') +
            '</ul>' +
          '</div>';
      }
    },
    {
      id: 'artwork', title: 'Artwork', icon: 'art', width: 480, height: 320,
      render: function (el) {
        el.innerHTML =
          '<div class="d-app">' +
            '<h3>Artwork</h3>' +
            '<p>Illustration, character work and digital pieces -- the real gallery lives on the classic site\'s Workbench.</p>' +
            '<p><a class="d-btn" href="../art.html">Open the gallery &rarr;</a></p>' +
          '</div>';
      }
    },
    {
      id: 'fabrication', title: 'Fabrication', icon: 'fab', width: 480, height: 320,
      render: function (el) {
        el.innerHTML =
          '<div class="d-app">' +
            '<h3>Fabrication</h3>' +
            '<p>3D printing, sculpture and physical builds, cataloged in the Workbench\'s drawers.</p>' +
            '<p><a class="d-btn" href="../art.html#drawers-h">Open the drawers &rarr;</a></p>' +
          '</div>';
      }
    },
    {
      id: 'about', title: 'About Me', icon: 'person', width: 460, height: 340,
      render: function (el) {
        el.innerHTML =
          '<div class="d-app">' +
            '<h3>About Me</h3>' +
            '<p>"I\u2019ve worked across UX design, software development, and IT, and somewhere in between all of that, I\u2019ve spent a ridiculous amount of time making art, experimenting with 3D printing, building things, and figuring out how stuff works."</p>' +
            '<ul class="d-app__list">' +
              '<li><span class="d-app__meta" style="padding:8px 12px">3D printing · ~8 yrs</span></li>' +
              '<li><span class="d-app__meta" style="padding:8px 12px">Resin &amp; FDM</span></li>' +
              '<li><span class="d-app__meta" style="padding:8px 12px">Cosplay &amp; art props</span></li>' +
              '<li><span class="d-app__meta" style="padding:8px 12px">Illustration &amp; digital art</span></li>' +
            '</ul>' +
            '<p><a class="d-btn" href="../about.html">Read the full page &rarr;</a></p>' +
          '</div>';
      }
    },
    {
      id: 'resume', title: 'Resume.txt', icon: 'doc', width: 520, height: 420,
      render: function (el) {
        el.innerHTML =
          '<div class="d-app">' +
            '<pre class="d-app__lcd" style="white-space:pre-wrap;line-height:1.7">' +
'KRYSTYNA EWING -- UX DESIGNER / CREATIVE TECHNOLOGIST\n\n' +
'HAZADAPT -- Lead UX Designer\n2022\u2013Present \u00b7 Remote\n\n' +
'PENTAGON FEDERAL CREDIT UNION -- Creative Technologist\nJan\u2013Oct 2023 \u00b7 Remote \u00b7 overlaps HazAdapt\n\n' +
'TRUE LINK FINANCIAL -- UX Designer\nJan 2020\u2013Feb 2021 \u00b7 Remote\n\n' +
'JPMORGAN CHASE -- UX Designer\nFive months \u00b7 Legal &amp; Regulatory Operations' +
            '</pre>' +
            '<p><a class="d-btn" href="../files/Krystyna-Ewing-Resume.pdf" download="Krystyna-Ewing-Resume.pdf">&darr; Download PDF</a> &nbsp; <a class="d-btn" href="../resume.html">Open full r\u00e9sum\u00e9 &rarr;</a></p>' +
          '</div>';
      }
    },
    {
      id: 'music', title: 'Music Player', icon: 'music', width: 360, height: 460, minWidth: 320, minHeight: 420,
      render: function (el, record) { global.DesktopMusicPlayer.mount(el, record); }
    },
    {
      id: 'disk', title: 'Unknown Disk', icon: 'disk', width: 420, height: 280,
      render: function (el) {
        el.innerHTML =
          '<div class="d-app">' +
            '<h3>A:\\&gt;</h3>' +
            '<p class="d-app__lcd">UNREADABLE SECTORS DETECTED<br>SOME DATA MAY NOT BE RECOVERABLE</p>' +
            '<p>Reserved for things that aren\u2019t meant to be easy to find. If something\u2019s hidden on the classic site, it stays exactly as hidden here.</p>' +
            '<p><a href="../art.html" style="font-size:12px;opacity:.6">&#9888;</a></p>' +
          '</div>';
      }
    },
    {
      id: 'bin', title: 'Recycle Bin', icon: 'bin', width: 420, height: 260,
      render: function (el) {
        el.innerHTML =
          '<div class="d-app">' +
            '<h3>Recycle Bin</h3>' +
            '<p>Empty. Nothing real has been thrown away \u2014 abandoned concepts and experiments will land here as they happen, never anything that currently exists elsewhere on the site.</p>' +
          '</div>';
      }
    }
  ];

  global.DesktopApps = {
    all: APPS,
    byId: function (id) { return APPS.filter(function (a) { return a.id === id; })[0]; },
    iconOf: iconOf
  };
})(window);
