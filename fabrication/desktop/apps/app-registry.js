/* =====================================================================
   FABRICATION DESKTOP — APP REGISTRY
   Every dock-launchable app is listed here. Only the Slicer exists for
   this iteration; the array exists so later apps (illustration,
   entomology & oddities, experimental fabrication/electronics, artwork
   & photography, project files) can be added without touching the
   desktop shell, dock, or window manager.
   ===================================================================== */
(function (global) {
  'use strict';

  var APPS = [
    global.FabSlicerApp
  ];

  global.FabDesktopApps = {
    all: APPS,
    byId: function (id) { return APPS.filter(function (a) { return a.id === id; })[0]; }
  };
})(window);
