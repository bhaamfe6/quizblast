/* QuizBlast Puzzle Race: drop, slide and drag tile puzzles drawn from an emoji picture */
(function () {
  const cache = new Map();
  function rng(seed) {
    let a = seed >>> 0;
    return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  const EMOJI_FONT = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji","Twemoji Mozilla",sans-serif';

  // Draws the level's picture (same seed = same picture on every screen) and returns a data URL
  function picture(level) {
    const key = `${level.picture.seed}:${level.rows}x${level.cols}`;
    if (cache.has(key)) return cache.get(key);
    const cell = 180;
    const W = level.cols * cell, H = level.rows * cell;
    const cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    const c = cv.getContext('2d');
    const rand = rng(level.picture.seed);
    const [c1, c2] = level.picture.bg;
    const g = c.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, c1); g.addColorStop(1, c2);
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    // soft bubbles and stripes so every piece looks different
    for (let i = 0; i < 14; i++) {
      c.fillStyle = `rgba(255,255,255,${0.04 + rand() * 0.08})`;
      c.beginPath(); c.arc(rand() * W, rand() * H, cell * (0.15 + rand() * 0.6), 0, Math.PI * 2); c.fill();
    }
    c.save(); c.globalAlpha = 0.08; c.strokeStyle = '#fff'; c.lineWidth = cell * 0.08;
    for (let i = -H; i < W; i += cell * 0.55) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i + H, H); c.stroke(); }
    c.restore();
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillStyle = '#000'; // opaque fill so color emoji aren't faded
    const em = level.picture.emoji;
    // one emoji roughly centered in every cell, plus a big one in the middle
    for (let r = 0; r < level.rows; r++) for (let k = 0; k < level.cols; k++) {
      const size = cell * (0.38 + rand() * 0.22);
      c.save();
      c.translate(k * cell + cell * (0.3 + rand() * 0.4), r * cell + cell * (0.3 + rand() * 0.4));
      c.rotate((rand() - 0.5) * 0.8);
      c.font = `${size}px ${EMOJI_FONT}`;
      c.fillText(em[Math.floor(rand() * em.length)], 0, 0);
      c.restore();
    }
    c.font = `${Math.min(W, H) * 0.42}px ${EMOJI_FONT}`;
    c.shadowColor = 'rgba(0,0,0,.25)'; c.shadowBlur = 18;
    c.fillText(em[0], W / 2, H / 2);
    const url = cv.toDataURL('image/png');
    cache.set(key, url);
    return url;
  }

  function tileBg(level, id, url) {
    const r = Math.floor(id / level.cols), k = id % level.cols;
    const x = level.cols > 1 ? (k / (level.cols - 1)) * 100 : 0;
    const y = level.rows > 1 ? (r / (level.rows - 1)) * 100 : 0;
    return `background-image:url(${url});background-size:${level.cols * 100}% ${level.rows * 100}%;background-position:${x}% ${y}%`;
  }

  /**
   * Mount a puzzle in `root`.
   * cb.progress(0..1) is called after every move, cb.solve(arrangement) once when solved.
   */
  function mount(root, level, cb, opts = {}) {
    const { rows, cols, n, kind } = level;
    const url = picture(level);
    const blank = n - 1;
    let arr = level.start.slice();          // slide/drag: arr[position] = tile id
    let slots = new Array(n).fill(null);    // drop: slots[position] = tile id
    let tray = level.start.slice();         // drop: tiles not yet placed, in tray order
    let solved = !!opts.solved;
    let selected = null;
    if (solved) { arr = arr.map((_, i) => i); slots = arr.slice(); tray = []; }

    root.innerHTML = `
      <div class="pz-wrap">
        <div class="pz-board kind-${kind}" style="aspect-ratio:${cols}/${rows};--ar:${cols / rows}">
          ${kind === 'drop' ? `<div class="pz-ghost" style="background-image:url(${url})"></div>` : ''}
          ${Array.from({ length: n }, (_, p) => `<div class="pz-slot" style="${posStyle(p)}"></div>`).join('')}
        </div>
        ${kind === 'drop' ? '<div class="pz-tray"></div>' : ''}
      </div>`;
    const board = root.querySelector('.pz-board');
    const trayEl = root.querySelector('.pz-tray');
    const els = new Map();
    for (let id = 0; id < n; id++) {
      if (kind === 'slide' && id === blank) continue;
      const el = document.createElement('div');
      el.className = 'pz-tile';
      el.dataset.id = id;
      el.setAttribute('style', tileBg(level, id, url));
      if (kind !== 'drop') el.innerHTML = `<span class="pz-num">${id + 1}</span>`;
      els.set(id, el);
    }

    function posStyle(p) {
      const r = Math.floor(p / cols), k = p % cols;
      return `left:${(k * 100) / cols}%;top:${(r * 100) / rows}%;width:${100 / cols}%;height:${100 / rows}%`;
    }
    function place(el, p) {
      const r = Math.floor(p / cols), k = p % cols;
      el.style.left = `${(k * 100) / cols}%`; el.style.top = `${(r * 100) / rows}%`;
      el.style.width = `${100 / cols}%`; el.style.height = `${100 / rows}%`;
    }
    function layout() {
      if (kind === 'drop') {
        slots.forEach((id, p) => { if (id !== null) { const el = els.get(id); if (el.parentNode !== board) board.appendChild(el); el.classList.add('placed'); place(el, p); } });
        const w = board.clientWidth / cols * 0.72, h = board.clientHeight / rows * 0.72;
        for (const id of tray) {
          const el = els.get(id);
          if (el.parentNode !== trayEl) trayEl.appendChild(el);
          el.style.left = ''; el.style.top = ''; el.style.width = `${w}px`; el.style.height = `${h}px`;
        }
      } else {
        arr.forEach((id, p) => { const el = els.get(id); if (!el) return; if (el.parentNode !== board) board.appendChild(el); place(el, p); });
      }
      els.forEach((el, id) => el.classList.toggle('sel', id === selected));
      board.classList.toggle('pz-solved', solved);
      // the slide puzzle's gap fills in with the last piece once solved
      if (solved && kind === 'slide') board.style.backgroundImage = `url(${url})`;
    }
    function progress() {
      if (kind === 'drop') return slots.filter((x) => x !== null).length / n;
      if (kind === 'slide') return arr.filter((id, p) => id === p && id !== blank).length / (n - 1);
      return arr.filter((id, p) => id === p).length / n;
    }
    function changed() {
      layout();
      const pr = progress();
      cb.progress?.(pr);
      if (!solved && pr >= 1 && (kind === 'drop' || arr.every((v, i) => v === i))) {
        solved = true;
        selected = null;
        layout();
        cb.solve?.(kind === 'drop' ? slots.slice() : arr.slice());
      }
    }
    const cellAt = (x, y) => {
      const b = board.getBoundingClientRect();
      if (x < b.left || x > b.right || y < b.top || y > b.bottom) return -1;
      const k = Math.min(cols - 1, Math.floor(((x - b.left) / b.width) * cols));
      const r = Math.min(rows - 1, Math.floor(((y - b.top) / b.height) * rows));
      return r * cols + k;
    };

    // Slide: tap (or swipe) a tile in the same row or column as the gap to slide it in
    function slideFrom(pos) {
      const g = arr.indexOf(blank);
      const gr = Math.floor(g / cols), gc = g % cols, pr = Math.floor(pos / cols), pc = pos % cols;
      if (pos === g || (gr !== pr && gc !== pc)) { const el = els.get(arr[pos]); el?.classList.remove('nope'); void el?.offsetWidth; el?.classList.add('nope'); return; }
      const step = gr === pr ? (pc > gc ? 1 : -1) : (pr > gr ? cols : -cols);
      let cur = g;
      while (cur !== pos) { const nx = cur + step; arr[cur] = arr[nx]; cur = nx; }
      arr[pos] = blank;
      window.Sound?.play('lock');
      changed();
    }
    function swap(a, b) { [arr[a], arr[b]] = [arr[b], arr[a]]; window.Sound?.play('lock'); changed(); }
    function dropInto(id, p) {
      if (p < 0) return false;
      if (p === id && slots[p] === null) {
        slots[p] = id; tray = tray.filter((x) => x !== id);
        window.Sound?.play('lock');
        changed();
        return true;
      }
      const el = els.get(id); el.classList.remove('nope'); void el.offsetWidth; el.classList.add('nope');
      if (navigator.vibrate) navigator.vibrate(40);
      return false;
    }

    let drag = null;
    root.addEventListener('pointerdown', (e) => {
      if (solved) return;
      const el = e.target.closest('.pz-tile');
      if (!el || el.classList.contains('placed')) {
        // Drop: tap an empty slot after selecting a tray tile
        if (kind === 'drop' && selected !== null) { const p = cellAt(e.clientX, e.clientY); if (p >= 0) { if (dropInto(selected, p)) selected = null; layout(); } }
        return;
      }
      e.preventDefault();
      el.setPointerCapture(e.pointerId);
      drag = { el, id: +el.dataset.id, x: e.clientX, y: e.clientY, moved: false };
    });
    root.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!drag.moved && Math.hypot(dx, dy) > 8) { drag.moved = true; drag.el.classList.add('dragging'); }
      if (drag.moved && kind !== 'slide') drag.el.style.transform = `translate(${dx}px, ${dy}px)`;
    });
    const end = (e) => {
      if (!drag) return;
      const { el, id, moved } = drag;
      drag = null;
      el.classList.remove('dragging');
      el.style.transform = '';
      if (e.type === 'pointercancel') return;
      const from = kind === 'drop' ? -1 : arr.indexOf(id);
      // Slide: a tap or a swipe on a tile in line with the gap slides it
      if (kind === 'slide') return slideFrom(from);
      if (kind === 'drag') {
        if (moved) { const p = cellAt(e.clientX, e.clientY); if (p >= 0 && p !== from) { selected = null; return swap(from, p); } return layout(); }
        // tap-tap to swap
        if (selected === null) { selected = id; return layout(); }
        if (selected === id) { selected = null; return layout(); }
        const a = arr.indexOf(selected); selected = null; return swap(a, from);
      }
      // drop
      if (moved) { dropInto(id, cellAt(e.clientX, e.clientY)); selected = null; return layout(); }
      selected = selected === id ? null : id;
      layout();
    };
    root.addEventListener('pointerup', end);
    root.addEventListener('pointercancel', end);
    const onResize = () => layout();
    window.addEventListener('resize', onResize);

    layout();
    // first layout of the tray needs the board size
    requestAnimationFrame(layout);
    return { destroy() { window.removeEventListener('resize', onResize); }, progress };
  }

  window.Puzzle = { mount, picture, KIND_HELP: {
    drop: 'Drag each piece onto the matching spot in the faded picture (or tap a piece, then tap its spot).',
    slide: 'Tap a tile next to the gap to slide it. Put the numbers in order 1, 2, 3…',
    drag: 'Drag a tile onto another to swap them (or tap two tiles). Put the numbers in order.',
  } };
})();
