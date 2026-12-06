(function () {
  'use strict';
  var CFG = { grid: { enabled: true, cell: 20, majorEvery: 5, colorMinor: 'rgba(10,132,255,0.06)', colorMajor: 'rgba(10,132,255,0.12)', colorCross: 'rgba(10,132,255,0.15)' }, corners: { enabled: true, version: true, timezone: true, status: true, dayOfYear: true }, dayProgress: { enabled: true }, moon: { enabled: true }, vignette: true, crosshair: true };
  var DAY_MS = 86400000, SVG_NS = 'http://www.w3.org/2000/svg';
  var MOON_CYCLE_MS = 29.530588853 * DAY_MS, MOON_REF = Date.UTC(2000, 0, 6, 18, 14);
  var MOON_PHASES = ['🌑', '🌒', '🌓', '🌔', '🌕', '🌖', '🌗', '🌘'];
  var MOON_NAMES = ['Новолуние', 'Молодая луна', 'Первая четверть', 'Растущая луна', 'Полнолуние', 'Убывающая луна', 'Последняя четверть', 'Старая луна'];
  function $(id) { return document.getElementById(id) }
  function pad(n) { return n < 10 ? '0' + n : '' + n }
  function readAppVersion() { if (typeof window.APP_VERSION === 'string' && window.APP_VERSION) return window.APP_VERSION; var m = document.querySelector('meta[name="app-version"]'); if (m && m.content) return m.content; return '' }
  var _cachedTz = null;
  function getTimezoneShort() { if (_cachedTz !== null) return _cachedTz; try { var n = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; _cachedTz = n.split('/').pop().replace(/_/g, ' ').slice(0, 4).toUpperCase() || 'UTC' } catch (e) { _cachedTz = 'UTC' } return _cachedTz }
  function createSvg(tag, attrs) { var n = document.createElementNS(SVG_NS, tag); if (attrs) { for (var k in attrs) { if (Object.prototype.hasOwnProperty.call(attrs, k)) n.setAttribute(k, attrs[k]) } } return n }
  var el = { stage: null, bg: null, bgSvg: null, corners: {}, dayFill: null, moonBadge: null, moonLabel: null };
  function buildGrid(w, h, cell, me) { var minor = [], major = []; var ms = cell * me; var x, y; for (x = 0; x <= w; x += cell) { var im = (x % ms === 0); (im ? major : minor).push('M' + x + ' 0V' + h) } for (y = 0; y <= h; y += cell) { var imy = (y % ms === 0); (imy ? major : minor).push('M0 ' + y + 'H' + w) } return { minor: minor.join(' '), major: major.join(' ') } }
  function initBackground() {
    el.stage = document.querySelector('.clock-stage');
    if (!el.stage) return false;
    var bg = el.stage.querySelector('.clock-bg');
    if (!bg) { bg = document.createElement('div'); bg.className = 'clock-bg'; bg.setAttribute('aria-hidden', 'true'); el.stage.insertBefore(bg, el.stage.firstChild) }
    el.bg = bg;
    var os = bg.querySelector('.clock-bg-svg');
    if (os) os.remove();
    var rect = el.stage.getBoundingClientRect();
    var w = Math.max(320, Math.round(rect.width || 320));
    var h = Math.max(320, Math.round(rect.height || 320));
    var svg = createSvg('svg', { 'class': 'clock-bg-svg', 'viewBox': '0 0 ' + w + ' ' + h, 'preserveAspectRatio': 'xMidYMid slice' });
    var defs = createSvg('defs');
    if (CFG.vignette) {
      var vg = createSvg('radialGradient', { id: 'cfVignette', cx: '50%', cy: '50%', r: '60%' });
      vg.appendChild(createSvg('stop', { offset: '0%', 'stop-color': 'rgba(10,132,255,0.04)' }));
      vg.appendChild(createSvg('stop', { offset: '70%', 'stop-color': 'rgba(0,0,0,0)' }));
      vg.appendChild(createSvg('stop', { offset: '100%', 'stop-color': 'rgba(0,0,0,0.45)' }));
      defs.appendChild(vg)
    }
    svg.appendChild(defs);
    if (CFG.grid.enabled) {
      var grid = buildGrid(w, h, CFG.grid.cell, CFG.grid.majorEvery);
      svg.appendChild(createSvg('path', { d: grid.minor, fill: 'none', stroke: CFG.grid.colorMinor, 'stroke-width': '0.5', 'shape-rendering': 'crispEdges' }));
      svg.appendChild(createSvg('path', { d: grid.major, fill: 'none', stroke: CFG.grid.colorMajor, 'stroke-width': '0.8', 'shape-rendering': 'crispEdges' }))
    }
    if (CFG.crosshair) {
      var cx = w / 2, cy = h / 2;
      var ch = createSvg('g', { 'class': 'cf-crosshair' });
      ch.appendChild(createSvg('line', { x1: cx, y1: 0, x2: cx, y2: h, stroke: CFG.grid.colorCross, 'stroke-width': '0.5', 'stroke-dasharray': '2 4' }));
      ch.appendChild(createSvg('line', { x1: 0, y1: cy, x2: w, y2: cy, stroke: CFG.grid.colorCross, 'stroke-width': '0.5', 'stroke-dasharray': '2 4' }));
      svg.appendChild(ch)
    }
    if (CFG.vignette) svg.appendChild(createSvg('rect', { x: 0, y: 0, width: w, height: h, fill: 'url(#cfVignette)', 'pointer-events': 'none' }));
    bg.insertBefore(svg, bg.firstChild);
    el.bgSvg = svg;
    return true
  }
  function initCorners() {
    if (!CFG.corners.enabled || !el.bg) return;
    var defs = [{ key: 'tl', cls: 'clock-corner clock-corner-tl', label: 'CF', id: 'cfCornerVersion' }, { key: 'tr', cls: 'clock-corner clock-corner-tr', label: 'TZ', id: 'cfCornerTz' }, { key: 'bl', cls: 'clock-corner clock-corner-bl', label: 'STATUS', id: 'cfCornerStatus' }, { key: 'br', cls: 'clock-corner clock-corner-br', label: 'DAY', id: 'cfCornerDay' }];
    defs.forEach(function (d) {
      if (d.key === 'tl' && !CFG.corners.version) return;
      if (d.key === 'tr' && !CFG.corners.timezone) return;
      if (d.key === 'bl' && !CFG.corners.status) return;
      if (d.key === 'br' && !CFG.corners.dayOfYear) return;
      var sel = '.' + d.cls.replace(/\s+/g, '.');
      var old = el.bg.querySelector(sel);
      if (old) old.remove();
      var node = document.createElement('div');
      node.className = d.cls;
      node.innerHTML = '<span class="clock-corner-label">' + d.label + '</span><span class="clock-corner-value" id="' + d.id + '">—</span>';
      el.bg.appendChild(node);
      el.corners[d.key] = node
    });
    updateCorners()
  }
  function updateCorners() {
    if (!CFG.corners.enabled) return;
    if (CFG.corners.version) { var v = $('cfCornerVersion'); if (v) { var ver = readAppVersion(); if (ver) { var p = ver.split('.'); v.textContent = (p[0] || '').slice(-2) + '.' + (p[1] || '00') } else { v.textContent = '—' } } }
    if (CFG.corners.timezone) { var tz = $('cfCornerTz'); if (tz) tz.textContent = getTimezoneShort() }
    if (CFG.corners.status) { var st = $('cfCornerStatus'); if (st) { var on = navigator.onLine; st.textContent = on ? '● LIVE' : '○ OFFLINE'; st.classList.toggle('clock-status-online', on); st.classList.toggle('clock-status-offline', !on) } }
    if (CFG.corners.dayOfYear) {
      var d = $('cfCornerDay');
      if (d) {
        var now = new Date();
        var start = new Date(now.getFullYear(), 0, 0);
        var dn = Math.floor((now - start) / DAY_MS);
        var il = (now.getFullYear() % 4 === 0 && now.getFullYear() % 100 !== 0) || now.getFullYear() % 400 === 0;
        var t = il ? 366 : 365;
        d.textContent = pad(dn).padStart(3, '0') + '/' + t
      }
    }
  }
  function initDayProgress() {
    if (!CFG.dayProgress.enabled || !el.bg) return;
    var w = el.bg.querySelector('.clock-day-progress');
    if (!w) {
      w = document.createElement('div');
      w.className = 'clock-day-progress';
      w.setAttribute('aria-hidden', 'true');
      w.innerHTML = '<div class="clock-day-progress-fill" id="cfDayProgressFill"></div>';
      el.bg.appendChild(w)
    }
    el.dayFill = $('cfDayProgressFill');
    updateDayProgress()
  }
  function updateDayProgress() {
    if (!CFG.dayProgress.enabled || !el.dayFill) return;
    var n = new Date();
    var s = n.getHours() * 3600 + n.getMinutes() * 60 + n.getSeconds();
    var p = (s / 86400) * 100;
    el.dayFill.style.width = p.toFixed(2) + '%'
  }
  function moonCycles(date) { return (date.getTime() - MOON_REF) / MOON_CYCLE_MS }
  function moonPhase(date) { var d = moonCycles(date); var p = d - Math.floor(d); return Math.floor(p * 8 + 0.5) % 8 }
  function getMoonInfo(date) {
    var d = moonCycles(date);
    var phaseIdx = moonPhase(date);
    var nextNewCycle = Math.ceil(d);
    if (nextNewCycle <= d) nextNewCycle += 1;
    var nextFullCycle = Math.floor(d + 0.5) + 0.5;
    if (nextFullCycle <= d) nextFullCycle += 1;
    return {
      phaseIdx: phaseIdx,
      name: MOON_NAMES[phaseIdx],
      nextNew: new Date(MOON_REF + nextNewCycle * MOON_CYCLE_MS),
      nextFull: new Date(MOON_REF + nextFullCycle * MOON_CYCLE_MS)
    }
  }
  function fmtMoonDate(d) {
    try {
      var dFmt = d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' });
      var tFmt = d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
      return dFmt + ', ' + tFmt
    } catch (e) {
      return pad(d.getDate()) + '.' + pad(d.getMonth() + 1) + '.' + d.getFullYear() + ', ' + pad(d.getHours()) + ':' + pad(d.getMinutes())
    }
  }
  function openMoonModal() {
    var info = getMoonInfo(new Date());
    var ic = $('moonModalIcon'), nm = $('moonModalName'), nn = $('moonNextNew'), nf = $('moonNextFull');
    if (ic) ic.textContent = MOON_PHASES[info.phaseIdx];
    if (nm) nm.textContent = info.name;
    if (nn) nn.textContent = fmtMoonDate(info.nextNew);
    if (nf) nf.textContent = fmtMoonDate(info.nextFull);
    if (window.ChronoApp && typeof window.ChronoApp.openModalById === 'function') window.ChronoApp.openModalById('moonModal')
  }
  var _lastMoonDay = -1;
  function initMoon() {
    if (!CFG.moon.enabled) return;
    el.moonBadge = $('moonPhase');
    el.moonLabel = $('moonLabel');
    updateMoon();
    var wrap = $('moonWrap');
    if (!wrap) return;
    wrap.style.cursor = 'pointer';
    wrap.style.pointerEvents = 'auto';
    var handler = function (e) { if (e) { e.preventDefault(); e.stopPropagation() } openMoonModal() };
    wrap.addEventListener('click', handler);
    wrap.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openMoonModal() } })
  }
  function updateMoon() {
    if (!CFG.moon.enabled || !el.moonBadge) return;
    var n = new Date();
    var dk = Math.floor(n.getTime() / DAY_MS);
    if (_lastMoonDay === dk) return;
    _lastMoonDay = dk;
    var p = moonPhase(n);
    el.moonBadge.textContent = MOON_PHASES[p];
    if (el.moonLabel) el.moonLabel.textContent = MOON_NAMES[p]
  }
  var _lastMinute = -1, _lastSecond = -1, _rafId = null, _visible = true;
  function tick() {
    _rafId = null;
    if (!_visible) return;
    var n = new Date();
    var m = n.getMinutes();
    var s = n.getSeconds();
    if (s !== _lastSecond) { _lastSecond = s; updateDayProgress(); updateMoon() }
    if (m !== _lastMinute) { _lastMinute = m; updateCorners() }
    _rafId = requestAnimationFrame(tick)
  }
  function startLoop() { if (_rafId !== null) return; _rafId = requestAnimationFrame(tick) }
  function stopLoop() { if (_rafId !== null) { cancelAnimationFrame(_rafId); _rafId = null } }
  var _resizeTimer = null;
  function onResize() {
    clearTimeout(_resizeTimer);
    _resizeTimer = setTimeout(function () {
      try { if (!initBackground()) return; initCorners(); initDayProgress() } catch (e) { if (window.console) console.warn('[clock.js] resize failed:', e) }
    }, 200)
  }
  function onVisibility() {
    _visible = !document.hidden;
    if (_visible) { _lastMinute = -1; _lastSecond = -1; _lastMoonDay = -1; updateCorners(); updateDayProgress(); updateMoon(); startLoop() }
    else stopLoop()
  }
  var _started = false;
  function start() {
    if (_started) return;
    try {
      if (!initBackground()) return;
      initCorners();
      initDayProgress();
      initMoon();
      _started = true;
      _visible = !document.hidden;
      if (_visible) startLoop();
      window.addEventListener('resize', onResize, { passive: true });
      window.addEventListener('online', updateCorners);
      window.addEventListener('offline', updateCorners);
      document.addEventListener('visibilitychange', onVisibility)
    } catch (e) {
      if (window.console && console.warn) console.warn('[clock.js] init failed:', e);
      _started = false
    }
  }
  window.ChronoClock = { start: start, update: function () { try { updateCorners(); updateDayProgress(); updateMoon() } catch (e) { } }, config: CFG, isRunning: function () { return _started } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start()
})();