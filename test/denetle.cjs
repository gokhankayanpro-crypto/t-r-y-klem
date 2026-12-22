/* Bağımsız denetleyici: motorun hiçbir yardımcısını kullanmaz, planı baştan sayar ve ölçer. */
const T = 0.02;
function rng(s) { return function () { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function ov(a0, a1, b0, b1) { return Math.min(a1, b1) - Math.max(a0, b0); }

// opt.order=false: durak sırası aranmaz (elle düzeltilmiş ya da durağı değişmiş plan) · opt.done: tıra yüklenmiş bloklar · opt.fresh: son eşlemede yeni dizilenler
function check(model, blocks, unplaced, opt = {}) {
  const E = [], t = model.truck, by = {}, ord = {};
  model.stops.forEach((s, i) => ord[s.id] = i + 1); model.items.forEach(i => by[i.id] = i);
  const cnt = {}, ids = {};
  for (const b of blocks) {
    if (!by[b.item]) { E.push('listede olmayan mal ' + b.item); return E; }
    if (ids[b.id]) E.push('aynı kimlik iki kez ' + b.id); ids[b.id] = 1;
    cnt[b.item] = (cnt[b.item] || 0) + b.n;
    if (b.n !== b.nx * b.ny * b.nz || b.n < 1) E.push('adet ≠ sıra×yan×kat ' + b.id);
    if (Math.abs(b.dx - b.nx * b.ux) > 0.1 || Math.abs(b.dy - b.ny * b.uy) > 0.1 || Math.abs(b.dz - b.nz * b.uz) > 0.1) E.push('blok ölçüsü tutmuyor ' + b.id);
    const it = by[b.item], p = Math.max(0, +it.pay || 0), d = [+it.l + p, +it.w + p, +it.h + p].sort((x, y) => x - y), u = [b.ox || b.ux, b.oy || b.uy, b.oz || b.uz].sort((x, y) => x - y);
    if (d.some((v, i) => Math.abs(v - u[i]) > 0.02)) E.push('parça ölçüsü maldan farklı ' + b.id + ' ' + d + ' / ' + u);
    if (it.yanMax > 0 && b.ny > it.yanMax && !opt.turned) E.push('yan yana sınırı ' + b.id);
  }
  model.items.forEach(it => {
    const u = unplaced.filter(x => x.item === it.id).reduce((a, x) => a + x.qty, 0), ok = it.l > 0 && it.w > 0 && it.h > 0 && it.qty >= 1;
    if (ok && (cnt[it.id] || 0) + u !== Math.floor(it.qty)) E.push('adet tutmuyor ' + it.id + ': ' + (cnt[it.id] || 0) + '+' + u + '≠' + it.qty);
    if (!ok && cnt[it.id]) E.push('ölçüsüz mal dizilmiş ' + it.id);
  });
  for (let i = 0; i < blocks.length; i++) {
    const a = blocks[i], ia = by[a.item];
    if (a.x < -T || a.y < -T || a.z < -T || a.x + a.dx > t.L + T || a.y + a.dy > t.W + T || a.z + a.dz > t.H + T) E.push('dışarı taşıyor ' + a.id);
    let sup = 0; const sups = [];
    for (let j = 0; j < blocks.length; j++) {
      if (i === j) continue;
      const b = blocks[j], ox = ov(a.x, a.x + a.dx, b.x, b.x + b.dx), oy = ov(a.y, a.y + a.dy, b.y, b.y + b.dy), oz = ov(a.z, a.z + a.dz, b.z, b.z + b.dz);
      if (ox > T && oy > T && oz > T && i < j) E.push('çakışma ' + a.id + '/' + b.id);
      if (ox > T && oy > T && Math.abs(a.z - (b.z + b.dz)) < 0.06) { sup += ox * oy; sups.push(b); }
      if (opt.order !== false) {
        if (ox > T && oy > T && a.z >= b.z + b.dz - T && ord[ia.stop] > ord[by[b.item].stop]) E.push('durak sırası: üstte geç inen ' + a.id + ' > ' + b.id);
        if (!t.side && oy > T && oz > T && a.x >= b.x + b.dx - T && ord[ia.stop] > ord[by[b.item].stop]) E.push('durak sırası: önünü kapatıyor ' + a.id + ' > ' + b.id);
      }
      // yüklenmiş malın arkasına yeni mal giremez
      if (opt.done && !t.side && !opt.done[a.id] && opt.done[b.id] && (!opt.fresh || opt.fresh[a.id]) && oy > T && oz > T && a.x + a.dx <= b.x + T) E.push('yüklenmiş malın arkasında kaldı ' + a.id + ' < ' + b.id);
    }
    if (a.z > T && sup / (a.dx * a.dy) < 0.978) E.push('altı boş ' + a.id + ' %' + Math.round(100 * sup / (a.dx * a.dy)));
    if (a.z > T && ia.zemin && sups.some(b => b.item !== a.item)) E.push('başka malın üstüne konmaz ama konmuş ' + a.id);
    sups.forEach(b => {
      const ib = by[b.item];
      if (ib.ustYok && ib.id !== ia.id) E.push('üstüne konmaz ihlali ' + a.id + ' > ' + b.id);
      if (ia.kind !== 'koli' && ib.kind === 'koli') E.push('koli üstünde palet ' + a.id);
    });
  }
  blocks.forEach(b => {
    const it = by[b.item], k = +it.kat > 0 ? +it.kat : (it.ustYok ? 1 : 0);
    if (k > 0) {
      let c = b.nz, cur = b;
      for (;;) {
        const u = blocks.find(q => q.item === b.item && Math.abs(q.z + q.dz - cur.z) < 0.06 && ov(q.x, q.x + q.dx, cur.x, cur.x + cur.dx) > T && ov(q.y, q.y + q.dy, cur.y, cur.y + cur.dy) > T);
        if (!u) break; c += u.nz; cur = u;
      }
      if (c > k) E.push('kat sınırı aşıldı ' + b.id + ' ' + c + '>' + k);
    }
    // en alttaki her parçanın tam üstüne gelen ağırlık
    if (it.ustKg > 0) {
      const cx = b.dx / b.nx, cy = b.dy / b.ny; let worst = 0;
      for (let i = 0; i < b.nx; i++) for (let j = 0; j < b.ny; j++) {
        let s = (b.nz - 1) * (it.kg || 0); const x0 = b.x + i * cx, y0 = b.y + j * cy;
        for (const q of blocks) { if (q === b || q.z < b.z + b.dz - T) continue; const ox = ov(x0, x0 + cx, q.x, q.x + q.dx), oy = ov(y0, y0 + cy, q.y, q.y + q.dy); if (ox > T && oy > T) s += ox * oy * q.nz * (by[q.item].kg || 0) / (q.ux * q.uy); }
        worst = Math.max(worst, s);
      }
      if (worst > it.ustKg * 1.003 + 0.5) E.push('eziliyor ' + b.id + ' ' + worst.toFixed(0) + '>' + it.ustKg);
    }
  });
  if (!t.side && (t.doorW > 0 || t.doorH > 0)) {
    const dw = t.doorW > 0 ? t.doorW : 1e9, dh = t.doorH > 0 ? t.doorH : 1e9;
    blocks.forEach(b => { const it = by[b.item]; if (it.kind !== 'koli' && !opt.turned && ((b.oy || b.uy) > dw + T || (b.oz || b.uz) > dh + T)) E.push('kapıdan geçmez ' + b.id); });
  }
  const byStep = blocks.slice().sort((a, b) => a.step - b.step);
  byStep.forEach((a, i) => {
    if (a.step !== i + 1) E.push('adım no bozuk');
    for (let j = i + 1; j < byStep.length; j++) {
      const q = byStep[j], ox = ov(a.x, a.x + a.dx, q.x, q.x + q.dx), oy = ov(a.y, a.y + a.dy, q.y, q.y + q.dy);
      if (ox > T && oy > T && Math.abs(a.z - (q.z + q.dz)) < 0.06) E.push('adım sırası: altı sonra yükleniyor ' + a.id);
    }
  });
  return E;
}

function randItem(r, i, ns) {
  const ri = (a, b) => a + Math.floor(r() * (b - a + 1)), pick = a => a[ri(0, a.length - 1)];
  const kind = pick(['koli', 'koli', 'koli', 'palet', 'diger', 'ozel']); let l, w, h, qty, kg;
  if (kind === 'koli') { l = ri(20, 80); w = ri(20, 60); h = ri(15, 70); qty = ri(1, 220); kg = ri(0, 3) ? ri(2, 30) : 0; }
  else if (kind === 'palet') { [l, w] = pick([[120, 80], [120, 100], [100, 100], [110, 90]]); h = ri(60, 200); qty = ri(1, 16); kg = ri(80, 900); }
  else { l = ri(60, 600); w = ri(20, 150); h = ri(20, 150); qty = ri(1, 5); kg = ri(20, 1500); }
  return {
    id: 'i' + i, stop: 's' + ri(0, ns - 1), name: 'M' + i, kind, l, w, h, qty, kg, pay: r() < 0.15 ? ri(1, 3) : 0, dik: true, yan: kind === 'koli' && r() < 0.8, ters: kind === 'koli',
    yon: kind === 'koli' ? 'auto' : pick(['auto', 'auto', 'dik', 'yan']), ustYok: r() < 0.12 || (kind === 'ozel' && r() < 0.6), zemin: (kind === 'diger' || kind === 'ozel') ? r() < 0.8 : r() < 0.05,
    kat: r() < 0.12 ? ri(1, 4) : 0, ustKg: r() < 0.1 ? ri(20, 200) : 0, yanMax: r() < 0.06 ? ri(1, 3) : 0
  };
}
const TRUCKS = [{ L: 1360, W: 240, H: 285 }, { L: 1360, W: 245, H: 270 }, { L: 1360, W: 248, H: 300 }, { L: 1203, W: 235, H: 239, doorW: 234, doorH: 228 }, { L: 720, W: 240, H: 240 }];
function randModel(seed, o = {}) {
  const r = rng(seed), ri = (a, b) => a + Math.floor(r() * (b - a + 1)), pick = a => a[ri(0, a.length - 1)];
  const truck = Object.assign({}, pick(TRUCKS));
  Object.assign(truck, { tol: pick([0, 0, 0, 4]), side: r() < 0.2, gross: 42000, tare: 15000, trTare: 7000, kp: 160, ax: Math.round(truck.L * 0.68), kpMax: 11000, axMax: 24000 });
  const ns = ri(1, 4), stops = []; for (let i = 0; i < ns; i++) stops.push({ id: 's' + i, name: 'D' + i });
  const items = [], ni = ri(1, o.max || 9);
  for (let i = 0; i < ni; i++) items.push(randItem(r, i, ns));
  return { truck, stops, items, rules: { mix: r() < 0.85, heavy: r() < 0.85 } };
}
module.exports = { check, randModel, randItem, rng, ov, TRUCKS };
