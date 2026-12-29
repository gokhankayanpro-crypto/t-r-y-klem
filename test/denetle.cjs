/* Bağımsız denetleyici: motorun hiçbir yardımcısını kullanmaz, planı baştan sayar ve ölçer. */
const T = 0.02;
function rng(s) { return function () { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function ov(a0, a1, b0, b1) { return Math.min(a1, b1) - Math.max(a0, b0); }
const dokme = (it) => it.kind === 'rolik' && it.shape !== 'paletli', turu = (it) => it.kind === 'cuval' ? 'koli' : it.kind === 'rolik' ? 'palet' : it.kind === 'demir' ? 'diger' : it.kind;

// opt.order=false: durak sırası aranmaz (elle düzeltilmiş ya da durağı değişmiş plan) · opt.done: tıra yüklenmiş bloklar · opt.fresh: son eşlemede yeni dizilenler
// opt.once: önceki yerleşim. Elle kesilen bloğun parçası da eskisi gibi durur: aynı kenar aynı kadar taşar ama küçülen parçaya oranı büyür
function check(model, hepsi, unplaced, opt = {}) {
  const E = [], t = model.truck, by = {}, ord = {}, blocks = hepsi.filter((b) => !b.rl);
  model.stops.forEach((s, i) => ord[s.id] = i + 1); model.items.forEach(i => by[i.id] = i);
  const cnt = {}, ids = {}, icinde = (a, o) => a.x > o.x - 0.06 && a.y > o.y - 0.06 && a.z > o.z - 0.06 && a.x + a.dx < o.x + o.dx + 0.06 && a.y + a.dy < o.y + o.dy + 0.06 && a.z + a.dz < o.z + o.dz + 0.06;
  const eskisiGibi = (a, sup) => !!opt.once && opt.once.some((o) => !o.rl && o.item === a.item && icinde(a, o)) && sup > opt.once.reduce((s, o) => s + (!o.rl && Math.abs(o.z + o.dz - a.z) < 0.1 ? Math.max(0, ov(a.x, a.x + a.dx, o.x, o.x + o.dx)) * Math.max(0, ov(a.y, a.y + a.dy, o.y, o.y + o.dy)) : 0), 0) - 1 && sup > 0.3 * a.dx * a.dy;
  for (const b of hepsi) {
    if (!by[b.item]) { E.push('listede olmayan mal ' + b.item); return E; }
    if (ids[b.id]) E.push('aynı kimlik iki kez ' + b.id); ids[b.id] = 1;
    cnt[b.item] = (cnt[b.item] || 0) + b.n;
    if (!!b.rl !== dokme(by[b.item])) E.push('dökme rolik kutu gibi dizilmiş ' + b.id);
  }
  for (const b of blocks) {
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
    let sup = 0; const sups = [], w = a.dx / a.nx, d = a.dy / a.ny;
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
    // demirin üstündeki parçanın en az yarısı demire basıyorsa taşan kenarını takoz taşır
    if (a.z > T && sup / (a.dx * a.dy) < 0.978 && sups.some((b) => by[b.item].kind === 'demir')) {
      sup = 0;
      for (let i = 0; i < a.nx; i++) for (let j = 0; j < a.ny; j++) {
        let hep = 0, dm = 0;
        for (const b of sups) { const o = Math.max(0, ov(a.x + i * w, a.x + (i + 1) * w, b.x, b.x + b.dx)) * Math.max(0, ov(a.y + j * d, a.y + (j + 1) * d, b.y, b.y + b.dy)); hep += o; if (by[b.item].kind === 'demir') dm += o; }
        sup += dm >= 0.497 * w * d ? w * d : hep;
      }
    }
    if (a.z > T && sup / (a.dx * a.dy) < 0.978 && !eskisiGibi(a, sup)) E.push('altı boş ' + a.id + ' %' + Math.round(100 * sup / (a.dx * a.dy)));
    if (a.z > T && ia.zemin && sups.some(b => b.item !== a.item)) E.push('başka malın üstüne konmaz ama konmuş ' + a.id);
    sups.forEach(b => {
      const ib = by[b.item];
      if (ib.ustYok && ib.id !== ia.id) E.push('üstüne konmaz ihlali ' + a.id + ' > ' + b.id);
      if (turu(ia) !== 'koli' && turu(ib) === 'koli') E.push('koli üstünde palet ' + a.id);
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
        for (const q of hepsi) if (q.rl && by[q.item].kg > 0) { const r = q.uy / 2, ox = ov(x0, x0 + cx, q.x, q.x + q.dx); if (ox > 0) for (let k = 0; k < q.rl.length; k += 2) { const y = q.y + q.rl[k], oy = ov(y0, y0 + cy, y - r, y + r); if (oy > 0 && q.z + q.rl[k + 1] > b.z + b.dz) s += by[q.item].kg * ox * oy / (q.dx * 2 * r); } }
        worst = Math.max(worst, s);
      }
      if (worst > it.ustKg * 1.003 + 0.5) E.push('eziliyor ' + b.id + ' ' + worst.toFixed(0) + '>' + it.ustKg);
    }
  });
  if (!t.side && (t.doorW > 0 || t.doorH > 0)) {
    const dw = t.doorW > 0 ? t.doorW : 1e9, dh = t.doorH > 0 ? t.doorH : 1e9;
    blocks.forEach(b => { const it = by[b.item]; if (turu(it) !== 'koli' && !opt.turned && ((b.oy || b.uy) > dw + T || (b.oz || b.uz) > dh + T)) E.push('kapıdan geçmez ' + b.id); });
  }
  hepsi.slice().sort((a, b) => a.step - b.step).forEach((a, i) => { if (a.step !== i + 1) E.push('adım no bozuk'); });
  if (blocks.length < hepsi.length) rolikler(model, hepsi, E, opt, by, ord);
  const byStep = blocks.slice().sort((a, b) => a.step - b.step);
  byStep.forEach((a, i) => {
    for (let j = i + 1; j < byStep.length; j++) {
      const q = byStep[j], ox = ov(a.x, a.x + a.dx, q.x, q.x + q.dx), oy = ov(a.y, a.y + a.dy, q.y, q.y + q.dy);
      if (ox > T && oy > T && Math.abs(a.z - (q.z + q.dz)) < 0.06) E.push('adım sırası: altı sonra yükleniyor ' + a.id);
    }
  });
  return E;
}

const yanPay = (t) => t.tente && t.direk > 0 && t.W - 2 * t.direk >= 10 ? Math.max(0, t.direk - (t.offY || 0)) : 0;
/* Dökme rolikler tek tek: içeride mi, iç içe mi, YÜKLENDİĞİ ANDA (kendi adımına kadar konmuş mallarla) iki yandan tutulup alttan taşınıyor mu, kurallara ve durak sırasına uyuyor mu */
function rolikler(model, hepsi, E, opt, by, ord) {
  const t = model.truck, R = [], K = hepsi.filter((b) => !b.rl).map((b) => ({ b, x0: b.x, x1: b.x + b.dx, y0: b.y, y1: b.y + b.dy, z0: b.z, z1: b.z + b.dz, s: b.step, o: ord[by[b.item].stop], it: by[b.item] }));
  const pay = yanPay(t), tavan = Math.min(t.H, t.rolH > 0 ? t.rolH : t.H - 8), say = {}, hata = (m, id) => { const k = m + ' ' + id; if (!say[k]) { say[k] = 1; E.push(k); } };
  hepsi.forEach((b) => {
    if (!b.rl) return; const it = by[b.item], p = Math.max(0, +it.pay || 0);
    if (b.rl.length !== 2 * b.n || b.ny !== b.n || b.nx !== 1 || b.nz !== 1) hata('rolik adedi bozuk', b.id);
    if (Math.abs(b.ux - it.l - p) > 0.02 || Math.abs(b.uy - it.w - p) > 0.02 || Math.abs(b.uz - it.w - p) > 0.02 || Math.abs(b.dx - b.ux) > 0.02) hata('rolik ölçüsü maldan farklı', b.id);
    let y0 = 1e9, y1 = 0, z0 = 1e9, z1 = 0; const r = b.uy / 2;
    for (let i = 0; i < b.rl.length; i += 2) { const q = { b, x0: b.x, x1: b.x + b.dx, y: b.y + b.rl[i], z: b.z + b.rl[i + 1], r, s: b.step, o: ord[it.stop], it, dn: opt.done && opt.done[b.id] }; R.push(q); y0 = Math.min(y0, q.y - r); y1 = Math.max(y1, q.y + r); z0 = Math.min(z0, q.z - r); z1 = Math.max(z1, q.z + r); }
    if (Math.abs(y0 - b.y) > 0.03 || Math.abs(y1 - b.y - b.dy) > 0.03 || Math.abs(z0 - b.z) > 0.03 || Math.abs(z1 - b.z - b.dz) > 0.03) hata('rolik bloğunun dış ölçüsü tutmuyor', b.id);
  });
  const uz = (q, k) => Math.hypot(Math.max(k.y0, Math.min(q.y, k.y1)) - q.y, Math.max(k.z0, Math.min(q.z, k.z1)) - q.z);
  R.sort((a, b) => a.x0 - b.x0);
  const kilit = {};   // yüklenmiş roliğin altında duran blok: yerinden oynatılamaz
  if (opt.done) R.forEach((p) => { if (p.dn) R.forEach((q) => { if (p.z > q.z && ov(p.x0, p.x1, q.x0, q.x1) > 0.5 && Math.hypot(p.y - q.y, p.z - q.z) < p.r + q.r + 0.1) kilit[q.b.id] = 1; }); });
  const kat = new Map(), deg = R.map(() => []);
  R.forEach((q, i) => {
    const kl = q.dn || kilit[q.b.id], yp = kl ? 0 : pay, zt = kl ? t.H : tavan;
    if (q.x0 < -T || q.x1 > t.L + T || q.y - q.r < yp - 0.05 || q.y + q.r > t.W - yp + 0.05 || q.z - q.r < -0.05 || q.z + q.r > zt + 0.05) hata('rolik dışarı taşıyor', q.b.id);
    for (const k of K) {
      const ox = ov(q.x0, q.x1, k.x0, k.x1);
      if (ox > 0.06 && uz(q, k) < q.r - 0.08) hata('rolik kutunun içinde', q.b.id + '/' + k.b.id);
      if (ox > 0.5 && ov(q.y - q.r, q.y + q.r, k.y0, k.y1) > 0.5) {
        if (!q.dn && q.z > k.z1 && (k.it.ustYok || (turu(k.it) === 'koli' && k.it.kind !== 'cuval'))) hata('üstüne rolik konmaz ihlali', q.b.id + ' > ' + k.b.id);
        if (q.z < k.z0 && !q.dn) hata('kutunun altında rolik', q.b.id + ' < ' + k.b.id);
        if (q.z > k.z1 && opt.order !== false && q.o > k.o) hata('durak sırası: üstte geç inen rolik', q.b.id + ' > ' + k.b.id);
      }
      if (q.it.zemin && !q.dn && ox > 0.5 && q.y > k.y0 - 0.1 && q.y < k.y1 + 0.1 && Math.abs(q.z - q.r - k.z1) < 0.1) hata('zemine konacak rolik kutunun üstünde', q.b.id);
      if (opt.order !== false && !t.side && q.o !== k.o && uz(q, k) < q.r - 0.55) {
        if (q.o > k.o && q.x0 >= k.x1 - T) hata('durak sırası: rolik önünü kapatıyor', q.b.id + ' > ' + k.b.id);
        if (k.o > q.o && k.x0 >= q.x1 - T) hata('durak sırası: rolik arkada kaldı', q.b.id + ' < ' + k.b.id);
      }
      if (opt.done && !t.side && opt.done[k.b.id] && !q.dn && (!opt.fresh || opt.fresh[q.b.id]) && uz(q, k) < q.r - 0.55 && q.x1 <= k.x0 + T) hata('yüklenmiş malın arkasında kaldı', q.b.id + ' < ' + k.b.id);
    }
    for (let j = 0; j < i; j++) {
      const p = R[j], dy = q.y - p.y, dz = q.z - p.z, s = q.r + p.r; if (Math.abs(dy) > s + 0.1 || Math.abs(dz) > s + 0.1) continue;
      const u = Math.hypot(dy, dz), ox = ov(q.x0, q.x1, p.x0, p.x1);
      if (ox > 0.02) { if (u < s - 0.08) hata('rolik rolik içinde', q.b.id + '/' + p.b.id); if (u < s + 0.1) { deg[i].push(j); deg[j].push(i); } }
      if (opt.order !== false && q.o !== p.o) {
        const [gec, er] = q.o > p.o ? [q, p] : [p, q];
        if (ox > 0.5 && gec.z > er.z && Math.abs(dy) < s - 0.55) hata('durak sırası: üstte geç inen rolik', gec.b.id + ' > ' + er.b.id);
        if (!t.side && ox <= 0.5 && gec.x0 >= er.x1 - 0.6 && u < s - 0.55) hata('durak sırası: rolik önünü kapatıyor', gec.b.id + ' > ' + er.b.id);
      }
    }
  });
  const katBul = (i) => { if (kat.has(i)) return kat.get(i); let k = 1; kat.set(i, 1); for (const j of deg[i]) if (R[j].b.item === R[i].b.item && R[i].z - R[j].z > 0.125 * 2 * R[i].r && Math.hypot(R[i].y - R[j].y, R[i].z - R[j].z) < 2 * R[i].r + 0.05) k = Math.max(k, katBul(j) + 1); kat.set(i, k); return k; };
  R.forEach((q, i) => {
    const B = q.x1 - q.x0, sol = [], sag = [], C = deg[i].map((j) => R[j]).filter((p) => (p.s <= q.s || q.dn) && p.z < q.z), KK = K.filter((k) => (k.s < q.s || q.dn) && ov(q.x0, q.x1, k.x0, k.x1) > 0 && (uz(q, k) < q.r + 0.1 || (Math.abs(k.z1 - q.z + q.r) < 0.1 && ov(q.y - q.r, q.y + q.r, k.y0, k.y1) > 0))); let yuk = 0;
    for (let k = 0; k <= 10; k++) {
      const u = Math.min(4, 0.02 * B), x = q.x0 + u + (B - 2 * u) * k / 10; let l = q.y - q.r < pay + 0.08, r = q.y + q.r > t.W - pay - 0.08;
      if (q.dn) { l = l || q.y - q.r < pay + 0.08; r = r || q.y + q.r > t.W - pay - 0.08; }
      if (q.z - q.r < 0.08) { l = r = true; yuk = 1; }
      for (const b of KK) if (x > b.x0 - 0.01 && x < b.x1 + 0.01) {
        const ay = Math.min(3, q.r / 3) + 0.1;
        if (Math.abs(b.z1 - q.z + q.r) < 0.1) { if (q.y - ay < b.y1 && q.y - ay > b.y0 - 0.2) { l = true; yuk = 1; } if (q.y + ay > b.y0 && q.y + ay < b.y1 + 0.2) { r = true; yuk = 1; } if (q.y > b.y0 && q.y < b.y1) yuk = 1; }
        else if (q.z > b.z0 && q.z < b.z1) { if (Math.abs(q.y - q.r - b.y1) < 0.1) l = true; if (Math.abs(q.y + q.r - b.y0) < 0.1) r = true; }
      }
      for (const p of C) if (x >= p.x0 - 0.01 && x <= p.x1 + 0.01) { if (p.y < q.y - 0.02 * (p.r + q.r)) l = true; if (p.y > q.y + 0.02 * (p.r + q.r)) r = true; yuk = Math.max(yuk, (q.z - p.z) / Math.hypot(p.y - q.y, p.z - q.z)); }
      if (l) sol.push(k); if (r) sag.push(k);
    }
    if (![sol, sag].every((v) => v.some((k) => k <= 4) && v.some((k) => k >= 6))) hata('rolik yüklenirken tutunamıyor', q.b.id); if (yuk < 0.1) hata('rolik altı boş', q.b.id);
    const kt = +q.it.kat > 0 ? +q.it.kat : q.it.ustYok ? 1 : 0; if (!q.dn && kt > 0 && katBul(i) > kt) hata('rolik kat sınırı', q.b.id + ' ' + katBul(i) + '>' + kt);
    if (q.it.ustYok) for (const j of deg[i]) if (Math.hypot(R[j].y - q.y, R[j].z - q.z) < R[j].r + q.r + 0.05 && !R[j].dn && R[j].z - R[j].r > 0.1 && R[j].b.item !== q.b.item && R[j].z - q.z > 0.35 * (R[j].r + q.r)) hata('üstüne konmaz roliğin üstünde rolik', q.b.id);
    // kendi adımında yerine girebilmeli: kapı tarafı ya da üstü açık olmalı
    if (!q.dn && opt.order !== false) {
      const once = [...R.filter((p) => p.s < q.s).map((p) => ({ ...p, y0: p.y - p.r, y1: p.y + p.r, f: Math.hypot(p.y - q.y, p.z - q.z) < p.r + q.r - 0.6 })), ...K.filter((k) => k.s < q.s).map((k) => ({ ...k, z: (k.z0 + k.z1) / 2, f: uz(q, k) < q.r - 0.6 }))];
      if (once.some((p) => p.f && p.x0 >= q.x1 - 0.5 && p.x0 < q.x1 + B) && once.some((p) => p.z > q.z && ov(p.x0, p.x1, q.x0, q.x1) > 0.5 && ov(p.y0, p.y1, q.y - q.r, q.y + q.r) > 0.6)) hata('rolik yerine giremez', q.b.id);
    }
  });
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
/* Dökme rolikli, demirli, çuvallı rastgele yük. randModel'e dokunulmaz: eski tohumlar aynı yükü vermeye devam eder. */
function rolikMal(r, i, ns, tur) {
  const ri = (a, b) => a + Math.floor(r() * (b - a + 1)), pick = a => a[ri(0, a.length - 1)], kind = tur || pick(['rolik', 'rolik', 'rolik', 'palet', 'palet', 'koli', 'cuval', 'demir', 'diger']);
  const o = { id: 'i' + i, stop: 's' + ri(0, ns - 1), name: 'M' + i, kind, pay: 0, dik: true, yan: false, ters: false, yon: 'auto', ustYok: false, zemin: false, kat: 0, ustKg: 0, yanMax: 0, shape: 'kutu', cik: 0 };
  if (kind === 'rolik' && r() < 0.85) { const D = pick([ri(8, 20), ri(15, 35), ri(25, 60)]); Object.assign(o, { shape: r() < 0.25 ? 'paket' : 'tek', w: D, h: D, l: ri(24, 240), qty: ri(1, r() < 0.3 ? 220 : 70), kg: r() < 0.9 ? ri(3, 90) : 0, zemin: r() < 0.12, ustYok: r() < 0.08, kat: r() < 0.1 ? ri(1, 5) : 0, pay: r() < 0.08 ? 1 : 0 }); if (r() < 0.1) { o.w += 0.5; o.h = o.w; } }
  else if (kind === 'rolik') Object.assign(o, { shape: 'paletli', l: ri(110, 200), w: ri(80, 120), h: ri(70, 150), qty: ri(1, 10), kg: ri(200, 800), kat: r() < 0.7 ? 1 : 0 });
  else if (kind === 'palet') { const [l, w] = pick([[120, 80], [120, 100], [100, 100]]); Object.assign(o, { l, w, h: ri(60, 200), qty: ri(1, 20), kg: ri(80, 900), yon: pick(['auto', 'auto', 'dik', 'yan']), kat: r() < 0.5 ? 1 : 0, ustYok: r() < 0.15, ustKg: r() < 0.2 ? ri(100, 900) : 0 }); }
  else if (kind === 'cuval') Object.assign(o, { l: ri(60, 110), w: ri(40, 65), h: ri(15, 45), qty: ri(5, 90), kg: ri(15, 50), kat: r() < 0.5 ? ri(2, 5) : 0 });
  else if (kind === 'demir') Object.assign(o, { shape: 'uzun', zemin: true, l: pick([600, 600, 1200, ri(300, 1300)]), w: ri(8, 30), h: ri(8, 35), qty: ri(2, 24), kg: ri(40, 500), kat: r() < 0.3 ? 1 : 0, cik: r() < 0.4 ? ri(2, 8) : 0 });
  else if (kind === 'koli') Object.assign(o, { l: ri(20, 80), w: ri(20, 60), h: ri(15, 70), qty: ri(5, 150), kg: ri(2, 30), yan: true, ters: true });
  else Object.assign(o, { l: ri(60, 400), w: ri(20, 120), h: ri(20, 120), qty: ri(1, 5), kg: ri(20, 900), zemin: true });
  return o;
}
function rolikModel(seed) {
  const r = rng(seed * 104729 + 7), ri = (a, b) => a + Math.floor(r() * (b - a + 1)), pick = a => a[ri(0, a.length - 1)], tente = r() < 0.75;
  const truck = Object.assign({ tol: pick([0, 0, 4]), side: tente && r() < 0.6, gross: 42000, tare: 15000, trTare: 7000, kpMax: 11000, axMax: 24000 }, tente ? pick([{ L: 1360, W: 240, H: 285 }, { L: 1360, W: 248, H: 270 }, { L: 1360, W: 248, H: 300 }, { L: 720, W: 245, H: 270 }]) : pick([TRUCKS[3], { L: 1360, W: 248, H: 270, doorW: 248, doorH: 260 }]));
  Object.assign(truck, { L0: truck.L, W0: truck.W, H0: truck.H, offX: 0, offY: 0, kp: 160, ax: Math.round(truck.L * 0.68), tente, kapak: pick([60, 60, 40, 80]), baba: pick([340, 340, 270, 450]), cadir: pick([4, 4, 3, 5, 0]), direk: pick([4, 4, 4, 5, 2.5, 0]), destek: pick([2, 2, 1]), rolH: r() < 0.2 ? ri(120, 260) : 0 });
  const ns = pick([1, 1, 1, 2, 3]), stops = []; for (let i = 0; i < ns; i++) stops.push({ id: 's' + i, name: 'D' + i });
  const items = [rolikMal(r, 0, ns, r() < 0.85 ? 'rolik' : 'demir')], ni = ri(0, 5); for (let i = 1; i <= ni; i++) items.push(rolikMal(r, i, ns));
  return { truck, stops, items, rules: { mix: r() < 0.85, heavy: true } };
}

/* Sabitleme listesinin denetimi: direk, gırgır, ştanga ve takoz hiçbir malın içinden geçmemeli, işini görmeli, sırası yüklemeye uymalı */
function sabitDenet(model, blocks, S, done) {
  const E = [], t = model.truck, by = {}, say = {}, hata = (m) => { if (!say[m]) { say[m] = 1; E.push(m); } }; model.items.forEach((i) => by[i.id] = i);
  const K = [], R = []; let yk = 0;
  blocks.forEach((b) => { const it = by[b.item]; if (b.rl) for (let i = 0; i < b.rl.length; i += 2) R.push({ x0: b.x, x1: b.x + b.dx, y: b.y + b.rl[i], z: b.z + b.rl[i + 1], r: b.uy / 2, s: b.step, dn: !!(done && done[b.id]) }); else for (let i = 0; i < b.nx; i++) for (let j = 0; j < b.ny; j++) K.push({ x0: b.x + i * b.dx / b.nx, x1: b.x + (i + 1) * b.dx / b.nx, y0: b.y + j * b.dy / b.ny, y1: b.y + (j + 1) * b.dy / b.ny, z0: b.z, z1: b.z + b.dz, s: b.step, dm: it.kind === 'demir', b }); });
  const ici = (a, disi, yk) => { for (const k of K) if (k !== disi && ov(a.x0, a.x1, k.x0, k.x1) > 0.05 && ov(a.y0, a.y1, k.y0, k.y1) > 0.05 && ov(a.z0, a.z1, k.z0, k.z1) > 0.05) return 'kutu'; for (const q of R) if (!(yk && q.dn) && ov(a.x0, a.x1, q.x0, q.x1) > 0.05 && Math.hypot(Math.max(a.y0, Math.min(q.y, a.y1)) - q.y, Math.max(a.z0, Math.min(q.z, a.z1)) - q.z) < q.r - 0.1) return 'rolik'; return ''; };
  if (done) { const kl = R.filter((q) => !q.dn && R.some((p) => p.dn && p.z > q.z && ov(p.x0, p.x1, q.x0, q.x1) > 0.5 && Math.hypot(p.y - q.y, p.z - q.z) < p.r + q.r + 0.1)).map((q) => q.s); R.forEach((q) => { if (kl.includes(q.s)) q.dn = true; }); }   // yüklenmiş roliğin altındaki de yerinden oynamaz
  const pay = yanPay(t);
  // takoz: demirden 10 cm'den çok taşan her parçanın taşan kenarında iki tane; hiçbir şeyle iç içe değil
  const TK = S.takoz.filter((q) => q.tur === 'takoz'), kutu = (q) => ({ x0: q.x, x1: q.x + q.dx, y0: q.y, y1: q.y + q.dy, z0: q.z, z1: q.z + q.dz });
  TK.forEach((q, i) => { const w = ici(kutu(q)); if (w) hata('takoz ' + w + ' içinde'); if (q.y < -0.05 || q.y + q.dy > t.W + 0.05 || q.dy < 0.5) hata('takoz dışarıda'); TK.forEach((p, j) => { if (j > i && ov(q.x, q.x + q.dx, p.x, p.x + p.dx) > 0.05 && ov(q.y, q.y + q.dy, p.y, p.y + p.dy) > 0.05) hata('takoz takozun içinde'); }); });
  K.forEach((k) => {
    if (k.dm || k.z0 < 1) return; const al = K.filter((q) => q.dm && Math.abs(q.z1 - k.z0) < 0.1 && ov(q.x0, q.x1, k.x0, k.x1) > 1 && ov(q.y0, q.y1, k.y0, k.y1) > 1); if (!al.length) return;
    for (const [bas, son] of [[Math.max(...al.map((q) => q.y1)), k.y1], [k.y0, Math.min(...al.map((q) => q.y0))]]) if (son - bas > 10.01) { const n = TK.filter((q) => Math.abs(q.z + q.dz - k.z0) < 0.1 && q.x > k.x0 - 0.1 && q.x + q.dx < k.x1 + 0.1 && q.y > bas - 0.1 && q.y + q.dy < son + 0.1); const yer = { x0: k.x0, x1: k.x1, y0: Math.max(bas, k.y0), y1: Math.min(son, k.y1) }; if (n.length < 2 && !R.some((q) => q.dn && q.z < k.z0 && ov(q.x0, q.x1, yer.x0, yer.x1) > 0 && ov(q.y - q.r, q.y + q.r, yer.y0, yer.y1) > 0) && !K.some((q) => q !== k && Math.abs(q.z1 - k.z0) < 1.1 && ov(q.x0, q.x1, yer.x0, yer.x1) > 1 && ov(q.y0, q.y1, yer.y0, yer.y1) > 1)) hata('taşan paletin altında takoz yok'); n.forEach((q) => { if (q.once > k.s) hata('takoz geç kalıyor'); }); }
  });
  // direk
  S.direk.forEach((q) => { const a = { x0: q.x - 5, x1: q.x + 5, y0: q.yan ? t.W - pay : 0, y1: q.yan ? t.W : pay, z0: q.z0, z1: q.z1 }, w = ici(a, null, true); if (w) hata('direk ' + w + ' içinde'); if (q.x < 5 || q.x > t.L - 5) hata('direk dışarıda'); if (S.baba.some((x) => Math.abs(x - q.x) < 5)) hata('direk babayla aynı yerde'); });
  const ic = S.baba.slice(1, -1);
  if (t.tente && t.direk > 0) R.forEach((q) => [0, 1].forEach((y) => {
    if (q.z <= S.kapak || (y ? t.W - pay - q.y - q.r : q.y - q.r - pay) > 2.9) return; const B = q.x1 - q.x0, m = (q.x0 + q.x1) / 2;
    const v = S.direk.filter((d) => d.yan === y && q.z > d.z0 && q.z < d.z1 && d.x > q.x0 && d.x < q.x1).map((d) => d.x).concat(ic.filter((x) => x > q.x0 && x < q.x1)).sort((a, b) => a - b); yk++;
    if (!(B < 90 || t.destek === 1 ? v.length >= 1 : v.length >= 2 && v[0] < m && v[v.length - 1] > m) && !S.eksik) hata('yandaki rolik yeterince direğe dayanmıyor');
    if (S.direk.some((d) => d.yan === y && d.x > q.x0 + 0.05 * B && d.x < q.x1 - 0.05 * B && d.once > q.s)) hata('direk rolikten sonra geliyor');
  }));
  // gırgır: üstünden geçtiği malların dışında kalmalı, üstü açık her roliği tutmalı
  S.girgir.forEach((g) => {
    const dis = (y, z) => { let alt = false, uz = 1e9; for (let i = 0; i + 1 < g.hat.length; i++) { const [a, b] = [g.hat[i], g.hat[i + 1]], vy = b[0] - a[0], vz = b[1] - a[1], k = Math.max(0, Math.min(1, ((y - a[0]) * vy + (z - a[1]) * vz) / (vy * vy + vz * vz || 1))); if (y >= a[0] && y <= b[0] && z <= a[1] + vz * (y - a[0]) / Math.max(1e-6, vy)) alt = true; uz = Math.min(uz, Math.hypot(y - a[0] - k * vy, z - a[1] - k * vz)); } return !alt && uz > 0.4; };
    if (g.x < 0 || g.x > t.L) hata('gırgır dışarıda');
    R.forEach((q) => { if (g.x <= q.x0 || g.x >= q.x1) return; if (g.yer === 'rolik') { for (let k = 0; k < 24; k++) if (dis(q.y + q.r * Math.cos(k / 12 * Math.PI), q.z + q.r * Math.sin(k / 12 * Math.PI))) { hata('gırgır rolikten geçiyor'); break; } if (q.s > g.sonra) hata('gırgır rolikten önce bağlanıyor'); } });
    K.forEach((k) => { if (g.x <= k.x0 || g.x >= k.x1 || (g.yer === 'demir' && !k.dm)) return; if (dis(k.y0, k.z1) || dis(k.y1, k.z1)) hata('gırgır kutudan geçiyor'); if (g.yer === 'demir' && k.s > g.sonra) hata('gırgır demirden önce bağlanıyor'); });
    if (g.yer === 'demir') { K.forEach((k) => { if (!k.dm && k.z0 > 1 && k.s <= g.sonra && ov(k.x0, k.x1, g.x, g.x + 0.1) > 0.05 && K.some((q) => q.dm && Math.abs(q.z1 - k.z0) < 0.1 && ov(q.x0, q.x1, k.x0, k.x1) > 0.1 && ov(q.y0, q.y1, k.y0, k.y1) > 0.1 && q.s <= g.sonra && g.once && g.once > k.s)) hata('demirin gırgırı üstüne mal konduktan sonra'); }); TK.forEach((q) => { if (g.x > q.x - 2 && g.x < q.x + q.dx + 2) hata('demirin gırgırı takoza denk'); }); }
    else S.direk.forEach((q) => { if (Math.abs(q.x - g.x) < 7) hata('gırgır direkle aynı yerde'); });
  });
  R.forEach((q) => { const B = q.x1 - q.x0; if (R.some((p) => p.z > q.z && Math.abs(p.y - q.y) < p.r + q.r * 0.5 && ov(p.x0, p.x1, q.x0, q.x1) > 0.4 * B)) return; if (!S.girgir.some((g) => g.yer === 'rolik' && g.x > q.x0 + 0.1 * B && g.x < q.x1 - 0.1 * B)) hata('üstteki rolikte gırgır yok'); });
  // ştanga: duvardan duvara uzanır; hiçbir malın içinden geçmez, tuttuğu malın yüzüne değer
  S.stanga.forEach((q) => {
    const w = ici({ x0: q.x - 2.4, x1: q.x + 2.4, y0: 0, y1: t.W, z0: q.z - 2.4, z1: q.z + 2.4 }); if (w) hata('ştanga ' + w + ' içinde'); if (q.x < 2 || q.x > t.L - 2) hata('ştanga dışarıda');
    if (t.tente && S.cadir.length && !S.cadir.includes(q.z)) hata('ştanga çadır demiri hizasında değil');
    if (!K.some((k) => q.z > k.z0 && q.z < k.z1 && Math.min(Math.abs(q.x - 2.6 - k.x1), Math.abs(q.x + 2.6 - k.x0)) < 0.3 && k.s <= q.sonra) && !R.some((c) => Math.abs(c.z - q.z) < c.r + 2.6 && Math.min(Math.abs(q.x - 2.6 - c.x1), Math.abs(q.x + 2.6 - c.x0)) < 0.3 && c.s <= q.sonra)) hata('ştanga mala değmiyor');
    S.direk.forEach((d) => { if (Math.abs(d.x - q.x) < 7 && q.z > d.z0 && q.z < d.z1) hata('ştanga direğe denk'); });
    // kabin tarafındaki ştanga: önündeki mallar konduktan sonra, dayanacak mal konmadan önce takılır
    const onde = Math.max(0, ...blocks.filter((b) => b.x < q.x - 0.5).map((b) => b.step)), degen = K.filter((k) => q.z > k.z0 && q.z < k.z1 && Math.abs(q.x + 2.6 - k.x0) < 0.3).map((k) => k.s).concat(R.filter((c) => Math.abs(c.z - q.z) < c.r + 2.6 && Math.abs(q.x + 2.6 - c.x0) < 0.3).map((c) => c.s));
    if (q.once && (q.yon > 0 || onde >= q.once || degen.some((s) => s < q.once))) hata('ştanga sırası yanlış');
    if (!q.once && q.yon < 0 && degen.length && onde < Math.min(...degen) && !K.concat(R).some((k) => k.x0 >= q.x && k.x0 < q.x + 101 && k.s <= onde)) hata('ştanga mal konduktan sonraya kalmış');
  });
  E.yan = yk; return E;
}
/* Planın dizdiği demir yere yayılmış olmalı: birden çok katlı yığının yerden yüksekliği, altındaki demirlerin genişliğini geçmez (elle taşınınca aranmaz) */
function demirDenet(m, blocks) {
  const dm = Object.fromEntries(m.items.filter((i) => i.kind === 'demir').map((i) => [i.id, 1])), B = blocks.filter((b) => dm[b.item]), e = [];
  B.forEach((b) => {
    if (b.z < 0.01 && b.nz === 1) return;
    const l = B.filter((q) => q.z < 0.01 && ov(q.x, q.x + q.dx, b.x, b.x + b.dx) > 0.1).map((q) => [q.y, q.y + q.dy]).sort((p, q) => p[0] - q[0]); let en = 0, son = -1e9;
    l.forEach((q) => { en += Math.max(0, q[1] - Math.max(son, q[0])); son = Math.max(son, q[1]); });
    if (b.z + b.dz > en + 0.1) e.push('demir duvar gibi dizilmiş: ' + b.id + ' yükseklik ' + (b.z + b.dz) + ', taban ' + en);
  });
  return e;
}
/* Ekran testleri için: uygulamadaki dorseden motorun gördüğü yük alanı; 3B'de ekran kartına gitmesi gereken köşe sayısı */
const dorse = (T) => ({ L: T.L - T.gapF - T.gapR, W: T.W - 2 * T.gapS, H: T.H + T.kademe * T.kademeCm - T.gapT, offX: T.gapF, offY: T.gapS, side: T.side, doorW: T.doorW, doorH: T.doorH, tente: T.tente, kapak: T.kapak, baba: T.baba, cadir: T.cadir, direk: T.direk, destek: T.destek, rolH: T.rolH });
function koseler(B) {
  const top = (f) => B.filter(f).reduce((a, b) => a + b.n, 0), yn = top((b) => b.rnd !== null && !b.rl), rn = top((b) => b.rl), kenar = yn > 800 ? 0 : yn > 400 ? 8 : yn > 150 ? 12 : 18, rk = rn > 900 ? 6 : rn > 400 ? 8 : rn > 150 ? 12 : 18;
  return B.reduce((a, b) => a + (b.rl ? b.n * 12 * rk : b.tur === 'paletli' ? b.n * 72 : b.rnd !== null && kenar ? b.n * 12 * kenar : 36), 0);
}
/* Dört örnek yük: demirin üstünde palet ve rolik · üç kalınlıkta karışık rolik · paletli rolik, streçli paket ve tek rolik · üç duraklı çuval, palet ve rolik */
const DENEME = (() => {
  const T = { L: 1360, W: 248, H: 270, L0: 1360, W0: 248, H0: 270, offX: 0, offY: 0, side: true, gross: 40000, tare: 14500, trTare: 6800, kp: 160, ax: 925, kpMax: 11000, axMax: 24000, tol: 0, doorW: 0, doorH: 0, tente: true, kapak: 60, baba: 340, cadir: 4, direk: 4, destek: 2, rolH: 0 };
  const mal = (id, kind, l, w, h, kg, qty, stop, ek) => ({ pay: 0, dik: true, yan: false, ters: false, yon: 'auto', ustYok: false, zemin: false, kat: 0, ustKg: 0, yanMax: 0, shape: 'kutu', cik: 0, id, name: id, kind, l, w, h, kg, qty, stop, ...ek });
  const top = (id, D, B, kg, qty, stop, ek) => mal(id, 'rolik', B, D, D, kg, qty, stop, { shape: 'tek', ...ek });
  const m = (stops, items, rules) => ({ truck: { ...T }, stops: stops.map((id) => ({ id, name: id })), items, rules: { mix: true, heavy: true, ...rules } });
  return {
    demirli: m(['s'], [mal('demir', 'demir', 1200, 20, 30, 400, 10, 's', { shape: 'uzun', zemin: true, cik: 5 }), mal('palet', 'palet', 120, 80, 90, 300, 30, 's', { kat: 1 }), top('esit', 35, 150, 45, 100, 's')]),
    karisik: m(['s'], [top('buyuk', 45, 200, 85, 80, 's'), top('orta', 28, 160, 30, 240, 's'), top('ince', 15, 150, 9, 240, 's')]),
    paletli: m(['s'], [mal('rolikpalet', 'rolik', 160, 120, 138, 640, 14, 's', { shape: 'paletli', kat: 1 }), top('paket', 45, 150, 63, 35, 's', { shape: 'paket' }), top('orta', 28, 160, 30, 60, 's')]),
    cuvalli: m(['kapi', 'orta', 'kabin'], [mal('cuval', 'cuval', 90, 60, 40, 25, 36, 'kabin', { kat: 3 }), mal('palet', 'palet', 120, 80, 190, 450, 12, 'orta', { kat: 1 }), top('buyuk', 45, 200, 85, 20, 'kapi'), top('ortat', 28, 160, 30, 60, 'kapi'), top('ince', 15, 150, 9, 60, 'kapi')], { mix: false }),
  };
})();
module.exports = { check, randModel, randItem, rng, ov, TRUCKS, rolikMal, rolikModel, sabitDenet, demirDenet, dorse, koseler, dokme, DENEME };
