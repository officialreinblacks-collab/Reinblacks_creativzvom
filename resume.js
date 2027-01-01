/* Resume browsing + Back button support */
(function () {
  var KEY = 'rc_resume', MAX_AGE = 7 * 864e5;
  var SECTIONS = ['section-face-swap','section-mini-films','section-music-visualizer','section-raw','find-us','contact-section'];
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';

  function rows() {
    return Array.prototype.map.call(document.querySelectorAll('.slider-arrow'), function (b) {
      return document.getElementById(b.dataset.target);
    }).filter(Boolean);
  }
  function top(el) { return el.getBoundingClientRect().top + window.scrollY; }

  var saved = null;
  try { saved = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
  var ready = false, timer;

  function save() {
    if (!ready) return;
    var s = { t: Date.now(), y: window.scrollY, rows: {} };
    SECTIONS.forEach(function (id) {
      var el = document.getElementById(id);
      if (el && top(el) <= s.y + 160) { s.id = id; s.off = s.y - top(el); }
    });
    rows().forEach(function (r) { s.rows[r.id] = r.scrollLeft; });
    try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {}
  }
  function later() { clearTimeout(timer); timer = setTimeout(save, 200); }

  function restore() {
    if (!saved || location.hash || Date.now() - saved.t > MAX_AGE) return;
    var el = saved.id && document.getElementById(saved.id);
    window.scrollTo({ top: el ? top(el) + saved.off : saved.y, behavior: 'instant' });
    rows().forEach(function (r) {
      if (saved.rows[r.id] != null) r.scrollTo({ left: saved.rows[r.id], behavior: 'instant' });
    });
  }

  var touched = false;
  ['touchstart','wheel','keydown','mousedown'].forEach(function (n) {
    window.addEventListener(n, function () { touched = true; ready = true; }, { passive: true, once: true });
  });
  restore();
  window.addEventListener('load', function () { if (!touched) restore(); ready = true; });
  window.addEventListener('scroll', later, { passive: true });
  document.addEventListener('scroll', later, { passive: true, capture: true });
  window.addEventListener('pagehide', save);

  /* Back closes the open window instead of leaving the site */
  function click(id) { return function () { var b = document.getElementById(id); if (b) b.click(); }; }
  var panels = {
    'hamburger-panel': click('hamburger-close'),
    'detail-modal': click('detail-back-btn'),
    'video-modal': click('video-modal-close'),
    'gallery-modal': click('gallery-modal-close'),
    'image-fullscreen': click('image-fullscreen-close'),
    'card-player-overlay': click('card-player-close'),
    'shorts-modal': click('shorts-modal-close'),
    'account-panel-overlay': click('account-panel-close'),
    'game-modal': function () { window.closeGameModal(); }
  };
  var stack = [], skip = false;
  function isOpen(id) { var e = document.getElementById(id); return !!e && e.classList.contains('active'); }

  var stale = history.state && history.state.rc;
  if (stale) { skip = true; history.go(-stale); }

  var watcher = new MutationObserver(function () {
    var before = stack.length;
    stack = stack.filter(isOpen);
    Object.keys(panels).forEach(function (id) { if (isOpen(id) && stack.indexOf(id) < 0) stack.push(id); });
    var diff = stack.length - before;
    if (diff > 0) for (var i = before + 1; i <= stack.length; i++) history.pushState({ rc: i }, '');
    if (diff < 0) { skip = true; history.go(diff); }
  });
  Object.keys(panels).forEach(function (id) {
    var e = document.getElementById(id);
    if (e) watcher.observe(e, { attributes: true, attributeFilter: ['class'] });
  });

  window.addEventListener('popstate', function (ev) {
    if (skip) { skip = false; return; }
    var depth = (ev.state && ev.state.rc) || 0;
    if (depth > stack.length) { skip = true; history.go(stack.length - depth); return; }
    while (stack.length > depth) panels[stack.pop()]();
  });
})();

/* Stop the loading shimmer once each poster arrives */
document.querySelectorAll('.poster-card img').forEach(function (img) {
  function done() { img.classList.add('loaded'); }
  if (img.complete && img.naturalWidth) done(); else img.addEventListener('load', done);
});
