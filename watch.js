/* Continue Watching + next-episode countdown */
(function () {
  var KEY = 'rc_watch', current = null, lastSave = 0, box = null, timer = null;
  function read() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } }
  function write(v) { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (e) {} }
  function find(id) {
    return Array.prototype.find.call(document.querySelectorAll('.poster-card[data-video]'), function (c) {
      return c.dataset.video === id || (c.dataset.episodes || '').indexOf('"' + id + '"') > -1;
    });
  }

  var row = document.createElement('section');
  row.id = 'continue-watching';
  var first = document.getElementById('section-face-swap');
  if (first) first.parentNode.insertBefore(row, first);

  function render() {
    var data = read();
    var ids = Object.keys(data).filter(find).sort(function (a, b) { return data[b].at - data[a].at; }).slice(0, 10);
    row.hidden = !ids.length;
    row.innerHTML = '<h2>Continue Watching</h2><div class="cw-row"></div>';
    ids.forEach(function (id) {
      var card = find(id), img = card.querySelector('img'), b = document.createElement('button');
      b.className = 'cw-item';
      b.innerHTML = '<img alt="" loading="lazy"><i><u></u></i><span></span>';
      b.querySelector('img').src = img ? img.getAttribute('src') : '';
      b.querySelector('u').style.width = (100 * data[id].t / data[id].d) + '%';
      b.querySelector('span').textContent = data[id].title;
      b.onclick = function () { open(id, true); };
      var wrap = document.createElement('div'), x = document.createElement('button');
      wrap.className = 'cw-card';
      x.className = 'cw-remove';
      x.textContent = '✕';
      x.setAttribute('aria-label', 'Remove ' + data[id].title + ' from Continue Watching');
      x.onclick = function () { var v = read(); delete v[id]; write(v); render(); };
      wrap.append(b, x);
      row.lastChild.appendChild(wrap);
    });
  }

  function open(id, play) {
    var card = find(id);
    if (!card) return;
    card.click();
    if (!card.dataset.title) return;
    var ep = document.querySelector('.detail-episode-item[data-video="' + id + '"]');
    if (ep && (play || card.dataset.video !== id)) ep.click();
    else if (play) document.getElementById('detail-play-btn').click();
  }

  var mine = document.createElement('section');
  mine.id = 'my-list';
  if (first) first.parentNode.insertBefore(mine, first);
  function renderList() {
    var ids = [];
    try { ids = JSON.parse(localStorage.getItem('rc_mylist')) || []; } catch (e) {}
    ids = ids.filter(find).reverse();
    mine.hidden = !ids.length;
    mine.innerHTML = '<h2>My List</h2><div class="cw-row"></div>';
    ids.forEach(function (id) {
      var card = find(id), img = card.querySelector('img'), b = document.createElement('button');
      b.className = 'cw-item';
      b.innerHTML = '<img alt="" loading="lazy"><span></span>';
      b.querySelector('img').src = img ? img.getAttribute('src') : '';
      b.querySelector('span').textContent = card.dataset.title || 'Film';
      b.onclick = function () { open(id, false); };
      mine.lastChild.appendChild(b);
    });
  }
  var listBtn = document.getElementById('detail-mylist-btn');
  if (listBtn) listBtn.addEventListener('click', renderList);
  renderList();

  /* Shared links: ?film=ID opens that film (after load, so Back closes it) */
  var shared = new URLSearchParams(location.search).get('film');
  if (shared) window.addEventListener('load', function () { open(shared, false); });

  function cancel() { clearInterval(timer); if (box) box.remove(); box = null; }
  function countdown() {
    var active = document.querySelector('#detail-modal.active .detail-episode-item.active');
    var next = active && active.nextElementSibling;
    if (!next || !next.classList.contains('detail-episode-item')) return;
    var left = 5;
    box = document.createElement('div');
    box.className = 'next-ep';
    box.innerHTML = '<span></span><button>Cancel</button>';
    function label() { box.firstChild.textContent = 'Next episode in ' + left; }
    label();
    box.lastChild.onclick = function (e) { e.stopPropagation(); cancel(); };
    document.getElementById('detail-hero').appendChild(box);
    timer = setInterval(function () {
      if (!document.querySelector('#detail-modal.active')) return cancel();
      if (--left) return label();
      cancel(); next.click();
    }, 1000);
  }

  document.addEventListener('rc:time', function (e) {
    var v = e.detail;
    if (!v.duration) return;
    var data = read();
    if (!current || current.player !== v.player) {
      cancel();
      current = { player: v.player, asked: false };
      if (data[v.id]) { v.player.seekTo(data[v.id].t, true); return; }
    }
    var ended = v.time >= v.duration - 1.5;
    if (ended) {
      delete data[v.id]; write(data);
      if (!current.asked) { current.asked = true; countdown(); render(); }
    } else if (current.asked && v.time < v.duration - 3) {
      cancel(); current.asked = false; // viewer rewound
    } else if (v.time > 10 && Date.now() - lastSave > 4000) {
      lastSave = Date.now();
      var card = find(v.id);
      data[v.id] = { t: v.time, d: v.duration, at: lastSave, title: (card && card.dataset.title) || 'Film' };
      write(data); render();
    }
  });
  render();
})();
