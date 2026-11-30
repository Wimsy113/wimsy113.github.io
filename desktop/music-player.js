/* =====================================================================
   MUSIC PLAYER
   A singleton: the <audio> element and the Web Audio graph are created
   once and live outside any window's DOM, so playback survives the
   Music Player window being closed, minimized or never opened again.
   mount() just (re)builds the visible chrome and reattaches it to the
   persistent engine underneath.

   No track ships with this build. Visitors (or the site owner, while
   testing) can load their own local audio file through the file
   picker; nothing plays until Play is pressed.
   ===================================================================== */
(function (global) {
  'use strict';

  var EQ_BANDS = [60, 170, 350, 1000, 3500, 10000];
  var engine = null;

  function Engine() {
    this.audio = new Audio();
    this.audio.preload = 'metadata';
    this.playlist = []; // { name, url }
    this.index = -1;
    this.repeat = 'none'; // none | one | all
    this.shuffle = false;
    this.ctx = null;
    this.analyser = null;
    this.filters = [];
    this.listeners = []; // UI instances to notify of state changes

    var self = this;
    this.audio.addEventListener('ended', function () { self._onEnded(); });
    this.audio.addEventListener('play', function () { self._notify(); });
    this.audio.addEventListener('pause', function () { self._notify(); });
    this.audio.addEventListener('timeupdate', function () { self._notify('time'); });
    this.audio.addEventListener('loadedmetadata', function () { self._notify(); });
  }

  Engine.prototype._ensureGraph = function () {
    if (this.ctx) return;
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
      var src = this.ctx.createMediaElementSource(this.audio);
      var node = src;
      this.filters = EQ_BANDS.map(function (freq) {
        var f = this.ctx.createBiquadFilter();
        f.type = 'peaking'; f.frequency.value = freq; f.Q.value = 1; f.gain.value = 0;
        return f;
      }, this);
      this.filters.forEach(function (f) { node.connect(f); node = f; });
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 128;
      node.connect(this.analyser);
      this.analyser.connect(this.ctx.destination);
    } catch (e) { this.ctx = null; }
  };

  Engine.prototype._notify = function (reason) {
    this.listeners.forEach(function (fn) { try { fn(reason); } catch (e) {} });
  };

  Engine.prototype._onEnded = function () {
    if (this.repeat === 'one') { this.audio.currentTime = 0; this.audio.play(); return; }
    this.next(true);
  };

  Engine.prototype.load = function (files) {
    var self = this;
    var items = Array.prototype.map.call(files, function (f) {
      return { name: f.name.replace(/\.[^.]+$/, ''), url: URL.createObjectURL(f) };
    });
    var wasEmpty = this.playlist.length === 0;
    this.playlist = this.playlist.concat(items);
    if (wasEmpty && this.playlist.length) this.index = 0, this._loadCurrent(false);
    this._notify('playlist');
  };

  Engine.prototype._loadCurrent = function (autoplay) {
    var track = this.playlist[this.index];
    if (!track) return;
    this.audio.src = track.url;
    if (autoplay) this.play();
    this._notify('track');
  };

  Engine.prototype.play = function () {
    if (this.index < 0 && this.playlist.length) this.index = 0, this._loadCurrent(false);
    if (!this.audio.src) return;
    this._ensureGraph();
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
    this.audio.play().catch(function () {});
  };
  Engine.prototype.pause = function () { this.audio.pause(); };
  Engine.prototype.toggle = function () { if (this.audio.paused) this.play(); else this.pause(); };
  Engine.prototype.stop = function () { this.audio.pause(); this.audio.currentTime = 0; this._notify(); };
  Engine.prototype.seekTo = function (t) { if (isFinite(t)) this.audio.currentTime = t; };
  Engine.prototype.setVolume = function (v) { this.audio.volume = Math.max(0, Math.min(1, v)); this._notify('volume'); };
  Engine.prototype.toggleMute = function () { this.audio.muted = !this.audio.muted; this._notify('volume'); };
  Engine.prototype.setGain = function (i, db) { if (this.filters[i]) this.filters[i].gain.value = db; };

  Engine.prototype._nextIndex = function (dir) {
    if (!this.playlist.length) return -1;
    if (this.shuffle) return Math.floor(Math.random() * this.playlist.length);
    var n = this.index + dir;
    if (n >= this.playlist.length) return this.repeat === 'all' ? 0 : -1;
    if (n < 0) return this.playlist.length - 1;
    return n;
  };
  Engine.prototype.next = function (autoplay) {
    var n = this._nextIndex(1);
    if (n === -1) { this.stop(); return; }
    this.index = n; this._loadCurrent(autoplay !== false);
  };
  Engine.prototype.prev = function () {
    var n = this._nextIndex(-1);
    if (n === -1) return;
    this.index = n; this._loadCurrent(!this.audio.paused);
  };
  Engine.prototype.playIndex = function (i) { this.index = i; this._loadCurrent(true); };

  function fmtTime(s) {
    if (!isFinite(s) || s < 0) s = 0;
    var m = Math.floor(s / 60), sec = Math.floor(s % 60);
    return m + ':' + (sec < 10 ? '0' : '') + sec;
  }

  function mount(el, record) {
    if (!engine) engine = new Engine();
    var e = engine;

    el.innerHTML =
      '<div class="d-mp">' +
        '<div class="d-mp__shell">' +
          '<div class="d-mp__lcd">' +
            '<canvas class="d-mp__spectrum" width="260" height="44" aria-hidden="true"></canvas>' +
            '<div class="d-mp__track" id="mpTrack">NO TRACK LOADED</div>' +
            '<div class="d-mp__time"><span id="mpElapsed">0:00</span><span id="mpDuration">0:00</span></div>' +
          '</div>' +
          '<input type="range" id="mpSeek" class="d-mp__seek" min="0" max="1000" value="0" aria-label="Seek">' +
          '<div class="d-mp__transport">' +
            '<button type="button" data-act="prev" aria-label="Previous track">&#9664;&#9664;</button>' +
            '<button type="button" data-act="toggle" aria-label="Play">&#9654;</button>' +
            '<button type="button" data-act="stop" aria-label="Stop">&#9632;</button>' +
            '<button type="button" data-act="next" aria-label="Next track">&#9654;&#9654;</button>' +
            '<button type="button" data-act="shuffle" aria-label="Shuffle" aria-pressed="false">&#8644;</button>' +
            '<button type="button" data-act="repeat" aria-label="Repeat" data-mode="none">&#8635;</button>' +
          '</div>' +
          '<div class="d-mp__volrow">' +
            '<button type="button" data-act="mute" aria-label="Mute">&#128266;</button>' +
            '<input type="range" id="mpVolume" min="0" max="100" value="80" aria-label="Volume">' +
            '<label class="d-mp__load"><input type="file" id="mpFile" accept="audio/*" multiple hidden>Load&hellip;</label>' +
          '</div>' +
        '</div>' +
        '<details class="d-mp__eq"><summary>Equalizer</summary><div class="d-mp__eqbands" id="mpEq"></div></details>' +
        '<details class="d-mp__pl" open><summary>Playlist</summary><ul class="d-app__list" id="mpPlaylist"></ul></details>' +
      '</div>';

    var $ = function (s) { return el.querySelector(s); };
    var canvas = $('.d-mp__spectrum'), ctx2d = canvas.getContext('2d');
    var eqWrap = $('#mpEq');
    EQ_BANDS.forEach(function (freq, i) {
      var row = document.createElement('label');
      row.className = 'd-mp__eqband';
      row.innerHTML = '<input type="range" min="-12" max="12" value="0" step="1" data-band="' + i + '" aria-label="' + freq + ' Hz"><span>' + (freq >= 1000 ? (freq / 1000) + 'k' : freq) + '</span>';
      eqWrap.appendChild(row);
      row.querySelector('input').addEventListener('input', function (ev) { e.setGain(i, parseFloat(ev.target.value)); });
    });

    el.querySelector('[data-act="toggle"]').addEventListener('click', function () { e.toggle(); });
    el.querySelector('[data-act="stop"]').addEventListener('click', function () { e.stop(); });
    el.querySelector('[data-act="prev"]').addEventListener('click', function () { e.prev(); });
    el.querySelector('[data-act="next"]').addEventListener('click', function () { e.next(); });
    el.querySelector('[data-act="mute"]').addEventListener('click', function () { e.toggleMute(); });
    var shuffleBtn = el.querySelector('[data-act="shuffle"]');
    shuffleBtn.addEventListener('click', function () {
      e.shuffle = !e.shuffle; shuffleBtn.setAttribute('aria-pressed', String(e.shuffle)); shuffleBtn.classList.toggle('is-on', e.shuffle);
    });
    var repeatBtn = el.querySelector('[data-act="repeat"]');
    repeatBtn.addEventListener('click', function () {
      var modes = ['none', 'all', 'one'];
      e.repeat = modes[(modes.indexOf(e.repeat) + 1) % modes.length];
      repeatBtn.setAttribute('data-mode', e.repeat); repeatBtn.classList.toggle('is-on', e.repeat !== 'none');
    });

    var seek = $('#mpSeek'), seeking = false;
    seek.addEventListener('pointerdown', function () { seeking = true; });
    seek.addEventListener('pointerup', function () { seeking = false; });
    seek.addEventListener('input', function () {
      var d = e.audio.duration;
      if (isFinite(d)) e.seekTo((seek.value / 1000) * d);
    });

    var vol = $('#mpVolume');
    vol.value = String(Math.round((e.audio.volume || .8) * 100));
    vol.addEventListener('input', function () { e.setVolume(vol.value / 100); });

    $('#mpFile').addEventListener('change', function (ev) {
      if (ev.target.files && ev.target.files.length) e.load(ev.target.files);
      ev.target.value = '';
    });

    function renderPlaylist() {
      var ul = $('#mpPlaylist');
      if (!e.playlist.length) { ul.innerHTML = '<li><span class="d-app__meta" style="padding:8px 12px">No tracks loaded yet.</span></li>'; return; }
      ul.innerHTML = e.playlist.map(function (t, i) {
        return '<li><button type="button" data-i="' + i + '"' + (i === e.index ? ' aria-current="true" style="color:var(--d-accent-hi)"' : '') + '>' + t.name + '</button></li>';
      }).join('');
      ul.querySelectorAll('[data-i]').forEach(function (b) {
        b.addEventListener('click', function () { e.playIndex(parseInt(b.getAttribute('data-i'), 10)); });
      });
    }

    var rafId = null;
    function drawSpectrum() {
      rafId = requestAnimationFrame(drawSpectrum);
      var w = canvas.width, h = canvas.height;
      ctx2d.clearRect(0, 0, w, h);
      if (!e.analyser) return;
      var data = new Uint8Array(e.analyser.frequencyBinCount);
      e.analyser.getByteFrequencyData(data);
      var barW = w / data.length;
      for (var i = 0; i < data.length; i++) {
        var v = data[i] / 255;
        ctx2d.fillStyle = i % 4 === 0 ? '#B5E65B' : '#79B92C';
        ctx2d.fillRect(i * barW, h - v * h, Math.max(1, barW - 1), v * h);
      }
    }
    drawSpectrum();

    function render(reason) {
      $('#mpTrack').textContent = e.playlist[e.index] ? e.playlist[e.index].name : 'NO TRACK LOADED';
      el.querySelector('[data-act="toggle"]').innerHTML = e.audio.paused ? '&#9654;' : '&#10073;&#10073;';
      el.querySelector('[data-act="toggle"]').setAttribute('aria-label', e.audio.paused ? 'Play' : 'Pause');
      $('#mpElapsed').textContent = fmtTime(e.audio.currentTime);
      $('#mpDuration').textContent = fmtTime(e.audio.duration);
      if (!seeking && isFinite(e.audio.duration) && e.audio.duration > 0) {
        seek.value = String((e.audio.currentTime / e.audio.duration) * 1000);
      }
      var indicator = document.getElementById('dMusicIndicator');
      if (indicator) { indicator.hidden = e.audio.paused && !e.audio.src; indicator.dataset.playing = String(!e.audio.paused); }
      if (reason === 'playlist' || reason === 'track') renderPlaylist();
    }
    e.listeners.push(render);
    render();
    renderPlaylist();

    record.onClose = function () {
      cancelAnimationFrame(rafId);
      e.listeners = e.listeners.filter(function (fn) { return fn !== render; });
    };
  }

  global.DesktopMusicPlayer = { mount: mount };
})(window);
