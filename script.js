'use strict';
(() => {
/* ============ Конфигурация ============
   Audius API: публичный клиентский ключ (api_key) допустим в браузере.
   Секретный ключ (API secret / bearer token) сюда класть НЕЛЬЗЯ. */
const CFG = { base: 'https://api.audius.co/v1', app: 'NOIRWAVE', key: '0x7f15fd127d25bd8a3f201ec382d1e494aefebc63' };
const PH = 'assets/icons/icon-192.png';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = s => { s = Math.max(0, Math.floor(s || 0)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

/* ============ Иконки ============ */
const F = { play: 'M8 5v14l11-7z', pause: 'M6 5h4v14H6zM14 5h4v14h-4z', prev: 'M6 6h2v12H6zM9.5 12 18 6v12z', next: 'M16 6h2v12h-2zM6 6l8.5 6L6 18z' };
const K = { heart: 'M12 20s-7-4.4-8.8-8.8C2 8 4 5 7 5c2 0 3.5 1 5 3 1.5-2 3-3 5-3 3 0 5 3 3.8 6.2C19 15.6 12 20 12 20z',
  plus: 'M12 5v14M5 12h14', queue: 'M4 6h12M4 12h12M4 18h8M18 15v6M21 18h-6', x: 'M6 6l12 12M18 6 6 18', up: 'M6 15l6-6 6 6', down: 'M6 9l6 6 6-6',
  shuffle: 'M3 7h3c4 0 5 10 9 10h5M3 17h3c1.5 0 2.5-1.5 3.5-3M15 7h5M17 5l3 2-3 2M17 15l3 2-3 2',
  repeat: 'M4 12V9a3 3 0 0 1 3-3h12l-3-3M20 12v3a3 3 0 0 1-3 3H5l3 3',
  home: 'M4 11l8-7 8 7M6 10v10h12V10', search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-4-4',
  lib: 'M5 4v16M10 4v16M15 5l4 15', fav: 'M12 20s-7-4.4-8.8-8.8C2 8 4 5 7 5c2 0 3.5 1 5 3 1.5-2 3-3 5-3 3 0 5 3 3.8 6.2C19 15.6 12 20 12 20z',
  pls: 'M4 6h12M4 12h12M4 18h7M17 14v5a2 2 0 1 0 2-2', hist: 'M12 4a8 8 0 1 0 8 8M12 8v4l3 2M4 4v4h4', set: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4',
  vol: 'M4 10v4h4l5 4V6l-5 4zM16 9a4 4 0 0 1 0 6', trash: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13', edit: 'M5 19l1-4 9-9 3 3-9 9zM14 7l3 3' };
const ic = (n, cls = '') => F[n] ? `<svg viewBox="0 0 24 24" class="sv-f i-${n} ${cls}"><path d="${F[n]}"/></svg>` : `<svg viewBox="0 0 24 24" class="sv-s ${cls}"${n === 'heart' || n === 'fav' ? ' data-h' : ''}><path d="${K[n]}"/></svg>`;

/* ============ Хранилище ============ */
const DEF = { fav: [], pls: [], hist: [], queue: [], qi: -1, shuf: false, rep: 0, set: { theme: 'black', accent: 'silver', vol: 0.8, compact: false } };
let S, saveT;
function load() {
  try { const r = JSON.parse(localStorage.getItem('noirwave') || '{}'); S = Object.assign(JSON.parse(JSON.stringify(DEF)), r); S.set = Object.assign({}, DEF.set, r.set); }
  catch (e) { S = JSON.parse(JSON.stringify(DEF)); }
}
function save() { clearTimeout(saveT); saveT = setTimeout(() => { try { localStorage.setItem('noirwave', JSON.stringify(S)); } catch (e) { toast('Не удалось сохранить данные: хранилище недоступно'); } }, 150); }

/* ============ Audius API ============ */
const cache = new Map(), TR = {};
async function api(path, p = {}, ttl = 300000) {
  const url = CFG.base + path + '?' + new URLSearchParams({ ...p, app_name: CFG.app, api_key: CFG.key });
  const c = cache.get(url); if (c && Date.now() - c.t < ttl) return c.d;
  const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 15000);
  try {
    const r = await fetch(url, { signal: ctl.signal }); if (!r.ok) throw new Error('HTTP ' + r.status);
    const d = (await r.json()).data; cache.set(url, { t: Date.now(), d }); return d;
  } finally { clearTimeout(to); }
}
const streamUrl = id => `${CFG.base}/tracks/${encodeURIComponent(id)}/stream?` + new URLSearchParams({ app_name: CFG.app, api_key: CFG.key });
function norm(t) {
  if (!t || !t.id) return null;
  const o = { id: t.id, title: t.title || 'Без названия', artist: t.user?.name || '', aid: t.user?.id, dur: t.duration, plays: t.play_count, genre: t.genre,
    art: t.artwork?.['480x480'] || t.artwork?.['150x150'] || t.user?.profile_picture?.['480x480'] || '', ok: t.is_streamable !== false };
  return (TR[o.id] = o);
}
const normL = a => (a || []).map(norm).filter(Boolean);
const errMsg = e => (!navigator.onLine ? 'Нет подключения к интернету.' : e && e.name === 'AbortError' ? 'Сервер Audius долго не отвечает.' : 'Не удалось загрузить данные Audius.');

/* ============ Аудиоплеер ============ */
const au = new Audio(); au.preload = 'auto';
let errs = 0;
const Q = () => S.queue[S.qi];
function playList(list, i) { S.queue = list.filter(t => t.ok !== false).slice(); const t = list[i]; S.qi = Math.max(0, S.queue.findIndex(x => x.id === t.id)); playCur(); }
function playCur() {
  const t = Q(); if (!t) return;
  au.src = streamUrl(t.id);
  const p = au.play(); if (p && p.catch) p.catch(e => { if (e.name !== 'AbortError') { if (e.name === 'NotAllowedError') toast('Нажмите Play для запуска'); } });
  S.hist = [t, ...S.hist.filter(x => x.id !== t.id)].slice(0, 100); save();
  updateUI(); renderQueue(); if (cur === 'history') go();
}
function togglePlay() { if (!Q()) return toast('Выберите трек'); if (!au.src) return playCur(); au.paused ? au.play().catch(() => { }) : au.pause(); }
function next(auto) {
  const n = S.queue.length; if (!n) return;
  if (auto === true && S.rep === 2) { au.currentTime = 0; au.play().catch(() => { }); return; }
  let i;
  if (S.shuf && n > 1) { do { i = Math.floor(Math.random() * n); } while (i === S.qi); }
  else { i = S.qi + 1; if (i >= n) { if (S.rep === 1 || auto !== true) i = 0; else { au.pause(); return; } } }
  S.qi = i; playCur();
}
function prev() { if (!S.queue.length) return; if (au.currentTime > 3) { au.currentTime = 0; return; } S.qi = (S.qi - 1 + S.queue.length) % S.queue.length; playCur(); }
au.addEventListener('ended', () => next(true));
au.addEventListener('playing', () => { errs = 0; });
au.addEventListener('play', syncPlay); au.addEventListener('pause', syncPlay);
au.addEventListener('error', () => {
  if (!au.src) return;
  toast(navigator.onLine ? 'Трек недоступен, переходим к следующему' : 'Нет интернета: воспроизведение остановлено');
  if (navigator.onLine && ++errs < S.queue.length) setTimeout(() => next(true), 600);
});
au.addEventListener('loadedmetadata', () => $$('[data-np=dur]').forEach(e => e.textContent = fmt(au.duration)));
au.addEventListener('timeupdate', () => {
  const d = au.duration || Q()?.dur || 0, p = d ? au.currentTime / d : 0;
  $$('.seek').forEach(r => { if (!r.dragging) { r.value = p * 1000; r.style.setProperty('--p', p * 100 + '%'); } });
  $$('[data-np=cur]').forEach(e => e.textContent = fmt(au.currentTime));
  $('.bar').style.width = p * 100 + '%';
  if ('mediaSession' in navigator && d && isFinite(d)) try { navigator.mediaSession.setPositionState({ duration: d, position: Math.min(au.currentTime, d), playbackRate: 1 }); } catch (e) { }
});
window.addEventListener('offline', () => toast('Потеряно подключение к интернету'));
window.addEventListener('online', () => toast('Подключение восстановлено'));
function syncPlay() { document.body.classList.toggle('playing', !au.paused); if ('mediaSession' in navigator) navigator.mediaSession.playbackState = au.paused ? 'paused' : 'playing'; }
function setupMedia() {
  if (!('mediaSession' in navigator)) return;
  const h = (a, f) => { try { navigator.mediaSession.setActionHandler(a, f); } catch (e) { } };
  h('play', () => au.play()); h('pause', () => au.pause()); h('previoustrack', prev); h('nexttrack', () => next());
  h('seekto', d => { if (d.seekTime != null) au.currentTime = d.seekTime; });
  h('seekbackward', () => au.currentTime = Math.max(0, au.currentTime - 10)); h('seekforward', () => au.currentTime += 10);
}
function updateUI() {
  const t = Q();
  document.body.classList.toggle('has-np', !!t);
  $$('[data-np=title]').forEach(e => e.textContent = t ? t.title : 'Ничего не играет');
  $$('[data-np=artist]').forEach(e => e.textContent = t ? t.artist : 'Выберите трек');
  $$('img[data-np=art]').forEach(e => e.src = t?.art || PH);
  $$('[data-act=shuffle]').forEach(b => b.classList.toggle('on', S.shuf));
  $$('[data-act=repeat]').forEach(b => { b.classList.toggle('on', S.rep > 0); b.dataset.rep = S.rep; });
  syncFav(); syncPlay();
  $$('.row[data-l]').forEach(r => r.classList.toggle('cur', !!t && r.dataset.tid === t.id));
  if (t && 'mediaSession' in navigator) {
    const src = t.art ? [{ src: t.art, sizes: '480x480', type: 'image/jpeg' }] : [{ src: new URL(PH, location.href).href, sizes: '192x192', type: 'image/png' }];
    try { navigator.mediaSession.metadata = new MediaMetadata({ title: t.title, artist: t.artist, album: 'NOIR WAVE', artwork: src }); } catch (e) { }
  }
}

/* ============ Очередь ============ */
function renderQueue() {
  const q = $('#queue');
  if (!S.queue.length) { q.innerHTML = '<div class="state">Очередь пуста.<br>Добавьте треки кнопкой очереди.</div>'; return; }
  q.innerHTML = S.queue.map((t, i) => `<div class="row${i === S.qi ? ' cur' : ''}" data-qi="${i}"><img class="cv" loading="lazy" src="${esc(t.art || PH)}" alt=""><div class="meta"><b>${esc(t.title)}</b><span>${esc(t.artist)}</span></div>
  <button class="ib" data-a="qup" data-i="${i}" aria-label="Выше">${ic('up')}</button><button class="ib" data-a="qdn" data-i="${i}" aria-label="Ниже">${ic('down')}</button><button class="ib" data-a="qrm" data-i="${i}" aria-label="Удалить">${ic('x')}</button></div>`).join('');
}
function qAdd(id) { const t = TR[id]; if (!t) return; S.queue.push(t); if (S.qi < 0) S.qi = 0; save(); renderQueue(); updateUI(); toast('Добавлено в очередь'); }
function qRemove(i) {
  const was = i === S.qi; S.queue.splice(i, 1);
  if (i < S.qi) S.qi--; else if (was) { if (S.qi >= S.queue.length) S.qi = S.queue.length - 1; if (S.qi >= 0) playCur(); else { au.pause(); au.removeAttribute('src'); } }
  save(); renderQueue(); updateUI();
}
function qMove(i, d) { const j = i + d; if (j < 0 || j >= S.queue.length) return; [S.queue[i], S.queue[j]] = [S.queue[j], S.queue[i]]; if (S.qi === i) S.qi = j; else if (S.qi === j) S.qi = i; save(); renderQueue(); }
function qClear() { const t = Q(); S.queue = t ? [t] : []; S.qi = t ? 0 : -1; save(); renderQueue(); }

/* ============ Избранное и плейлисты ============ */
const isFav = id => S.fav.some(t => t.id === id);
function toggleFav(id) { const t = TR[id]; if (!t) return; const i = S.fav.findIndex(x => x.id === id); if (i >= 0) S.fav.splice(i, 1); else { S.fav.unshift(t); toast('Добавлено в избранное'); } save(); syncFav(); if (cur === 'favorites') go(); }
function syncFav() { $$('[data-a=fav]').forEach(b => b.classList.toggle('on', isFav(b.dataset.id))); const c = Q(); $$('[data-act=fav]').forEach(b => b.classList.toggle('on', !!c && isFav(c.id))); }
function newPl(name) { name = (name || '').trim(); if (!name) return null; const p = { id: uid(), name, tracks: [] }; S.pls.push(p); save(); sidePl(); return p; }
function addToPl(pid, id) { const p = S.pls.find(x => x.id === pid), t = TR[id]; if (!p || !t) return; if (p.tracks.some(x => x.id === id)) return toast('Трек уже в плейлисте'); p.tracks.push(t); save(); toast('Добавлено в «' + p.name + '»'); }
function pick(id) {
  const m = $('#modal'); m.dataset.id = id;
  m.innerHTML = `<div class="sheet"><h3>Добавить в плейлист</h3>${S.pls.map(p => `<button class="item" data-pk="${p.id}">${esc(p.name)}<small>${p.tracks.length}</small></button>`).join('')}<button class="item" data-pk="new">Новый плейлист</button><button class="item mu" data-pk="x">Отмена</button></div>`;
  m.classList.add('open');
}
function sidePl() { $('#sidepl').innerHTML = S.pls.length ? S.pls.map(p => `<a data-nav="#/playlist/${p.id}">${esc(p.name)}</a>`).join('') : '<a style="color:var(--mu)" data-nav="#/playlists">Создать плейлист</a>'; }

/* ============ Рендер ============ */
const LISTS = {};
const cov = (u, c = '') => `<img class="${c}" loading="lazy" src="${esc(u || PH)}" alt="">`;
function row(t, key, i, extra = '') {
  return `<div class="row${Q()?.id === t.id ? ' cur' : ''}" data-l="${esc(key)}" data-i="${i}" data-tid="${esc(t.id)}">${cov(t.art, 'cv')}<div class="meta"><b>${esc(t.title)}</b><span>${esc(t.artist)}</span></div><span class="dur">${t.dur ? fmt(t.dur) : ''}</span>
  <button class="ib${isFav(t.id) ? ' on' : ''}" data-a="fav" data-id="${esc(t.id)}" aria-label="Избранное">${ic('heart')}</button><button class="ib" data-a="pl" data-id="${esc(t.id)}" aria-label="В плейлист">${ic('plus')}</button><button class="ib" data-a="q" data-id="${esc(t.id)}" aria-label="В очередь">${ic('queue')}</button>${extra}</div>`;
}
const rows = (list, key, rm) => { LISTS[key] = list; return `<div class="rows">${list.map((t, i) => row(t, key, i, rm ? `<button class="ib" data-a="rm" data-i="${i}" aria-label="Удалить">${ic('x')}</button>` : '')).join('')}</div>`; };
const tcards = (list, key) => { LISTS[key] = list; return `<div class="scroller">${list.map((t, i) => `<div class="card" data-l="${key}" data-i="${i}" data-tid="${esc(t.id)}">${cov(t.art)}<b>${esc(t.title)}</b><span>${esc(t.artist)}</span></div>`).join('')}</div>`; };
const acards = us => `<div class="scroller">${us.map(u => `<div class="card round" data-nav="#/artist/${esc(u.id)}">${cov(u.profile_picture?.['480x480'] || u.profile_picture?.['150x150'])}<b>${esc(u.name)}</b><span>Исполнитель</span></div>`).join('')}</div>`;
const mos = tr => { const a = tr.map(t => t.art).filter(Boolean).slice(0, 4); return a.length < 4 ? cov(a[0]) : `<div class="mos">${a.map(u => cov(u)).join('')}</div>`; };
const sec = (t, h) => `<h2 class="sh">${t}</h2>${h}`;
const state = (h) => `<div class="state">${h}</div>`;
const loading = () => state('<div class="spin"></div>Загрузка…');
const fail = (e, retry = true) => state(esc(errMsg(e)) + (retry ? '<br><button class="btn g" data-a="retry">Повторить</button>' : ''));
const playBtns = (extra = '') => `<div class="btns"><button class="btn" data-a="playall">${ic('play')}Слушать</button><button class="btn g" data-a="shufall">${ic('shuffle')}Вперемешку</button>${extra}</div>`;

let cur = 'home', rt = 0, curId = '';
const view = $('#view');
const put = (tk, h) => { if (tk === rt) view.innerHTML = h; };

async function vHome(tk) {
  const h = new Date().getHours(), g = h < 5 ? 'Доброй ночи' : h < 12 ? 'Доброе утро' : h < 18 ? 'Добрый день' : 'Добрый вечер';
  put(tk, `<h1 class="hero">${g}</h1>` + sec('Популярное на этой неделе', '<div class="scroller">' + '<i class="sk"></i>'.repeat(6) + '</div>'));
  const [a, b, c] = await Promise.allSettled([api('/tracks/trending', { time: 'week', limit: 20 }), api('/tracks/trending/underground', { limit: 20 }), api('/playlists/trending', { time: 'week', limit: 12 })]);
  if (tk !== rt) return;
  if (a.status === 'rejected' && b.status === 'rejected') return put(tk, `<h1 class="hero">${g}</h1>` + fail(a.reason));
  let o = `<h1 class="hero">${g}</h1>`;
  if (S.hist.length) o += sec('Недавно прослушанное', tcards(S.hist.slice(0, 12), 'home-hist'));
  if (a.status === 'fulfilled') {
    const tr = normL(a.value), seen = new Set(), us = [];
    (a.value || []).forEach(t => { if (t.user && !seen.has(t.user.id)) { seen.add(t.user.id); us.push(t.user); } });
    o += sec('Популярное на этой неделе', tcards(tr, 'home-trend'));
    if (us.length) o += sec('Популярные исполнители', acards(us.slice(0, 12)));
  }
  if (b.status === 'fulfilled') o += sec('Рекомендации', tcards(normL(b.value), 'home-rec'));
  if (c.status === 'fulfilled' && c.value?.length) o += sec('Музыкальные подборки', `<div class="scroller">${c.value.map(p => `<div class="card" data-nav="#/apl/${esc(p.id)}">${cov(p.artwork?.['480x480'] || p.artwork?.['150x150'])}<b>${esc(p.playlist_name)}</b><span>${esc(p.user?.name || '')}</span></div>`).join('')}</div>`);
  put(tk, o);
}
let sq = '', sT, sTok = 0;
function vSearch(tk) {
  put(tk, `<h1 class="hero">Поиск</h1><div class="search">${ic('search')}<input id="q" type="search" enterkeyhint="search" placeholder="Трек, исполнитель или название" autocomplete="off" autocapitalize="off" value="${esc(sq)}"></div><div id="sr"></div>`);
  const inp = $('#q'); inp.addEventListener('input', () => { clearTimeout(sT); sT = setTimeout(() => doSearch(inp.value), 380); });
  inp.addEventListener('keydown', e => { if (e.key === 'Enter') { clearTimeout(sT); doSearch(inp.value); inp.blur(); } });
  if (sq) doSearch(sq); else { $('#sr').innerHTML = state('Начните вводить — результаты появятся автоматически.'); if (matchMedia('(min-width:900px)').matches) inp.focus(); }
}
async function doSearch(q) {
  q = q.trim(); sq = q; const box = $('#sr'); if (!box) return;
  if (!q) { box.innerHTML = state('Начните вводить — результаты появятся автоматически.'); return; }
  const tok = ++sTok; box.innerHTML = loading();
  try {
    const [t, u] = await Promise.all([api('/tracks/search', { query: q, limit: 25 }, 120000), api('/users/search', { query: q, limit: 12 }, 120000).catch(() => [])]);
    if (tok !== sTok || !$('#sr')) return;
    const tr = normL(t); let o = '';
    if (u && u.length) o += sec('Исполнители', acards(u));
    if (tr.length) o += sec('Треки', rows(tr, 'search'));
    box.innerHTML = o || state('Ничего не найдено по запросу «' + esc(q) + '».<br>Попробуйте другое название.');
  } catch (e) { if (tok === sTok && $('#sr')) box.innerHTML = fail(e); }
}
function vLib(tk) {
  const tile = (n, ic2, t, c) => `<div class="tile" data-nav="#/${n}"><span class="ti">${ic(ic2)}</span><b>${t}</b><small>${c}</small></div>`;
  put(tk, `<h1 class="hero">Моя музыка</h1><div class="tiles">${tile('favorites', 'heart', 'Избранное', S.fav.length)}${tile('history', 'hist', 'История', S.hist.length)}${tile('playlists', 'pls', 'Плейлисты', S.pls.length)}</div>` +
    (S.pls.length ? sec('Плейлисты', plGrid()) : '') + (S.fav.length ? sec('Избранное', rows(S.fav.slice(0, 8), 'fav')) : state('Здесь появятся ваши любимые треки и плейлисты.')));
}
const plGrid = () => `<div class="grid">${S.pls.map(p => `<div class="card" data-nav="#/playlist/${p.id}">${mos(p.tracks)}<b>${esc(p.name)}</b><span>${p.tracks.length} тр.</span></div>`).join('')}</div>`;
function vFav(tk) {
  put(tk, `<h1 class="hero">Избранное</h1>` + (S.fav.length ? `<p class="sub">${S.fav.length} тр.</p>${playBtns()}${rows(S.fav, 'fav')}` : state('Нажмите на сердечко рядом с треком, чтобы добавить его сюда.')));
}
function vPls(tk) {
  put(tk, `<h1 class="hero">Плейлисты</h1><div class="btns"><button class="btn" data-a="newpl">${ic('plus')}Новый плейлист</button></div>` + (S.pls.length ? plGrid() : state('Плейлистов пока нет.')));
}
function vPl(tk, id) {
  const p = S.pls.find(x => x.id === id); if (!p) return put(tk, state('Плейлист не найден.'));
  put(tk, `<div class="head">${mos(p.tracks)}<div><h1>${esc(p.name)}</h1><p>${p.tracks.length} тр.</p></div></div>${playBtns(`<button class="btn g" data-a="renpl">${ic('edit')}Переименовать</button><button class="btn g" data-a="delpl">${ic('trash')}Удалить</button>`)}` + (p.tracks.length ? rows(p.tracks, 'pl:' + id, true) : state('Плейлист пуст. Добавляйте треки кнопкой «+» в поиске и на главной.')));
}
function vHist(tk) {
  put(tk, `<h1 class="hero">История</h1>` + (S.hist.length ? `<div class="btns"><button class="btn g" data-a="clearhist">${ic('trash')}Очистить историю</button></div>${rows(S.hist, 'hist')}` : state('Вы пока ничего не слушали.')));
}
async function vArtist(tk, id) {
  put(tk, loading());
  try {
    const [u, t] = await Promise.all([api('/users/' + encodeURIComponent(id)), api('/users/' + encodeURIComponent(id) + '/tracks', { sort: 'plays', limit: 30 })]);
    const tr = normL(t); const pic = u.profile_picture?.['480x480'] || u.profile_picture?.['150x150'];
    put(tk, `<div class="head">${cov(pic)}<div><h1>${esc(u.name)}</h1><p>${u.follower_count != null ? u.follower_count + ' подписчиков · ' : ''}${u.track_count != null ? u.track_count + ' тр.' : ''}</p></div></div>` + (tr.length ? playBtns() + sec('Популярные треки', rows(tr, 'artist')) : state('Нет доступных треков.')));
  } catch (e) { put(tk, fail(e)); }
}
async function vApl(tk, id) {
  put(tk, loading());
  try {
    const [p, t] = await Promise.all([api('/playlists/' + encodeURIComponent(id)), api('/playlists/' + encodeURIComponent(id) + '/tracks')]);
    const pl = Array.isArray(p) ? p[0] : p, tr = normL(t);
    put(tk, `<div class="head">${cov(pl?.artwork?.['480x480'] || tr[0]?.art)}<div><h1>${esc(pl?.playlist_name || 'Подборка')}</h1><p>${esc(pl?.user?.name || '')} · ${tr.length} тр.</p></div></div>` + (tr.length ? playBtns() + rows(tr, 'apl') : state('Нет доступных треков.')));
  } catch (e) { put(tk, fail(e)); }
}
function vSet(tk) {
  const s = S.set, seg = (k, opts) => `<div class="seg">${opts.map(([v, l]) => `<button data-set="${k}" data-v="${v}" class="${s[k] === v ? 'on' : ''}">${l}</button>`).join('')}</div>`;
  const cols = { silver: '#c9ccd1', purple: '#8b6cf0', blue: '#3b82f6', red: '#e5484d', emerald: '#10b981' };
  put(tk, `<h1 class="hero">Настройки</h1>
  <div class="set"><span>Тема</span>${seg('theme', [['black', 'Black'], ['graphite', 'Graphite'], ['white', 'White']])}</div>
  <div class="set"><span>Акцентный цвет</span><div class="sw">${Object.entries(cols).map(([k, c]) => `<button data-set="accent" data-v="${k}" class="${s.accent === k ? 'on' : ''}" style="background:${c}" aria-label="${k}"></button>`).join('')}</div></div>
  <div class="set"><span>Громкость</span><input type="range" id="vol2" min="0" max="1" step="0.01" value="${s.vol}" style="width:160px"></div>
  <div class="set"><span>Плотность списков</span>${seg('compact', [[false, 'Обычная'], [true, 'Компактная']])}</div>
  <div class="set"><span>История прослушивания</span><button class="btn g" data-a="clearhist">Очистить</button></div>
  <div class="set"><span>Сбросить настройки</span><button class="btn g" data-a="reset">Сбросить</button></div>
  <p class="sub" style="margin-top:24px">NOIR WAVE · музыка и обложки — Audius. На iPhone громкость регулируется кнопками устройства.</p>`);
  const v = $('#vol2'); paintRange(v); v.addEventListener('input', () => setVol(+v.value));
}

const R = { home: vHome, search: vSearch, library: vLib, favorites: vFav, playlists: vPls, history: vHist, settings: vSet };
const NAV = [['home', 'Главная'], ['search', 'Поиск'], ['library', 'Моя музыка'], ['favorites', 'Избранное'], ['playlists', 'Плейлисты'], ['history', 'История'], ['settings', 'Настройки']];
const ICN = { home: 'home', search: 'search', library: 'lib', favorites: 'fav', playlists: 'pls', history: 'hist', settings: 'set' };
function go() {
  const parts = (location.hash || '#/home').slice(2).split('/'); let n = parts[0] || 'home'; curId = decodeURIComponent(parts[1] || '');
  rt++; cur = n; const tk = rt;
  const top = { playlist: 'playlists', artist: 'home', apl: 'home' }[n] || n;
  $$('[data-r]').forEach(a => a.classList.toggle('on', a.dataset.r === top));
  document.body.classList.remove('np-open'); $('#main').scrollTop = 0;
  if (n === 'playlist') vPl(tk, curId); else if (n === 'artist') vArtist(tk, curId); else if (n === 'apl') vApl(tk, curId);
  else (R[n] || R.home)(tk);
}
const paintRange = r => r.style.setProperty('--p', (r.value - r.min) / (r.max - r.min) * 100 + '%');
function setVol(v) { S.set.vol = v; au.volume = v; $('#vol').value = v; paintRange($('#vol')); save(); }
function applySettings() {
  const r = document.documentElement; r.dataset.theme = S.set.theme; r.dataset.accent = S.set.accent;
  document.body.classList.toggle('compact', !!S.set.compact);
  $('meta[name=theme-color]').content = { black: '#000000', graphite: '#141517', white: '#e9e9e7' }[S.set.theme];
}
let tt; function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('show'), 2200); }

/* ============ События ============ */
const ACT = { play: togglePlay, prev, next: () => next(), shuffle() { S.shuf = !S.shuf; save(); updateUI(); }, repeat() { S.rep = (S.rep + 1) % 3; save(); updateUI(); }, fav() { const c = Q(); if (c) toggleFav(c.id); } };
document.addEventListener('click', e => {
  const t = e.target;
  const act = t.closest('[data-act]'); if (act) return ACT[act.dataset.act]?.();
  const pk = t.closest('[data-pk]');
  if (pk) {
    const m = $('#modal'), id = m.dataset.id, v = pk.dataset.pk;
    if (v === 'new') { const p = newPl(prompt('Название плейлиста')); if (p) addToPl(p.id, id); } else if (v !== 'x') addToPl(v, id);
    m.classList.remove('open'); if (cur === 'playlists' || cur === 'library') go(); return;
  }
  if (t.id === 'modal') return t.classList.remove('open');
  const a = t.closest('[data-a]');
  if (a) {
    const d = a.dataset, k = d.a;
    const list = () => cur === 'playlist' ? S.pls.find(p => p.id === curId)?.tracks || [] : cur === 'favorites' ? S.fav : cur === 'history' ? S.hist : (LISTS[$('.row[data-l]', view)?.dataset.l] || []);
    switch (k) {
      case 'fav': toggleFav(d.id); break; case 'pl': pick(d.id); break; case 'q': qAdd(d.id); break;
      case 'rm': { const p = S.pls.find(x => x.id === curId); if (p) { p.tracks.splice(+d.i, 1); save(); go(); } break; }
      case 'open': document.body.classList.add('np-open'); break; case 'close': document.body.classList.remove('np-open'); break;
      case 'qup': qMove(+d.i, -1); break; case 'qdn': qMove(+d.i, 1); break; case 'qrm': qRemove(+d.i); break; case 'qclear': qClear(); break;
      case 'retry': go(); break;
      case 'playall': { const l = list(); if (l.length) playList(l, 0); break; }
      case 'shufall': { const l = list(); if (l.length) { S.shuf = true; playList(l, Math.floor(Math.random() * l.length)); } break; }
      case 'newpl': { const p = newPl(prompt('Название плейлиста')); if (p) location.hash = '#/playlist/' + p.id; break; }
      case 'renpl': { const p = S.pls.find(x => x.id === curId), n = p && prompt('Новое название', p.name); if (n && n.trim()) { p.name = n.trim(); save(); sidePl(); go(); } break; }
      case 'delpl': if (confirm('Удалить плейлист?')) { S.pls = S.pls.filter(x => x.id !== curId); save(); sidePl(); location.hash = '#/playlists'; } break;
      case 'clearhist': if (confirm('Очистить историю?')) { S.hist = []; save(); go(); toast('История очищена'); } break;
      case 'reset': if (confirm('Сбросить настройки?')) { S.set = { ...DEF.set }; save(); applySettings(); setVol(S.set.vol); go(); } break;
    }
    return;
  }
  const s = t.closest('[data-set]'); if (s) { let v = s.dataset.v; if (v === 'true' || v === 'false') v = v === 'true'; S.set[s.dataset.set] = v; save(); applySettings(); go(); return; }
  const q = t.closest('[data-qi]'); if (q) { S.qi = +q.dataset.qi; playCur(); return; }
  const n = t.closest('[data-nav]'); if (n) { location.hash = n.dataset.nav; return; }
  const l = t.closest('[data-l]'); if (l) { const li = LISTS[l.dataset.l]; if (li) { const tr = li[+l.dataset.i]; if (tr.ok === false) return toast('Трек недоступен'); playList(li, +l.dataset.i); } }
});
document.addEventListener('error', e => { const i = e.target; if (i.tagName === 'IMG' && !i.dataset.f) { i.dataset.f = 1; i.src = PH; } }, true);
$$('.seek').forEach(r => {
  r.addEventListener('input', () => { r.dragging = true; paintRange(r); const d = au.duration || Q()?.dur; if (d) $$('[data-np=cur]').forEach(e => e.textContent = fmt(r.value / 1000 * d)); });
  r.addEventListener('change', () => { r.dragging = false; const d = au.duration; if (d && isFinite(d)) au.currentTime = r.value / 1000 * d; });
});
$('#vol').addEventListener('input', e => setVol(+e.target.value));
window.addEventListener('hashchange', go);
document.addEventListener('keydown', e => { if (/INPUT|TEXTAREA/.test(e.target.tagName)) return; if (e.code === 'Space') { e.preventDefault(); togglePlay(); } else if (e.code === 'ArrowRight' && e.shiftKey) next(); else if (e.code === 'ArrowLeft' && e.shiftKey) prev(); });

/* ============ Старт ============ */
function init() {
  load(); S.queue = S.queue.filter(t => t && t.id); S.fav = S.fav.filter(t => t && t.id); [...S.queue, ...S.fav, ...S.hist, ...S.pls.flatMap(p => p.tracks)].forEach(t => { if (t && t.id) TR[t.id] = t; });
  if (S.qi >= S.queue.length) S.qi = S.queue.length - 1;
  const links = NAV.map(([n, l]) => `<a data-nav="#/${n}" data-r="${n}">${ic(ICN[n])}${l}</a>`).join('');
  $('#links').innerHTML = links; $('#tabs').innerHTML = NAV.filter(([n]) => !['playlists', 'history'].includes(n)).map(([n, l]) => `<a data-nav="#/${n}" data-r="${n}">${ic(ICN[n])}${l}</a>`).join('');
  const ctl = `<button class="ib" data-act="shuffle" aria-label="Shuffle">${ic('shuffle')}</button><button class="ib" data-act="prev" aria-label="Предыдущий">${ic('prev')}</button><button class="ib pp" data-act="play" aria-label="Play/Pause">${ic('play')}${ic('pause')}</button><button class="ib" data-act="next" aria-label="Следующий">${ic('next')}</button><button class="ib" data-act="repeat" aria-label="Repeat">${ic('repeat')}</button>`;
  $$('[data-slot=ctl]').forEach(e => e.innerHTML = ctl);
  $$('[data-act=fav]').forEach(b => b.innerHTML = ic('heart'));
  $$('[data-act=play]:not(.pp)').forEach(b => b.innerHTML = ic('play') + ic('pause')); $$('[data-act=next]:not(.pp)').forEach(b => { if (!b.innerHTML) b.innerHTML = ic('next'); });
  $('#closeNow').innerHTML = ic('down'); $('#expand').innerHTML = ic('up'); $('#volic').innerHTML = ic('vol');
  applySettings(); au.volume = S.set.vol; $('#vol').value = S.set.vol; paintRange($('#vol'));
  sidePl(); renderQueue(); updateUI(); setupMedia(); go();
  setTimeout(() => $('#splash').classList.add('off'), 700);
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('service-worker.js').catch(() => { });
}
init();
})();
