// 写真とコメントの置き場所。CONFIG が空なら見本モード（この画面を閉じると消える）。
{
const C = window.CONFIG || {}, demo = !C.url || !C.key;
const ck = r => { if (r.error) throw r.error; return r.data; };

function real() {
  const sb = supabase.createClient(C.url, C.key), bk = () => sb.storage.from('photos');
  const box = () => window.caches ? caches.open('photos').catch(() => null) : null;
  return {
    demo: false,
    loggedIn: async () => !!(await sb.auth.getSession()).data.session,
    login: async pw => ck(await sb.auth.signInWithPassword({ email: C.email, password: pw })),
    async logout() { await sb.auth.signOut({ scope: 'local' }); if (window.caches) await caches.delete('photos').catch(() => {}); },
    onLogout: f => sb.auth.onAuthStateChange(e => { if (e === 'SIGNED_OUT') f(); }),
    async names() { const n = {}; ck(await sb.from('members').select('slot,name')).forEach(r => n[r.slot] = r.name); return n; },
    saveNames: async n => ck(await sb.from('members').upsert([1, 2, 3].map(s => ({ slot: s, name: n[s] })))),
    async list(a, b) { // 1000件ずつ取り出す
      const out = [];
      for (let i = 0; ; i += 1000) {
        const r = ck(await sb.from('photos').select('d,slot,path,thumb,comment').gte('d', a).lte('d', b).order('d').order('slot').range(i, i + 999));
        out.push(...r); if (r.length < 1000) return out;
      }
    },
    first: async () => ck(await sb.from('photos').select('d').order('d').limit(1))[0]?.d, // いちばん古い写真の日
    likes: async (a, b) => { // 1か月で最大186件
      return ck(await sb.from('likes').select('d,slot,who').gte('d', a).lte('d', b));
    },
    like: async (d, slot, who, yes) => ck(yes ? await sb.from('likes').upsert({ d, slot, who }) : await sb.from('likes').delete().eq('d', d).eq('slot', slot).eq('who', who)),
    put: async (row, isNew) => ck(isNew ? await sb.from('photos').insert(row) : await sb.from('photos').upsert({ ...row, updated_at: new Date().toISOString() })),
    comment: async (d, slot, comment) => ck(await sb.from('photos').update({ comment, updated_at: new Date().toISOString() }).eq('d', d).eq('slot', slot)),
    remove: async (d, slot) => ck(await sb.from('photos').delete().eq('d', d).eq('slot', slot)),
    upload: async (path, blob) => ck(await bk().upload(path, blob, { contentType: 'image/jpeg', cacheControl: '31536000' })),
    async unlink(paths) {
      await bk().remove(paths).catch(() => {});
      const c = await box(); if (c) for (const p of paths) await c.delete('/_photo/' + p);
    },
    async blob(path, keep) { // 小さい写真は端末に控えて、次から通信しない
      const c = keep && await box(), hit = c && await c.match('/_photo/' + path);
      if (hit) return hit.blob();
      const b = ck(await bk().download(path));
      if (c) c.put('/_photo/' + path, new Response(b, { headers: { 'content-type': 'image/jpeg' } })).catch(() => {});
      return b;
    },
  };
}

function sample() {
  const rows = new Map(), files = new Map(), p2 = n => String(n).padStart(2, '0'), K = (d, s) => d + '-' + s;
  const words = ['山がきれいだった', '海まで散歩', '今日はカレー', '花が咲いてた', 'ねこに会えた', 'コーヒーでひと休み', '帰り道の景色', '雪だるま作った！', 'ツリーを見に行った', 'ケーキおいしかった', '電車でおでかけ', '本を読み終わった'];
  const N = (i, s) => (i * 7 + s * 4 + (i / 5 | 0) * 3) % 36;
  const now = new Date();
  for (let i = 0; i < 75; i++) {
    const t = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i), d = t.getFullYear() + '-' + p2(t.getMonth() + 1) + '-' + p2(t.getDate());
    for (const s of [1, 2, 3]) if (!(i === 0 && s === 1) && (i * 7 + s * 5) % 23) rows.set(K(d, s), { d, slot: s, path: `demo-${N(i, s)}`, thumb: `demo-${N(i, s)}`, comment: words[N(i, s) % 12] });
  }
  // 見本の絵。場面12種類 × 色3通り
  const draw = n => new Promise(ok => {
    const c = document.createElement('canvas'), g = c.getContext('2d'), v = (n / 12 | 0) % 3; c.width = 600; c.height = 600;
    const col = a => { g.fillStyle = a; }, R = (a, x, y, w, h, r = 0) => { col(a); g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };
    const O = (a, x, y, r, ry = r, t = 0) => { col(a); g.beginPath(); g.ellipse(x, y, r, ry, t, 0, 7); g.fill(); };
    const P = (a, ...p) => { col(a); g.beginPath(); for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.fill(); };
    const L = (a, w, d) => { g.strokeStyle = a; g.lineWidth = w; g.lineCap = 'round'; g.stroke(new Path2D(d)); }, D = (a, d) => { col(a); g.fill(new Path2D(d)); };
    const sky = (...a) => { const G = g.createLinearGradient(0, 0, 0, 600); a.forEach((x, i) => G.addColorStop(i / (a.length - 1), x)); col(G); g.fillRect(0, 0, 600, 600); };
    const pick = (...a) => a[v];
    [() => { sky(...pick(['#8ec9ec', '#e8f4f8'], ['#f2a57c', '#fbe3c0'], ['#5d86c9', '#dbe6f5'])); P('#8fa6bd', 0, 430, 170, 230, 330, 430); P('#56718f', 90, 470, 330, 130, 580, 470); P('#fff', 262, 226, 330, 130, 404, 226, 366, 210, 330, 240, 296, 212); D('#5f8f5a', 'M0 440Q300 380 600 450V600H0z'); D('#46774a', 'M0 510Q250 450 600 530V600H0z'); },
     () => { sky(...pick(['#6db9e0', '#d9f0f5'], ['#ef8354', '#fcd7a0'], ['#9ec7dd', '#eef5f3'])); O('#fff6d8', 400, 190, 46); R(pick('#2f7fa8', '#9a4f5c', '#5c94a8'), 0, 320, 600, 150); D('#fff', 'M0 455Q80 435 160 458T330 455T600 450V500H0z'); D('#ecd9b0', 'M0 475Q80 455 160 478T330 475T600 470V600H0z'); P('#fff', 190, 300, 190, 200, 250, 300); P('#e25b45', 160, 308, 262, 308, 244, 334, 178, 334); },
     () => { R(pick('#c98f5e', '#7d5a44', '#d9b48a'), 0, 0, 600, 600); O('#0002', 306, 318, 225); O('#fff', 300, 300, 225); O('#f2ede2', 300, 300, 180); D('#fffdf4', 'M150 300A150 150 0 01440 250Q330 290 300 440A150 150 0 01150 300z'); D('#a5581f', 'M440 250A150 150 0 01300 440Q320 290 440 250z'); O('#d9772b', 385, 330, 24, 18); O('#e8c35a', 345, 375, 22, 17); O('#d9772b', 400, 285, 17); for (const [x, y] of [[210, 260], [260, 220], [240, 330]]) O('#6b9a45', x, y, 5); },
     () => { sky(...pick(['#cfe6d2', '#eef5dd'], ['#f7d9dc', '#fdf1ec'], ['#cfe0f0', '#eff4f8'])); for (const [x, y, z] of [[170, 270, .8], [420, 230, 1], [300, 370, 1.15]]) { L('#4f8450', 10, `M${x} ${y}Q${x + 8} 480 ${x} 610`); D('#6fa25f', `M${x} 520q60 -50 90 -20q-30 40 -90 20z`); for (let k = 0; k < 8; k++) O(pick('#f2b632', '#e2748c', '#7d8fd6'), x + 50 * z * Math.cos(k * .785), y + 50 * z * Math.sin(k * .785), 34 * z, 24 * z, k * .785); O(pick('#7a4a22', '#f6d25a', '#f6e27a'), x, y, 30 * z); } },
     () => { R(pick('#f0dcc4', '#d6e0dc', '#ead0cc'), 0, 0, 600, 600); R('#b98b62', 0, 470, 600, 130); const f = pick('#d98c3f', '#55504c', '#ece2d2'), e = pick('#b86e28', '#3a3633', '#cfbfa6'); D(f, 'M150 520Q130 300 300 290T450 520z'); P(f, 175, 260, 190, 110, 275, 180); P(f, 425, 260, 410, 110, 325, 180); O(f, 300, 260, 130, 110); P('#f0a9a0', 200, 190, 203, 145, 240, 178); P('#f0a9a0', 400, 190, 397, 145, 360, 178); O('#2b2320', 250, 250, 14, 18); O('#2b2320', 350, 250, 14, 18); O('#fff', 255, 243, 5); O('#fff', 355, 243, 5); P('#e07f78', 288, 282, 312, 282, 300, 296); L('#2b2320', 4, 'M300 296q-14 18 -28 8M300 296q14 18 28 8M210 285h-50M390 285h50M212 300l-46 14M388 300l46 14'); L(e, 9, 'M280 160v32M300 154v40M320 160v32'); L(f, 34, 'M440 500q90 0 70 -90'); },
     () => { R(pick('#8a5f3f', '#dfe4e2', '#b98a63'), 0, 0, 600, 600); O('#0002', 305, 325, 190, 180); O('#fff', 300, 310, 190, 180); O('#ece6da', 300, 310, 150, 142); L('#fff', 30, 'M430 250q100 0 80 80t-95 50'); O('#fff', 295, 300, 125); O('#7a4a28', 295, 300, 108); D('#f3dfc0', 'M295 370C190 300 230 230 295 270C360 230 400 300 295 370z'); L('#a06a3c', 5, 'M295 350C225 300 250 262 295 292C340 262 365 300 295 350'); },
     () => { sky(...pick(['#25315f', '#8a5a86', '#f0a06a'], ['#101a44', '#38488a'], ['#7fb6db', '#e6f1f5'])); const w = pick('#2a2540', '#0c1230', '#5f7488'); [[0, 300, 90], [95, 210, 100], [200, 340, 80], [285, 150, 95], [385, 280, 85], [475, 230, 130]].forEach(([x, y, q], k) => { R(w, x, y, q, 460); for (let a = 0; a < 3; a++) for (let b = 0; b < 6; b++) if ((a * 3 + b * 5 + k) % 4) R('#ffdc8a', x + 14 + a * (q - 28) / 3, y + 22 + b * 44, 14, 20, 2); }); },
     () => { sky(...pick(['#a9cbe4', '#e6f1f8'], ['#3c4a7c', '#8793bb'], ['#d5dfe8', '#f5f8fa'])); D('#fff', 'M0 470Q300 420 600 480V600H0z'); O('#fff', 300, 430, 120); O('#fff', 300, 250, 85); O('#dfe9f1', 330, 455, 90, 88); O('#fff', 290, 425, 100, 102); R('#c8403c', 222, 312, 156, 30, 15); R('#c8403c', 335, 320, 32, 90, 12); O('#222', 272, 236, 9); O('#222', 328, 236, 9); P('#ea8130', 296, 252, 296, 274, 362, 268); R('#33343d', 236, 102, 128, 76, 8); R('#33343d', 206, 168, 188, 18, 9); for (let k = 0; k < 40; k++) O('#fff', (k * 137) % 600, (k * 211) % 560, 3 + k % 4); },
     () => { sky(...pick(['#132a4a', '#2c5270'], ['#5a1e2c', '#8d3a3f'], ['#e9dfcd', '#f7f1e4'])); R('#7a4d2c', 278, 480, 44, 80); for (const [y, w] of [[500, 190], [390, 150], [285, 108]]) P(w === 150 ? '#2f7a4d' : '#276a42', 300 - w, y, 300, y - 200, 300 + w, y); const b = ['#e2483d', '#f6c945', '#7fc4e8']; [[210, 470], [290, 455], [380, 478], [245, 365], [340, 350], [275, 262], [330, 268], [165, 492], [435, 492]].forEach(([x, y], k) => O(b[k % 3], x, y, 14)); P('#ffd84a', ...Array.from({ length: 10 }, (_, k) => [300 + (k % 2 ? 15 : 36) * Math.sin(k * .628), 85 - (k % 2 ? 15 : 36) * Math.cos(k * .628)]).flat()); R('#d9534a', 380, 510, 90, 60, 4); R('#f6d98a', 418, 510, 14, 60); },
     () => { R(pick('#f3d5d3', '#d3e4e8', '#efe4c8'), 0, 0, 600, 600); O('#fff', 300, 480, 235, 50); O('#e6e0d8', 300, 474, 190, 34); D('#f6dfa8', 'M130 300L470 260V450L130 470z'); D('#fff', 'M130 360L470 328V352L130 386z'); D('#fffaf2', 'M130 300Q240 190 470 260L470 282Q440 320 410 288T340 300T270 306T200 314T130 322z'); O('#d8343a', 330, 205, 38, 44); D('#4f8f4a', 'M300 172q30 -26 60 0q-30 16 -60 0z'); for (const [x, y] of [[180, 372], [260, 364], [350, 355], [430, 346]]) O('#d8343a', x, y, 14); },
     () => { sky(...pick(['#79b8e2', '#d6ecf5'], ['#f0a874', '#f8dcb4'], ['#9fb6cf', '#e2eaf0'])); D('#7fae69', 'M0 380Q300 340 600 390V600H0z'); R('#6b6660', 0, 470, 600, 20); const t = pick('#c9463f', '#3f7f6a', '#e0a63a'); R(t, 60, 260, 520, 200, 26); R('#f7f1e2', 60, 370, 520, 26); for (let k = 0; k < 4; k++) R('#dcecf2', 90 + k * 122, 290, 92, 66, 8); for (let k = 0; k < 5; k++) O('#33333a', 110 + k * 100, 466, 24); L('#555', 5, 'M280 260l40 -50l40 50M0 208h600'); },
     () => { sky(...pick(['#e8f0f4', '#f7efe6'], ['#dfe6d6', '#f3f0e2'], ['#e4dcec', '#f6eef2'])); R('#a87850', 0, 440, 600, 160); D('#fff', 'M300 420Q190 360 70 400V230Q190 190 300 250Q410 190 530 230V400Q410 360 300 420z'); L(pick('#5c86a8', '#7d9a5c', '#a8749a'), 14, 'M300 420Q190 360 70 400M300 420Q410 360 530 400'); L('#d0c8bc', 4, 'M300 250V416'); L('#b9b2a8', 6, 'M110 262Q190 240 262 272M110 296Q190 274 262 306M110 330Q190 308 262 340M338 272Q410 240 490 262M338 306Q410 274 490 296M338 340Q410 308 490 330'); R(pick('#d8604a', '#d9a03a', '#5f8f86'), 430, 440, 84, 96, 12); }][n % 12]();
    c.toBlob(ok, 'image/jpeg', .86);
  });
  const hearts = new Set(); [...rows.values()].forEach((r, i) => { for (const who of [1, 2, 3]) if (who !== r.slot && (i + who) % 3 === 0) hearts.add(JSON.stringify({ d: r.d, slot: r.slot, who })); });
  let names = { 1: '父', 2: '母', 3: '子' };
  return {
    demo: true, loggedIn: async () => true, login: async () => {}, logout: async () => {}, onLogout() {},
    names: async () => names, saveNames: async n => { names = { ...n }; },
    list: async (a, b) => [...rows.values()].filter(r => r.d >= a && r.d <= b).sort((x, y) => x.d < y.d ? -1 : x.d > y.d ? 1 : x.slot - y.slot),
    first: async () => [...rows.values()].map(r => r.d).sort()[0],
    likes: async (a, b) => [...hearts].map(x => JSON.parse(x)).filter(r => r.d >= a && r.d <= b),
    like: async (d, slot, who, yes) => { hearts[yes ? 'add' : 'delete'](JSON.stringify({ d, slot, who })); },
    put: async (r, isNew) => { if (isNew && rows.has(K(r.d, r.slot))) throw { code: '23505' }; rows.set(K(r.d, r.slot), r); },
    comment: async (d, s, comment) => { rows.set(K(d, s), { ...rows.get(K(d, s)), comment }); },
    remove: async (d, s) => { rows.delete(K(d, s)); },
    upload: async (p, b) => { files.set(p, b); }, unlink: async p => p.forEach(x => files.delete(x)),
    blob: async p => { if (!files.has(p)) files.set(p, await draw(+p.slice(5))); return files.get(p); },
  };
}
window.store = demo ? sample() : real();
}
