{
const $ = i => document.getElementById(i), S = [1, 2, 3], W = '日月火水木金土';
const p2 = n => String(n).padStart(2, '0'), iso = t => t.getFullYear() + '-' + p2(t.getMonth() + 1) + '-' + p2(t.getDate()), today = () => iso(new Date());
const dt = d => { const [y, m, x] = d.split('-').map(Number); return new Date(y, m - 1, x); }, add = (d, n) => { const t = dt(d); t.setDate(t.getDate() + n); return iso(t); };
const jd = d => { const t = dt(d); return `${t.getMonth() + 1}月${t.getDate()}日（${W[t.getDay()]}）`; };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const len = s => window.Intl?.Segmenter ? [...new Intl.Segmenter('ja').segment(s)].length : [...s].length;
const ls = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch {} } };
const why = e => {
  const t = (e?.message || '') + (e?.code || '') + (e?.error || '');
  if (e?.jp) return e.jp;
  if (/invalid.*credentials/i.test(t)) return 'パスワードが違います。';
  if (/23505/.test(t)) return 'この日はもう写真があります。';
  if (/quota|exceeded|413/i.test(t)) return '保存できる容量がいっぱいの可能性があります。';
  if (/rate limit|429/i.test(t)) return '続けて試したため止まりました。少し待ってからお試しください。';
  return 'うまくいきませんでした。通信を確認して、もう一度お試しください。';
};
const say = t => { $('msg').textContent = t || (store.demo ? '見本です。追加した写真は閉じると消えます。' : ''); $('msg').hidden = !$('msg').textContent; };

let names = {}, me = +ls.get('me') || 0, Y, M, day = '', got = new Map(), on = false;
{ const t = new Date(); Y = t.getFullYear(); M = t.getMonth() + 1; }
const rec = (d, s) => got.get(d + '-' + s), nm = s => names[s] || ['上の段', '中の段', '下の段'][s - 1], ym = () => Y + '-' + p2(M);

// ---- 写真の表示（blob URL は使い回す）
const urls = new Map();
const src = (p, keep) => { if (!urls.has(p)) { const q = store.blob(p, keep).then(b => URL.createObjectURL(b)); q.catch(() => urls.delete(p)); urls.set(p, q); } return urls.get(p); };
const forget = ps => ps.forEach(p => { urls.get(p)?.then(u => URL.revokeObjectURL(u)).catch(() => {}); urls.delete(p); });
const fill = root => root.querySelectorAll('img[data-p]').forEach(im => src(im.dataset.p, im.dataset.k).then(u => { im.src = u; im.style.visibility = ''; }).catch(() => { im.alt = '読み込めません'; im.style.visibility = ''; }));
const img = (p, keep, alt) => `<img data-p="${esc(p)}" ${keep ? 'data-k="1"' : ''} alt="${esc(alt || '')}" style="visibility:hidden">`;

// 表示する人。0 はみんな
let only = +ls.get('only') || 0; if (!S.includes(only)) only = 0;
const V = () => only ? [only] : S;
// カレンダーは月で区切らず、最初の写真の月から今日までが1本につながる。2026年12月1日を左端にそろえ、並びはずっと変わらない
const ZERO = dt('2026-12-01'), idx = d => Math.round((dt(d) - ZERO) / 864e5), at = i => iso(new Date(2026, 11, 1 + i)), cal = $('cal'), cells = new Map(), html = new Map();
const back = d => at(Math.floor(idx(d.slice(0, 7) + '-01') / 10) * 10);
let from = back(add(today().slice(0, 7) + '-01', -1)), frame = '', atEnd = true, topD = '';
const toEnd = () => { cal.scrollTop = 1e7; look(); };
const toTop = d => { const c = cells.get(d); if (c) cal.scrollTop = c.offsetTop - cal.firstChild.offsetTop; look(); };
// 見えている範囲の写真だけを表示する（何年分あっても重くならないように）
const eye = new IntersectionObserver(L => L.forEach(e => {
  if (!cells.has(e.target.dataset.d)) return;
  if (e.isIntersecting) fill(e.target); else e.target.querySelectorAll('img[src]').forEach(m => { m.removeAttribute('src'); m.style.visibility = 'hidden'; });
}), { root: cal, rootMargin: '120% 0px' });
function cell(i, t) {
  const d = at(i), [, m, x] = d.split('-').map(Number), any = V().some(s => rec(d, s)), w = W[dt(d).getDay()];
  return `<button class="d${any ? '' : ' no'}${d === t ? ' now' : ''}" data-d="${d}" ${d > t ? 'disabled' : ''} aria-label="${m}月${x}日 ${w}曜日 写真${V().filter(s => rec(d, s)).length}枚"><b>${x === 1 ? m + '/1' : x}<small>${w}</small></b>` +
    V().map(s => { const r = rec(d, s); return r ? `<span class="p">${img(r.thumb, 1)}</span>` : `<span></span>`; }).join('') + '</button>';
}
function draw() {
  const t = today(), n = only ? 2 : 5; for (const k of got.keys()) if (k.slice(0, 10) < from) from = back(k.slice(0, 10));
  $('tabs').innerHTML = [0, ...S].map(s => `<button data-s="${s}" aria-pressed="${s === only}">${s ? esc(nm(s)) : 'みんな'}</button>`).join(''); cal.className = only ? 'one' : '';
  const a = idx(from), z = Math.ceil((idx(t) + 1) / n) * n, f = [a, z, only].join();
  if (f !== frame) { // 日が増えた・人を切り替えた時だけ全部を作り直し、見ていた場所に戻す
    const keep = topD, end = atEnd; frame = f; eye.disconnect(); cells.clear(); html.clear(); let h = '';
    for (let i = a; i < z; i++) { const c = cell(i, t); html.set(at(i), c); h += c; }
    cal.innerHTML = h; for (const c of cal.children) { cells.set(c.dataset.d, c); eye.observe(c); }
    end || !keep ? toEnd() : toTop(keep);
  } else for (let i = a; i < z; i++) {
    const d = at(i), c = cell(i, t); if (html.get(d) === c) continue;
    const o = cells.get(d); html.set(d, c); o.insertAdjacentHTML('afterend', c); const e = o.nextSibling; cells.set(d, e); eye.unobserve(o); o.remove(); eye.observe(e);
  }
  look(); if ($('day').open) drawDay();
}
// 今見えている場所から「◯年◯月」を決める。見えている最後の日（今日まで）の月
function look() {
  const n = only ? 2 : 5, C = cal.children; if (!C.length) return;
  const y0 = C[0].offsetTop, step = C.length > n ? C[n].offsetTop - y0 : cal.clientHeight, row = Math.max(0, Math.round(cal.scrollTop / (step || 1)));
  atEnd = cal.scrollTop >= cal.scrollHeight - cal.clientHeight - step * .4; topD = C[Math.min(C.length - 1, row * n)].dataset.d;
  const e = C[Math.min(C.length - 1, row * n + 9)].dataset.d, l = e > today() ? today() : e;
  Y = +l.slice(0, 4); M = +l.slice(5, 7); $('ttl').textContent = `${Y}年${M}月`; $('next').disabled = atEnd;
}
let wait = 0, area = '';
const span = () => [add(topD, -15).slice(0, 7) + '-01', add(topD, 25)].map((d, i) => i ? iso(new Date(+d.slice(0, 4), +d.slice(5, 7), 0)) : d);
cal.addEventListener('scroll', () => { look(); clearTimeout(wait); wait = setTimeout(() => { if (on && span().join() !== area) load(); }, 150); }, { passive: true });
new ResizeObserver(() => { atEnd ? toEnd() : topD && toTop(topD); }).observe(cal);
let hearts = null; // 日付-段 → いいねした人。null は「いいね」がまだ使えないとき
let turn = 0;
async function load() {
  const k = ++turn, [a, b] = span(); area = a + ',' + b;
  try {
    const L = await store.list(a, b); if (k !== turn) return;
    for (const x of [...got.keys()]) if (x >= a && x.slice(0, 10) <= b) got.delete(x);
    L.forEach(r => got.set(r.d + '-' + r.slot, r)); say(''); draw();
    store.likes(a, b).then(H => {
      if (k !== turn || busyLike) return; hearts ||= new Map();
      for (const x of [...hearts.keys()]) if (x >= a && x.slice(0, 10) <= b) hearts.delete(x);
      H.forEach(r => { const x = r.d + '-' + r.slot; hearts.set(x, (hearts.get(x) || new Set()).add(r.who)); }); drawLikes();
    }).catch(() => {});
  } catch (e) { if (k === turn) area = '', say('最新の写真を読み込めませんでした。通信を確認してください。'); }
}
// 前の月・次の月の1日へ動かす
const move = n => { const d = iso(new Date(Y, M - 1 + n, 1)); if (d > today()) return toEnd(); if (d < from) { from = back(d); draw(); } toTop(d); };
$('prev').onclick = () => move(-1); $('next').onclick = () => move(1);
function choose(s) { if (s === only) return; only = s; ls.set('only', s || null); draw(); }
$('tabs').onclick = e => { const b = e.target.closest('button'); if (b) choose(+b.dataset.s); };
let sx = 0, sy = 0;
$('cal').addEventListener('touchstart', e => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
$('cal').addEventListener('touchend', e => { const x = e.changedTouches[0].clientX - sx, y = e.changedTouches[0].clientY - sy; if (Math.abs(x) > 60 && Math.abs(x) > 2 * Math.abs(y)) { e.preventDefault(); move(x > 0 ? -1 : 1); } });
$('cal').onclick = e => { const b = e.target.closest('button'); if (b && !b.disabled) openDay(b.dataset.d); };

// ---- 1日の画面
let sure = false, lastDay = '';
function openDay(d) { day = d; sure = false; lastDay = ''; drawDay(); if (!$('day').open) $('day').showModal(); $('day').scrollTop = 0; }
function drawDay() {
  $('dT').textContent = jd(day);
  const h = V().map(s => {
    const r = rec(day, s), own = s === me;
    return `<section class="card"><div class="hd"><b>${esc(nm(s))}</b></div>` + (r ? `<div class="ph"><div>${img(r.path, 0, nm(s) + 'の写真')}</div><p>${esc(r.comment)}</p><div class="lk" data-s="${s}"></div></div>${own ? `<div class="two"><button class="sub" data-a="edit">変更</button><button class="sub" data-a="del">${sure ? '本当に削除' : '削除'}</button></div><p class="err" id="dE"></p>` : ''}`
      : `<div class="none">${own ? '<button class="go" data-a="add">写真を追加</button>' : 'まだ写真がありません'}</div>`) + '</section>';
  }).join('');
  if (h !== lastDay) { lastDay = h; $('dL').innerHTML = h; fill($('dL')); }
  drawLikes();
}
// ---- いいね。家族の写真のハートを押すと送る。もう一度押すと取り消す
let busyLike = false;
const HEART = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5C5.5 15.8 2.6 12.3 2.6 8.6 2.6 5.8 4.8 3.7 7.4 3.7c1.9 0 3.6 1.1 4.6 2.8 1-1.7 2.7-2.8 4.6-2.8 2.6 0 4.8 2.1 4.8 4.9 0 3.7-2.9 7.2-9.4 11.9z"/></svg>';
function drawLikes() {
  $('dL').querySelectorAll('.lk').forEach(b => {
    const s = +b.dataset.s, W = hearts?.get(day + '-' + s) || new Set(), mine = W.has(me), who = S.filter(x => W.has(x)).map(x => esc(nm(x))).join('・');
    const h = !hearts || (s === me && !W.size) ? '' : (s === me ? `<i class="on">${HEART}</i>` : `<button data-a="like" data-s="${s}" class="${mine ? 'on' : ''}" aria-pressed="${mine}" aria-label="いいね">${HEART}</button>`) + `<span>${who}</span>`;
    if (b.innerHTML !== h) b.innerHTML = h;
  });
}
async function like(s) {
  if (busyLike || !me) return; busyLike = true; const d = day, k = d + '-' + s, W = hearts.get(k) || new Set(), yes = !W.has(me), set = v => { v ? W.add(me) : W.delete(me); hearts.set(k, W); if (day === d) drawLikes(); };
  set(yes); if (yes) $('dL').querySelector(`.lk[data-s="${s}"] button`)?.classList.add('pop');
  try { await store.like(d, s, me, yes); } catch { set(!yes); const n = $('dL').querySelector(`.lk[data-s="${s}"] span`); if (n && day === d) n.textContent = '送れませんでした。もう一度押してください。'; } finally { busyLike = false; }
}
// 左右スワイプで、写真がある前後の日へめくる。月をまたいでも探す
let flip = false;
async function seek(n) {
  const near = L => { const D = L.filter(r => V().includes(r.slot) && (n > 0 ? r.d > day : r.d < day)).map(r => r.d).sort(); return n > 0 ? D[0] : D[D.length - 1]; };
  const here = near([...got.values()].filter(r => r.d.slice(0, 7) === day.slice(0, 7))); if (here) return here;
  const [y, m] = day.split('-').map(Number), a = n > 0 ? iso(new Date(y, m, 1)) : iso(new Date(y, m - 13, 1)), b = n > 0 ? today() : iso(new Date(y, m - 1, 0));
  if (a > b) return; const L = await store.list(a, b), d = near(L); if (!d) return;
  L.filter(r => r.d.slice(0, 7) === d.slice(0, 7)).forEach(r => got.set(r.d + '-' + r.slot, r)); return d;
}
const slide = (x, ms, o = 1) => { const c = $('dL').style; c.transition = ms ? `transform ${ms}ms ease-out,opacity ${ms}ms` : 'none'; c.transform = x ? `translateX(${x}px)` : ''; c.opacity = o; if (!ms) $('dL').offsetWidth; return new Promise(ok => setTimeout(ok, ms)); };
async function turnDay(n) {
  if (flip) return; flip = true; const w = $('day').clientWidth, from = day;
  try {
    const d = await seek(n).catch(() => null);
    if (!d || !$('day').open || day !== from) { await slide(0, 200); return; }
    const big = Promise.all(V().map(s => rec(d, s)).filter(Boolean).map(r => src(r.path).catch(() => {})));
    await slide(-n * w, 170, .3); await Promise.race([big, new Promise(ok => setTimeout(ok, 500))]);
    if (!$('day').open) return;
    openDay(d); draw(); const c = cells.get(d); if (c) { const y = c.offsetTop - cal.firstChild.offsetTop; if (y < cal.scrollTop - 9 || y + c.offsetHeight > cal.scrollTop + cal.clientHeight + 9) toTop(d); }
    await slide(n * w * .5, 0, .3); await slide(0, 190);
  } finally { if (!$('day').open) slide(0, 0); flip = false; }
}
let tx = 0, ty = 0, hold = 0; // hold: 0=待ち 1=横めくり中 2=縦スクロールなど
$('day').addEventListener('touchstart', e => { hold = flip || e.touches.length > 1 || (window.visualViewport?.scale || 1) > 1.05 ? 2 : 0; tx = e.touches[0].clientX; ty = e.touches[0].clientY; }, { passive: true });
$('day').addEventListener('touchmove', e => {
  const x = e.touches[0].clientX - tx, y = e.touches[0].clientY - ty;
  if (!hold && Math.hypot(x, y) > 9) hold = Math.abs(x) > 1.3 * Math.abs(y) ? 1 : 2;
  if (hold === 1) { if (e.cancelable) e.preventDefault(); slide(x, 0); }
}, { passive: false });
$('day').addEventListener('touchend', e => { if (hold !== 1) return; hold = 2; const x = e.changedTouches[0].clientX - tx; Math.abs(x) > 50 ? turnDay(x < 0 ? 1 : -1) : slide(0, 180); });
$('day').addEventListener('touchcancel', () => { if (hold === 1) slide(0, 180); hold = 2; });
$('day').addEventListener('keydown', e => { if (e.key === 'ArrowLeft') turnDay(-1); if (e.key === 'ArrowRight') turnDay(1); });
$('dL').onclick = async e => {
  const q = e.target.closest('[data-a]'), a = q?.dataset.a; if (!a) return; const r = rec(day, me);
  if (a === 'like') return like(+q.dataset.s);
  if (a === 'add') return pick(day);
  if (a === 'edit') return openEdit(day);
  if (!sure) { sure = true; return drawDay(); }
  e.target.disabled = true;
  try { await store.remove(day, me); got.delete(day + '-' + me); hearts?.delete(day + '-' + me); sure = false; draw(); drop(r); } catch (x) { $('dE').textContent = why(x); e.target.disabled = false; }
};

// ---- 追加・変更
// セピア色にする。見本表示の CSS sepia(1) と同じ計算
function brown(g, A, B) {
  const I = g.getImageData(0, 0, A, B), p = I.data;
  for (let i = 0; i < p.length; i += 4) { const r = p[i], v = p[i + 1], b = p[i + 2]; p[i] = .393 * r + .769 * v + .189 * b; p[i + 1] = .349 * r + .686 * v + .168 * b; p[i + 2] = .272 * r + .534 * v + .131 * b; }
  g.putImageData(I, 0, 0);
}
// 箱ぼかしを2回かける関数を作る
function blurrer(A, B) {
  const T = new Float32Array(A * B);
  return (S, r) => {
    const D = Float32Array.from(S), w = 2 * r + 1;
    for (let q = 0; q < 2; q++) {
      for (let y = 0; y < B; y++) { const o = y * A; let s = 0; for (let x = -r; x <= r; x++) s += D[o + Math.min(A - 1, Math.max(0, x))]; for (let x = 0; x < A; x++) { T[o + x] = s / w; s += D[o + Math.min(A - 1, x + r + 1)] - D[o + Math.max(0, x - r)]; } }
      for (let x = 0; x < A; x++) { let s = 0; for (let y = -r; y <= r; y++) s += T[Math.min(B - 1, Math.max(0, y)) * A + x]; for (let y = 0; y < B; y++) { D[y * A + x] = s / w; s += T[Math.min(B - 1, y + r + 1) * A + x] - T[Math.max(0, y - r) * A + x]; } }
    }
    return D;
  };
}
// マンガ風にする。なめらかにして輪郭線を引き、暗さを「白・点々・黒」に分ける
function manga(g, A, B) {
  const I = g.getImageData(0, 0, A, B), p = I.data, n = A * B, z = Math.max(A, B) / 1280, L = new Float32Array(n), H = new Uint32Array(256);
  for (let i = 0, k = 0; i < n; i++, k += 4) { L[i] = .299 * p[k] + .587 * p[k + 1] + .114 * p[k + 2]; H[L[i] | 0]++; }
  // 明るさをそろえる（暗い写真でもつぶれないように）
  const at = q => { let s = 0, v = 0; while (v < 255 && (s += H[v]) < n * q) v++; return v; }, lo = at(.01), hi = Math.max(at(.985), lo + 40), mid = Math.min(.85, Math.max(.15, (at(.5) - lo) / (hi - lo))), gm = Math.min(1.25, Math.max(.6, Math.log(.56) / Math.log(mid)));
  for (let i = 0; i < n; i++) L[i] = Math.pow(Math.min(1, Math.max(0, (L[i] - lo) / (hi - lo))), gm);
  const blur = blurrer(A, B);
  const R = v => Math.max(1, Math.round(v * z)), a = blur(L, R(1.2)), b = blur(L, R(4)), t = blur(L, R(3)), far = blur(L, R(26)), pitch = Math.max(5, 9 * z), c = Math.PI / pitch * Math.SQRT1_2 * 2;
  const st = (x, e, f) => { x = Math.min(1, Math.max(0, (x - e) / (f - e))); return x * x * (3 - 2 * x); };
  // 輪郭線。上下左右に1点ずつ広げて太くする（小さい写真では控えめに）
  const E = new Float32Array(n), fat = Math.min(1, z * 1.1); for (let i = 0; i < n; i++) E[i] = st(b[i] - a[i], .022, .055);
  for (let y = 0, i = 0; y < B; y++) for (let x = 0; x < A; x++, i++) {
    const line = 1 - Math.max(E[i], fat * Math.max(E[y * A + Math.max(0, x - 1)], E[y * A + Math.min(A - 1, x + 1)], E[Math.max(0, y - 1) * A + x], E[Math.min(B - 1, y + 1) * A + x])), v = t[i] - .13 * st(far[i], .66, .95), k = i * 4, w = (2 + Math.cos((x + y) * c) + Math.cos((x - y) * c)) / 4;
    let s = 1;
    if (v < .91) { const ink = v < .3 ? .54 : v < .48 ? .37 : v < .68 ? .22 : .11, e = 1 - ink; s = 1 - st(w, e - .12, e + .12); }
    const o = Math.min(s, line, st(v, .13, .19)) * 238 + 17; p[k] = p[k + 1] = p[k + 2] = o;
  }
  g.putImageData(I, 0, 0);
}
// 夜景を感動的に。空は深い夕暮れの色に沈め、明かりはあたたかく大きくにじませ、強い光には小さなきらめきを足す
function night(g, A, B) {
  const I = g.getImageData(0, 0, A, B), p = I.data, n = A * B, z = Math.max(A, B) / 1280, blur = blurrer(A, B), cl = x => x < 0 ? 0 : x > 1 ? 1 : x, st = (x, e, f) => { x = cl((x - e) / (f - e)); return x * x * (3 - 2 * x); }, R = v => Math.max(1, Math.round(v * z)), F = f => { const S = new Float32Array(n); for (let i = 0; i < n; i++) S[i] = f(i); return S; };
  // 境目を残すぼかし
  const keep = (S, r, e) => { const m = blur(S, r), q = blur(F(i => S[i] * S[i]), r), a = F(i => { const v = Math.max(0, q[i] - m[i] * m[i]); return v / (v + e); }), b = blur(F(i => m[i] * (1 - a[i])), r), c = blur(a, r); return F(i => c[i] * S[i] + b[i]); };
  const Y = F(i => (.299 * p[i * 4] + .587 * p[i * 4 + 1] + .114 * p[i * 4 + 2]) / 255), L = keep(Y, R(2), .0005), U = blur(F(i => p[i * 4] / 255 - Y[i]), R(1.4)), V = blur(F(i => p[i * 4 + 2] / 255 - Y[i]), R(1.4)), base = keep(L, R(28), .004);
  let mean = 0; for (let i = 0; i < n; i++) mean += base[i]; mean /= n; const up = Math.min(.95, Math.max(.55, .5 + mean));
  const O = [0, 1, 2].map(() => new Float32Array(n)), G = [0, 1, 2].map(() => new Float32Array(n)), wide = blur(Y, R(9)), fine = blur(Y, R(2)), lamp = new Uint8Array(n), blue = F(i => st((V[i] - U[i]) / (L[i] + V[i] + .05), .05, .5)), near = blur(blue, R(10));
  for (let i = 0; i < n; i++) {
    const h = (i / A | 0) / B, warm = st(U[i] - V[i], .03, .2), spot = st(Y[i] - fine[i], .05, .14), sign = st(V[i] - U[i], .4, .58) * st(Y[i] - wide[i], .03, .12), cool = Math.max(blue[i], st(near[i], .08, .36) * (1 - warm) * st(Y[i], .3, .5) * (1 - st(Y[i], .82, .95)) * (1 - spot * st(Y[i], .74, .88))), b = base[i], even = cool * (1 - sign), lift = Math.pow(cl(b), up) * (1 - even) + Math.pow(cl(L[i]), up) * even, d = (L[i] - b) * (1 - even);
    // 青い空ほど、上にいくほど深く沈める
    let y = cl((lift + d * 1.45) * (1 - cool * (1 - .95 * sign) * st(L[i], .12, .5) * (.56 - .3 * st(h, .1, .6))));
    y += .34 * (y * y * (3 - 2 * y) - y);
    const k = Math.min(2.4, (y + .02) / (L[i] + .02)) * (1.3 + .35 * warm + .75 * cool), u = U[i] * k, v = V[i] * k, w = -(.299 * u + .114 * v) / .587, dk = 1 - st(y, .02, .4);
    O[0][i] = y + u + .035 * warm * y + .1 * cool * y + .004 * dk; O[1][i] = y + w - .07 * cool * y - .006 * dk; O[2][i] = y + v + .03 * dk + .1 * cool * y;
    // 光っている所だけを集める（明るい空は入れない）
    const gap = (1 - Math.max(spot, warm)) * st(near[i], .02, .1); if (Math.max(spot, warm) > .35 && wide[i] < .7 && Y[i] - wide[i] > .16) lamp[i] = 1;
    const s = (1 - gap) * (1 - .75 * st(wide[i], .6, .78)) * (st(Y[i] - wide[i], .1, .34) * st(Y[i], .5, .85) * (1 - .9 * cool) + .5 * st(Y[i], .8, 1) * (1 - st(wide[i], .62, .8)) * (1 - cool) * (1 - st(near[i], .1, .3) * (1 - st(Y[i], .82, .95))));
    G[0][i] = s; G[1][i] = s * (.62 + .2 * (1 - warm)); G[2][i] = s * (.22 + .3 * (1 - warm));
  }
  const g1 = G.map(x => blur(x, R(3))), g2 = G.map(x => blur(x, R(13))), g3 = G.map(x => blur(x, R(46)));
  for (let y = 0, i = 0; y < B; y++) for (let x = 0; x < A; x++, i++) {
    const e = Math.hypot(x / A - .5, (y / B - .5) * .9), vg = 1 - .42 * st(e, .36, .74);
    for (let j = 0; j < 3; j++) p[i * 4 + j] = 255 * (1 - (1 - cl(O[j][i] * vg)) * (1 - cl(.8 * g1[j][i])) * (1 - cl(1.75 * g2[j][i])) * (1 - cl(2.1 * g3[j][i])));
  }
  g.putImageData(I, 0, 0);
  // きらめき。強い光を、離れた場所から順に選ぶ
  const P = []; for (let i = 0; i < n; i++) if (g1[0][i] > .3 && Y[i] > .8 && lamp[i]) P.push(i); P.sort((a, b) => g1[0][b] - g1[0][a]);
  const Q = [], apart = 33 * z; for (const i of P) { const x = i % A, y = i / A | 0; let o = 0; for (let t = 0; t < 16; t++) { const X = Math.round(x + Math.cos(t * Math.PI / 8) * 15 * z), W = Math.round(y + Math.sin(t * Math.PI / 8) * 15 * z); if (X < 0 || W < 0 || X >= A || W >= B || fine[W * A + X] < .62) o++; } if (o > 12 && Q.every(q => Math.hypot(q[0] - x, q[1] - y) > apart)) { Q.push([x, y, g1[0][i]]); if (Q.length > 74) break; } }
  g.save(); g.globalCompositeOperation = 'lighter';
  Q.forEach(([x, y, s], k) => { const r = (k % 9 === 0 ? 62 : k % 4 === 0 ? 36 : 12 + 3 * (k * 7 % 5)) * z * Math.min(1.1, .6 + s), w = (1.1 + r / z / 45) * z;
    const D = g.createRadialGradient(x, y, 0, x, y, r * .5); D.addColorStop(0, 'rgba(255,236,190,.75)'); D.addColorStop(1, 'rgba(255,190,90,0)'); g.fillStyle = D; g.fillRect(x - r, y - r, r * 2, r * 2);
    for (const [a, q] of [[0, 1], [Math.PI / 2, 1], [Math.PI / 4, .4], [-Math.PI / 4, .4]]) { g.save(); g.translate(x, y); g.rotate(a); const T = g.createLinearGradient(-r * q, 0, r * q, 0); T.addColorStop(0, 'rgba(255,214,140,0)'); T.addColorStop(.5, 'rgba(255,246,222,.9)'); T.addColorStop(1, 'rgba(255,214,140,0)'); g.fillStyle = T; g.beginPath(); g.moveTo(-r * q, 0); g.lineTo(0, -w); g.lineTo(r * q, 0); g.lineTo(0, w); g.fill(); g.restore(); } });
  g.restore();
}
async function shrink(f, tone, one) { // one: 大きい写真だけ作る（見本用）
  const u = URL.createObjectURL(f), im = new Image();
  try { im.src = u; await im.decode(); } catch { URL.revokeObjectURL(u); throw { jp: 'この写真は読み込めませんでした。' }; }
  const w = im.naturalWidth, h = im.naturalHeight, mk = (A, B, a, q) => new Promise((ok, ng) => { const c = document.createElement('canvas'); c.width = A; c.height = B; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, A, B); g.drawImage(im, ...a, 0, 0, A, B); if (tone === 1) brown(g, A, B); if (tone === 2) manga(g, A, B); if (tone === 3) night(g, A, B); c.toBlob(b => { c.width = 0; b ? ok(b) : ng({ jp: 'この写真は変換できませんでした。' }); }, 'image/jpeg', q); });
  const k = Math.min(1, 1280 / Math.max(w, h)), s = Math.min(w, h);
  try { return [await mk(Math.round(w * k), Math.round(h * k), [0, 0, w, h], tone === 2 ? .5 : .8), !one && await mk(480, 480, [(w - s) / 2, (h - s) / 2, s, s], .75)]; } finally { URL.revokeObjectURL(u); }
}
const drop = r => { const p = [r.path, r.thumb]; forget(p); return store.unlink(p).catch(() => {}); };
async function save(d, f, comment, isNew, tone) {
  const s = me, [a, b] = await shrink(f, tone), id = `${d.slice(0, 7)}/${d}-${s}-${Array.from(crypto.getRandomValues(new Uint8Array(6)), x => p2(x.toString(16))).join('')}`;
  const r = { d, slot: s, path: id + '.jpg', thumb: id + '-s.jpg', comment };
  try { await store.upload(r.path, a); await store.upload(r.thumb, b); await store.put(r, isNew); } catch (e) { drop(r); throw e; }
  got.set(d + '-' + s, r);
}
let ed = '', eF = null, eU = '', eB = '', mU = '', tone = 0, turnM = 0;
function paint(m) { tone = m; preview(m); $('eM').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.m === m)); $('eI').classList.toggle('sepia', m === 1); $('eH').hidden = !m || !!eF; }
// マンガ風・夜景は実際に作って見せる。作っている間に選び直したら捨てる
async function preview(m) {
  const k = ++turnM, d = ed; $('eI').classList.remove('wait'); $('eE').textContent = ''; if (eB) $('eI').src = eB; if (m < 2) return;
  $('eI').classList.add('wait');
  try {
    const r = rec(d, me), f = eF || (r && await store.blob(r.path)); await new Promise(ok => setTimeout(ok, 30)); if (!f || k !== turnM) return;
    const [b] = await shrink(f, m, 1); if (k !== turnM) return;
    URL.revokeObjectURL(mU); $('eI').src = mU = URL.createObjectURL(b);
  } catch (e) { if (k === turnM) $('eE').textContent = why(e); } finally { if (k === turnM) $('eI').classList.remove('wait'); }
}
$('eM').onclick = e => { const b = e.target.closest('button'); if (b && !busy) paint(+b.dataset.m); };
function pick(d) { ed = d; $('file').value = ''; $('file').click(); }
$('file').onchange = () => { const f = $('file').files[0]; if (!f) return; eF = f; if ($('edit').open) show(); else openEdit(ed, f); };
function show() { URL.revokeObjectURL(eU); eB = eU = URL.createObjectURL(eF); paint(tone); }
function openEdit(d, f) {
  ed = d; eF = f || null; eB = ''; paint(0); const r = rec(d, me); $('eT').textContent = jd(d); $('eC').value = r?.comment || ''; $('eI').removeAttribute('src');
  if (f) show(); else if (r) src(r.path).then(u => { if (!eF && ed === d) { eB = u; if (tone < 2) $('eI').src = u; } }).catch(() => {});
  count(); $('edit').showModal();
}
function count() { const n = len($('eC').value.trim()); $('eN').textContent = n; $('eS').disabled = n > 20; $('eE').textContent = n > 20 ? 'コメントは20文字までです。' : ''; }
$('eC').oninput = count; $('eP').onclick = () => pick(ed); $('eX').onclick = () => $('edit').close();
let busy = false;
$('eS').onclick = async () => {
  const c = $('eC').value.trim(), d = ed, old = rec(d, me); busy = true; $('eS').disabled = $('eX').disabled = $('eP').disabled = true; $('eS').textContent = '保存中…';
  try {
    const f = eF || (tone && old ? await store.blob(old.path) : null);
    if (f) { await save(d, f, c, !old, tone); if (old) drop(old); }
    else if (old && old.comment !== c) { await store.comment(d, me, c); got.set(d + '-' + me, { ...old, comment: c }); }
    $('edit').close(); draw();
  } catch (e) { $('eE').textContent = why(e); if (/23505/.test(e?.code)) load(); }
  busy = false; $('eS').disabled = $('eX').disabled = $('eP').disabled = false; $('eS').textContent = '保存';
};
$('cam').onclick = async () => {
  if (!on) return; const t = today(); if (only && only !== me) choose(0); draw(); toEnd();
  rec(t, me) ? openDay(t) : pick(t);
};

// ---- 過去の写真をまとめて追加（撮影日は写真のEXIFから）
async function shot(f) {
  const b = new Uint8Array(await f.arrayBuffer()), v = new DataView(b.buffer);
  for (let i = b.indexOf(69); i >= 0 && i < b.length - 20; i = b.indexOf(69, i + 1)) {
    if (b[i + 1] !== 120 || b[i + 2] !== 105 || b[i + 3] !== 102 || b[i + 4] || b[i + 5]) continue;
    const o = i + 6, le = b[o] === 73 && b[o + 1] === 73; if (!le && !(b[o] === 77 && b[o + 1] === 77)) continue;
    try {
      const g = (p, tag) => { const n = v.getUint16(p, le); for (let k = 0; k < n; k++) if (v.getUint16(p + 2 + k * 12, le) === tag) return v.getUint32(p + 10 + k * 12, le); };
      const sub = g(o + v.getUint32(o + 4, le), 0x8769), at = sub && g(o + sub, 0x9003); if (!at) continue;
      const s = String.fromCharCode(...b.slice(o + at, o + at + 10)).replace(/:/g, '-'); if (/^(19|20)\d\d-\d\d-\d\d$/.test(s)) return s;
    } catch {}
  }
  return '';
}
let list = [];
$('sB').onclick = () => { $('set').close(); list = []; $('bF').value = ''; $('bM').textContent = ''; drawBulk(); $('bulk').showModal(); };
$('bF').onchange = async () => {
  list.forEach(x => URL.revokeObjectURL(x.u)); list = []; $('bM').textContent = '撮影日を読み取っています…';
  for (const f of [...$('bF').files]) list.push({ f, u: URL.createObjectURL(f), d: await shot(f).catch(() => '') });
  list.sort((a, b) => a.d < b.d ? -1 : a.d > b.d ? 1 : 0); drawBulk(); const n = list.filter(x => !x.d).length;
  $('bM').textContent = n ? `${n}枚は撮影日が分かりませんでした。日付を選んでください。` : '';
};
function drawBulk() { $('bL').innerHTML = list.map((x, i) => `<div class="bk"><img src="${x.u}" alt=""><div><input type="date" data-i="${i}" max="${today()}" value="${x.d}" aria-label="日付">${x.e ? `<small>${esc(x.e)}</small>` : ''}</div><button data-r="${i}">外す</button></div>`).join(''); $('bS').hidden = !list.length; }
$('bL').onchange = e => { const i = e.target.dataset.i; if (i) list[i].d = e.target.value; };
$('bL').onclick = e => { const i = e.target.dataset.r; if (i && !busy) { URL.revokeObjectURL(list[i].u); list.splice(i, 1); drawBulk(); } };
$('bS').onclick = async () => {
  busy = true; $('bS').disabled = $('bF').disabled = true; const all = list, left = [];
  for (const [i, x] of all.entries()) {
    $('bM').textContent = `追加しています… ${i + 1}/${all.length}`; x.e = '';
    try {
      if (!x.d || x.d > today()) x.e = '日付を選んでください。';
      else if ((await store.list(x.d, x.d)).some(r => r.slot === me)) x.e = 'この日はもう写真があります。';
      else { await save(x.d, x.f, '', true); URL.revokeObjectURL(x.u); continue; }
    } catch (e) { x.e = why(e); }
    left.push(x);
  }
  const ok = all.length - left.length; list = left; busy = false; $('bS').disabled = $('bF').disabled = false; drawBulk(); draw();
  $('bM').textContent = `${ok}枚を追加しました。` + (left.length ? `${left.length}枚は追加していません。` : '');
};

// ---- 設定
function openSet() {
  S.forEach(s => $('n' + s).value = names[s] || ''); $('sE').textContent = $('zS').textContent = ''; $('zG').hidden = true; $('sR').hidden = !me; $('sO').hidden = store.demo;
  $('sW').textContent = me ? `この iPhone は「${nm(me)}」が使っています。` : ''; $('zM').textContent = `${Y}年${M}月`; $('zY').textContent = `${Y}年ぜんぶ`; $('set').showModal();
}
$('setB').onclick = () => on && openSet();
$('sS').onclick = async () => {
  const n = {}; S.forEach(s => n[s] = $('n' + s).value.trim()); if (S.some(s => !n[s])) { $('sE').textContent = '3人の名前を入れてください。'; return; }
  $('sS').disabled = true; try { await store.saveNames(n); names = n; $('set').close(); draw(); if (!me) askWho(); } catch (e) { $('sE').textContent = why(e); } $('sS').disabled = false;
};
function askWho() { $('wL').innerHTML = S.map(s => `<button class="go" data-s="${s}">${esc(nm(s))}</button>`).join(''); $('who').showModal(); }
$('sC').onclick = () => { $('set').close(); askWho(); };
$('wL').onclick = e => { const s = +e.target.dataset.s; if (!s) return; me = s; ls.set('me', s); $('who').close(); draw(); };
$('sO').onclick = async () => { await store.logout().catch(() => {}); ls.set('me', null); location.reload(); };

// ---- バックアップ
let zipF = null, zl;
const lib = () => zl ??= new Promise((ok, ng) => { const s = document.createElement('script'); s.src = 'vendor/jszip.min.js'; s.onload = ok; s.onerror = () => { zl = null; ng({}); }; document.head.append(s); });
async function zip(a, b, label) {
  $('zM').disabled = $('zY').disabled = true; $('zG').hidden = true; $('zS').textContent = '準備しています…';
  try {
    const L = await store.list(a, b); if (!L.length) throw { jp: '保存する写真がありません。' };
    await lib(); const z = new JSZip(), bad = []; let csv = '\ufeff日付,名前,コメント\r\n';
    for (const [i, r] of L.entries()) {
      $('zS').textContent = `まとめています… ${i + 1}/${L.length}`; const n = nm(r.slot);
      try { z.file(`${r.slot}_${n.replace(/[\\/:*?"<>|]/g, '_')}/${r.d}.jpg`, await store.blob(r.path)); } catch { bad.push(`${r.d} ${n}`); }
      csv += [r.d, n, r.comment || ''].map(x => '"' + x.replace(/"/g, '""') + '"').join() + '\r\n';
    }
    z.file('コメント.csv', csv); zipF = new File([await z.generateAsync({ type: 'blob' })], `kazoku365-${label}.zip`, { type: 'application/zip' });
    $('zS').textContent = `${L.length - bad.length}枚をまとめました。` + (bad.length ? `${bad.length}枚は読み込めず、入っていません（${bad.join('、')}）。` : ''); $('zG').hidden = false;
  } catch (e) { $('zS').textContent = why(e); }
  $('zM').disabled = $('zY').disabled = false;
}
$('zM').onclick = () => zip(ym() + '-01', `${ym()}-${p2(new Date(Y, M, 0).getDate())}`, ym()); $('zY').onclick = () => zip(Y + '-01-01', Y + '-12-31', Y);
$('zG').onclick = async () => {
  if (navigator.canShare?.({ files: [zipF] })) { try { await navigator.share({ files: [zipF] }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(zipF); a.download = zipF.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
};

// ---- 起動
document.querySelectorAll('[data-x]').forEach(b => b.onclick = () => { if (!busy) b.closest('dialog').close(); });
$('login').oncancel = e => e.preventDefault(); $('who').oncancel = e => { if (!me) e.preventDefault(); };
$('set').onclose = () => { if (on && !Object.keys(names).length) openSet(); }; for (const i of ['edit', 'bulk']) $(i).oncancel = e => { if (busy) e.preventDefault(); };
$('lF').onsubmit = async e => { e.preventDefault(); const b = e.submitter || $('lF').querySelector('button'); b.disabled = true; $('lE').textContent = ''; try { await store.login($('pw').value); $('pw').value = ''; $('login').close(); start(); } catch (x) { $('lE').textContent = why(x); } b.disabled = false; };
async function start() {
  draw(); say('読み込んでいます…');
  try { names = await store.names(); } catch { say('つながりませんでした。通信を確認してください。もう一度つながると表示されます。'); return; }
  on = true; const f = await store.first().catch(() => ''); if (f && f < from) { from = back(f); draw(); } await load(); if (!Object.keys(names).length) openSet(); else if (!me) askWho();
}
const fresh = async () => { if (document.hidden || busy || $('login').open) return; if (!on) { if (await store.loggedIn()) start(); return; } load(); };
document.addEventListener('visibilitychange', fresh); window.addEventListener('online', fresh); setInterval(fresh, 60000);
store.onLogout(() => { on = false; if (!$('login').open) $('login').showModal(); });
draw(); store.loggedIn().then(y => y ? start() : $('login').showModal());
if ('serviceWorker' in navigator && !store.demo) navigator.serviceWorker.register('sw.js').catch(() => {});
}
