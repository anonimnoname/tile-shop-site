// Общее для всех частей сайта: данные, форматирование, карточки товаров, события.
(function () {
  'use strict';
  const K = window.K = window.K || {};
  const S = K.S = window.SHOP, CAT = K.CAT = window.CATALOG, T = K.T = window.Tiles;
  K.APP = new URLSearchParams(location.search).get('app') === '1';
  if (K.APP) document.body.classList.add('app');
  // простая шина событий между частями сайта
  const handlers = {};
  K.on = (name, fn) => (handlers[name] = handlers[name] || []).push(fn);
  K.emit = (name, ...a) => (handlers[name] || []).forEach(fn => fn(...a));
  K.pages = {};
  const byId = id => CAT.find(t => t.id === id);
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const fmt = n => Math.round(n).toLocaleString('ru-RU').replace(/[\s,]/g, ' ');
  const money = n => fmt(n) + ' ' + S.currency;
  const usd = n => S.usdRate > 0 ? '≈ $' + (n / S.usdRate >= 100 ? fmt(n / S.usdRate) : (n / S.usdRate).toFixed(n / S.usdRate < 10 ? 2 : 1)) : '';
  const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const r2 = v => Math.round(v * 100) / 100;
  function copy(text, notify) {
    const done = () => notify && toast('Подборка скопирована. Отправьте её нам в любом мессенджере');
    if (navigator.clipboard) navigator.clipboard.writeText(text).then(done, () => fallbackCopy(text, done));
    else fallbackCopy(text, done);
  }
  function fallbackCopy(text, done) {
    const ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); done(); } catch (e) { /* ignore */ }
    ta.remove();
  }
  let toastTimer;
  function toast(msg) {
    const t = $('#toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 3200);
  }

  const STYLES = window.STYLES || [], SIZES = window.SIZES || [];
  const sizeKey = t => `${Math.min(t.w, t.h)}x${Math.max(t.w, t.h)}`;
  const sizeTitle = t => `${Math.min(t.w, t.h)}×${Math.max(t.w, t.h)}`;
  const USE = { wall: 'стены', floor: 'пол', plinth: 'цоколь', outdoor: 'улица' };
  function cardHTML(t) {
    return `<article class="card">
      <div class="card-img"><canvas data-card="${esc(t.id)}" width="400" height="500"></canvas>
        ${t.isNew && !CAT.every(x => x.isNew) ? '<span class="badge new">Новинка</span>' : ''}${t.inStock ? '' : '<span class="badge">Под заказ</span>'}</div>
      <div class="card-body">
        <h3 class="crate">${esc(t.name)}<span>${sizeTitle(t)}</span></h3>
        <p class="meta"><span>${esc(t.collection || t.finish || '')}</span>${t.country ? ' · ' + esc(t.country) : ''} · ${t.use.map(u => USE[u]).filter(Boolean).join(', ')}</p>
        <div class="price">${t.price ? `${money(t.price)}<small>/м²</small>${S.usdRate ? `<span class="usd">${usd(t.price)} за м² · ${t.box} м² в коробке</span>` : ''}` : `<span class="ask">Цена по запросу</span><span class="usd">${t.box} м² в коробке</span>`}</div>
        <div class="card-foot"><button class="btn btn-sm" data-try="${esc(t.id)}">Примерить в 3D</button><button class="btn btn-sm btn-ghost btn-icon" data-buy="${esc(t.id)}" aria-label="В корзину" title="В корзину">${icon('bag-plus')}</button></div>
      </div></article>`;
  }
  let io = null;
  function paintLazy(root) {
    if (!io && 'IntersectionObserver' in window) io = new IntersectionObserver(en => en.forEach(x => { if (x.isIntersecting) { paintCard(x.target); io.unobserve(x.target); } }), { rootMargin: '300px' });
    $$('canvas[data-card]', root).forEach(cv => io ? io.observe(cv) : paintCard(cv));
  }
  function fillGrid(el, list) { el.innerHTML = list.map(cardHTML).join('') || '<p class="muted">Скоро здесь появятся новые поставки.</p>'; paintLazy(el); }
  function paintCard(cv) {
    const t = byId(cv.dataset.card); if (!t) return;
    // карточка 4:5 — одна плита крупным планом, формат подписан на бейдже
    cv.getContext('2d').drawImage(T.swatch(t, cv.width, cv.height, { across: 0.92 }), 0, 0);
  }

  function plural(n, a, b, c) { const m = n % 10, h = n % 100; return m === 1 && h !== 11 ? a : m >= 2 && m <= 4 && (h < 10 || h >= 20) ? b : c; }
  function newList() {
    const n = CAT.filter(t => t.isNew);
    return n.length ? n : CAT.slice(0, 8);
  }
  document.addEventListener('click', e => {
    const tr = e.target.closest('[data-try]'), by = e.target.closest('[data-buy]');
    if (tr) { const t = byId(tr.dataset.try); if (t) K.tryTile(t); }
    if (by) {
      const t = byId(by.dataset.buy); if (!t) return;
      K.Cart.add(t.id, 1, 'из каталога');
      toast(`«${t.name}»: 1 коробка (${t.box} м²) в корзине`);
    }
  });

  // ---------------- данные магазина ----------------
  function fillShop() {
    $$('[data-shop]').forEach(el => { el.textContent = S[el.dataset.shop] || ''; });
    $$('[data-shop-tel]').forEach(el => { el.href = 'tel:+' + S.phoneRaw; });
    $$('[data-shop-tg]').forEach(el => { el.href = 'https://t.me/' + S.telegram; });
    $$('[data-shop-wa]').forEach(el => { el.href = 'https://wa.me/' + S.phoneRaw; });
    $$('[data-shop-map]').forEach(el => { el.href = S.mapUrl || '#/contacts'; });
    $$('[data-hold]').forEach(el => { el.textContent = S.holdDays; });
    $$('[data-delivery]').forEach(el => { el.textContent = S.deliveryNote || ''; });
    $$('[data-years]').forEach(el => { el.textContent = (+S.years || 20) + '+'; });
    $('#year').textContent = new Date().getFullYear();
  }

  // ---- линейные иконки: один набор, один размер и толщина ----
  const ICONS = {"bath": "M4 12h16v3a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4v-3Z M6 12V6a2 2 0 0 1 4 0 M7 19l-1 2 M17 19l1 2", "toilet": "M7 3h7v7H7z M5 10h13a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4Z M9 14l-1 7h7l-1-7", "kitchen": "M3 10h18 M5 10v7a3 3 0 0 0 3 3h8a3 3 0 0 0 3-3v-7 M12 7V4 M8 7h8", "living": "M4 11V8a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v3 M2 13a2 2 0 0 1 4 0v2h12v-2a2 2 0 0 1 4 0v4H2z M5 17v2 M19 17v2", "house": "M3 11l9-7 9 7 M5 10v10h14V10 M10 20v-5h4v5", "rotate": "M3 12a9 9 0 1 0 3-6.7L3 8 M3 3v5h5", "swap": "M7 4 3 8l4 4 M3 8h14 M17 20l4-4-4-4 M21 16H7", "scissors": "M6 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z M6 21a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z M20 4 8.1 15.9 M14.5 14.5 20 20 M8.1 8.1 12 12", "printer": "M6 9V3h12v6 M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2 M6 14h12v7H6z", "play": "M7 4v16l13-8z", "minus": "M5 12h14", "plus": "M12 5v14 M5 12h14", "download": "M12 3v12 M7 10l5 5 5-5 M5 21h14", "expand": "M8 3H3v5 M16 3h5v5 M8 21H3v-5 M16 21h5v-5", "bag-plus": "M5 7h14l-1.2 11.1a2 2 0 0 1-2 1.9H8.2a2 2 0 0 1-2-1.9L5 7Z M9 7a3 3 0 0 1 6 0 M12 11v5 M9.5 13.5h5"};
  const icon = n => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[n] || ''}"/></svg>`;

  // ---- поиск плитки: код, часть кода, размер или его часть, цвет/стиль ----
  // «75», «150», «75x150», «75 150», «75х150» (русская х), «rj612», «белый мрамор»
  function normQuery(q) {
    return String(q || '').toLowerCase().replace(/ё/g, 'е').replace(/[×хx*]/g, 'x').replace(/(\d)\s*x\s*(\d)/g, '$1x$2').replace(/\s+/g, ' ').trim();
  }
  function hay(t) {
    const a = Math.min(t.w, t.h), b = Math.max(t.w, t.h);
    const st = (STYLES.find(s => s.id === t.style) || {}).title || '';
    return normQuery(`${t.name} ${t.collection || ''} ${st} ${t.country || ''} ${a}x${b} ${b}x${a} ${a} ${b}`);
  }
  // 0 — не подходит; больше — лучше (код или размер с начала слова выше описания)
  function tileScore(t, q) {
    q = normQuery(q);
    if (!q) return 1;
    const h = hay(t), code = t.name.toLowerCase();
    let score = 0;
    for (const w of q.split(' ')) {
      const pair = w.match(/^(\d+)x(\d*)$/);
      if (pair) { // размер целиком или начало: «75x», «75x15»
        const a = Math.min(t.w, t.h), b = Math.max(t.w, t.h);
        if (!(`${a}x${b}`.startsWith(w) || `${b}x${a}`.startsWith(w))) return 0;
        score += 6; continue;
      }
      if (/^\d+$/.test(w)) { // число — сначала размер: «75» → 75×150 выше кода RJ612175
        const a = String(Math.min(t.w, t.h)), b = String(Math.max(t.w, t.h));
        if (w === a || w === b) { score += 8; continue; }
        if (a.startsWith(w) || b.startsWith(w)) { score += 4; continue; }
      }
      const i = h.indexOf(w);
      if (i < 0) return 0;
      score += code.startsWith(w) ? 5 : code.includes(w) ? 3 : (i === 0 || h[i - 1] === ' ') ? 2 : 1;
    }
    return score;
  }
  function searchTiles(q, list) {
    return (list || CAT).map(t => [t, tileScore(t, q)]).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]).map(x => x[0]);
  }

  Object.assign(K, { byId, $, $$, fmt, money, usd, esc, r2, toast, copy, plural, sizeKey, sizeTitle, USE, STYLES, SIZES, cardHTML, fillGrid, paintLazy, newList, fillShop, normQuery, tileScore, searchTiles, icon });
})();
