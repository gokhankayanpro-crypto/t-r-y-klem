/* Motor sınaması. Kullanım: node test/motor.cjs [ilk tohum] [adet] [plan|esle|rolik|hepsi]
   plan: rastgele yükleri boş dorseye dizer · esle: dizili planda listeyi değiştirip sync/fill/displace/splitBy sonuçlarını denetler
   rolik: dökme rolikli, demirli, çuvallı yükler: yığın, sabitleme, elle oynama, yükleme işareti, listeyle eşleme; ayrıca örnek yükler ve bilerek bozulmuş yerleşimler */
const E = require('../src/motor.js'), D = require('./denetle.cjs');
const from = +(process.argv[2] || 1), count = +(process.argv[3] || 60), mode = process.argv[4] || 'hepsi';
const PB = { budget: 60, random: 10 };
let bad = 0, n = 0; const kinds = {}, t0 = Date.now(), stat = { off0: 0, off1: 0, big0: 0, big1: 0, m: 0, moved: 0, added: 0, un: 0, worst: 0 };
function fail(seed, what, errs) { bad++; const k = errs[0].replace(/[ib]?\d+/g, '#').slice(0, 60); kinds[what + ': ' + k] = (kinds[what + ': ' + k] || 0) + 1; if (bad <= 12) console.log('HATA tohum ' + seed + ' · ' + what + ' · ' + errs.slice(0, 3).join(' | ')); }
function lateral(m, blocks) { let w = 0, s = 0; const by = {}; m.items.forEach(i => by[i.id] = i); blocks.forEach(b => { const k = b.n * (by[b.item].kg || 0); w += k; s += k * (b.y + b.dy / 2); }); return w ? Math.abs(s / w - m.truck.W / 2) : 0; }
/* ---- dökme rolik, demir, çuval ---- */
const RS = { yük: 0, rolik: 0, yan: 0, direk: 0, gırgır: 0, ştanga: 0, takoz: 0, el: 0, eşleme: 0, enUzun: 0 };
const yerler = (l) => JSON.stringify(l.map((b) => [b.id, b.item, b.x, b.y, b.z, b.dx, b.dy, b.dz, b.n, b.step, b.rl]).sort((a, b) => a[9] - b[9]));
function rolikSina(seed) {
  const m = D.rolikModel(seed), t1 = Date.now(), p = E.plan(m, PB), r = D.rng(seed * 6007 + 3), ri = (a, b) => a + Math.floor(r() * (b - a + 1)); n++; RS.yük++; RS.enUzun = Math.max(RS.enUzun, Date.now() - t1);
  let e = D.check(m, p.blocks, p.unplaced).concat(D.demirDenet(m, p.blocks)); if (e.length) return fail(seed, 'rolik plan', e);
  const an = E.analyze(m, p.blocks, p.unplaced); if (an.unsup.length || an.viol.length || an.crush.length) return fail(seed, 'rolik denetim', ['altı boş ' + an.unsup.length + ' sıra ' + an.viol.length + ' ezik ' + an.crush.length]);
  const S = E.sabitle(m, p.blocks), h = D.sabitDenet(m, p.blocks, S); if (h.length) return fail(seed, 'sabitleme', h);
  RS.yan += h.yan; RS.direk += S.direk.length; RS.gırgır += S.girgir.length; RS.ştanga += S.stanga.length; RS.takoz += S.takoz.length; p.blocks.forEach((b) => { if (b.rl) RS.rolik += b.n; });
  if (yerler(E.yigin(m, p.blocks, {}, 0).blocks) !== yerler(p.blocks)) return fail(seed, 'rolik yeniden yığma', ['aynı kutular başka yığın verdi']);
  // "yüklendi" işareti sırayla konmasa da adım sırası tutarlı kalır: hiçbir malın altı ondan sonra yazılmaz
  { const q = p.blocks.map((b) => ({ ...b })), r3 = D.rng(seed * 31 + 7), d3 = {}; q.forEach((b) => { if (r3() < 0.25) d3[b.id] = 1; }); E.stepSort(q, d3); n++; e = D.check(m, q, p.unplaced, { order: false }).filter((x) => /adım|tutunamıyor|altı boş/.test(x)); if (e.length) return fail(seed, 'sırasız işaret', e); }
  // sırayla yüklenirken kalan adımların sırası değişmez (yarıda yenilenen sayfada, bağlantıyla geçilen telefonda)
  { const s0 = p.blocks.slice().sort((a, b) => a.step - b.step), ids = (l) => l.map((b) => b.id).join(), r4 = D.rng(seed * 17 + 3); for (let k = 0; k < 3; k++) { const nn = Math.ceil(r4() * s0.length), q = s0.map((b) => ({ ...b })), d4 = {}; q.slice(0, nn).forEach((b) => { d4[b.id] = 1; if (k > 1) b.step = 0; }); E.stepSort(q, d4); n++; if (ids(q) !== ids(s0)) return fail(seed, 'sıralı işaret', [nn + ' adım yüklüyken sıra değişti']); } }
  // ---- bir bölümü yüklendi, kutular elle oynatıldı; her hamleden sonra yığın yeniden hesaplanır (uygulamadaki gibi) ----
  let bl = p.blocks, done = {}, ust = 0, order = true, turned = false; bl.forEach((b) => ust = Math.max(ust, +b.id.slice(1)));
  const nd = r() < 0.5 ? ri(0, bl.length) : 0; bl.slice().sort((a, b) => a.step - b.step).slice(0, nd).forEach((b) => done[b.id] = 1);
  const kutuDisi = (u) => u.filter((x) => !E.dokme(m.items.find((i) => i.id === x.item))); let un = p.unplaced;
  for (let k = 0; k < 4; k++) {
    const K = bl.filter((b) => !b.rl), w = ri(0, 6); if (!K.length) break;
    const b = K[ri(0, K.length - 1)], yk0 = bl.filter((x) => x.rl && done[x.id]); let q, ad = '', yeniUn = null;
    if (w === 0) { q = E.slide(m, bl, b.id, [[1, 0], [0, 1], [-1, 0], [0, -1]][ri(0, 3)], undefined, done); ad = 'kaydır'; }
    else if (w === 1) { q = E.rotate(m, bl, b.id, done); ad = 'çevir'; if (q.ok) turned = true; }
    else if (w === 2) { q = E.splitBy(bl, b.id, ri(1, b.nx), ri(1, b.ny), ri(1, b.nz)); ad = 'böl'; if (q.ok && done[b.id]) q.ids.forEach((i) => done[i] = 1); }
    else if (w === 3) { q = E.displace(m, bl, b.id, ri(0, m.truck.L), ri(0, m.truck.W), done); ad = 'yerini al'; if (q.ok) { for (const i in done) if (!q.blocks.some((x) => x.id === i)) delete done[i]; yeniUn = kutuDisi(un); for (const i in q.left) { const v = yeniUn.find((x) => x.item === i); if (v) v.qty += q.left[i]; else yeniUn.push({ item: i, qty: q.left[i] }); } } }
    else if (w === 4) { q = E.center(m, bl); ad = 'ortala'; if (yk0.length) continue; }
    else if (w === 5) { q = E.shift(m, bl, ri(-100, 200)); ad = 'boyuna kaydır'; }
    else { q = E.moveTo(m, bl, b.id, ri(0, m.truck.L), ri(0, m.truck.W), { done }); ad = 'taşı'; }
    n++; RS.el++; if (!q.ok) { if (!q.why) return fail(seed, 'rolik ' + ad, ['sebepsiz ret']); continue; }
    if (w !== 5) order = false;
    const y = E.yigin(m, q.blocks, done, ust), u = (yeniUn || kutuDisi(un)).concat(y.unplaced); ust = y.idMax;
    for (const i in done) if (!y.blocks.some((x) => x.id === i)) return fail(seed, 'rolik ' + ad, ['olmayan blok yüklendi işaretli']);
    if (w !== 5) for (const x of yk0) if (done[x.id] && JSON.stringify(y.blocks.find((z) => z.id === x.id).rl) !== JSON.stringify(x.rl)) return fail(seed, 'rolik ' + ad, ['yüklenmiş rolik oynadı']);
    if (w !== 2 && yk0.length && yk0.some((x) => !done[x.id])) return fail(seed, 'rolik ' + ad, ['yüklenmiş rolik işareti düştü']);
    e = D.check(m, y.blocks, u, { order: order && !Object.keys(done).length, turned, done, fresh: Object.fromEntries(y.blocks.filter((x) => x.rl).map((x) => [x.id, 1])) }).filter((x) => !/^eziliyor/.test(x)); if (e.length) return fail(seed, 'rolik ' + ad + (nd ? '+yüklendi' : ''), e);
    const h2 = D.sabitDenet(m, y.blocks, E.sabitle(m, y.blocks), done); if (h2.length) return fail(seed, 'sabitleme ' + ad, h2);
    bl = y.blocks; un = u;
  }
  // ---- listeyle eşleme ----
  for (let k = 0; k < 4; k++) {
    const w = ri(0, 9), it = m.items[ri(0, m.items.length - 1)]; let ad = '';
    if (w <= 2) { m.items.push(D.rolikMal(r, 100 + seed * 10 + k, m.stops.length)); ad = 'ekle'; }
    else if (w === 3 && m.items.length > 1) { m.items = m.items.filter((x) => x !== it); ad = 'sil'; }
    else if (w === 4) { it.qty = Math.max(1, Math.floor(it.qty * r())); ad = 'azalt'; }
    else if (w === 5) { it.qty += ri(1, 40); ad = 'artır'; }
    else if (w === 6) { it.l = Math.max(5, it.l + ri(-8, 12)); if (E.dokme(it)) { it.w = Math.max(5, it.w + ri(-3, 4)); it.h = it.w; } ad = 'ölçü'; }
    else if (w === 7) { const f = ri(0, 3); if (f === 0) it.ustYok = !it.ustYok; else if (f === 1) it.zemin = !it.zemin; else if (f === 2) it.kat = ri(0, 3); else it.kg = ri(0, 60); ad = 'kural' + f; }
    else if (w === 8) { Object.assign(m.truck, { direk: ri(0, 6), destek: ri(1, 2), kapak: ri(30, 90), rolH: ri(0, 1) * ri(100, 250) }); if (r() < 0.4) { m.truck.H = 260; m.truck.H0 = 260; } ad = 'dorse'; }
    else { it.stop = 's' + ri(0, m.stops.length - 1); ad = 'durak'; }
    if (w === 3 || w === 9 || w === 7 || w === 8) order = false;
    if (ad === 'sil') { const d3 = Object.assign({}, done), y = E.sync(m, bl.filter((b) => b.item !== it.id), d3, ust, true); e = D.check(m, y.blocks, y.unplaced, { order: false, turned, done: d3, fresh: y.fresh }); n++; if (e.length) return fail(seed, 'rolik yarım kalan sil', e); }
    const once = JSON.stringify(bl), dn = Object.keys(done).length, t2 = Date.now(), s = E.sync(m, bl, done, ust); n++; RS.eşleme++; RS.enUzun = Math.max(RS.enUzun, Date.now() - t2);
    if (JSON.stringify(bl) !== once) return fail(seed, 'rolik sync ' + ad, ['girdi bloklarını değiştirdi']);
    for (const i in done) if (!s.blocks.some((b) => b.id === i)) return fail(seed, 'rolik sync ' + ad, ['olmayan blok yüklendi işaretli']);
    e = D.check(m, s.blocks, s.unplaced, { order: order && !dn, turned, done, fresh: s.fresh }); if (e.length) return fail(seed, 'rolik sync ' + ad + (dn ? '+yüklendi' : ''), e);
    const h2 = D.sabitDenet(m, s.blocks, E.sabitle(m, s.blocks), done); if (h2.length) return fail(seed, 'sabitleme sync ' + ad, h2);
    const d2 = Object.assign({}, done), s2 = E.sync(m, s.blocks, d2, s.idMax); if (s2.moved || (!s2.added && yerler(s2.blocks) !== yerler(s.blocks))) return fail(seed, 'rolik sync tekrar ' + ad, ['ikinci çağrı yerleşimi değiştirdi']);
    bl = s.blocks; un = s.unplaced; ust = s.idMax;
  }
}
// Örnek yükler: hepsi sığmalı, boy ve adım sayısı artmamalı. Bilerek bozulmuş yerleşimleri denetleyici yakalamalı (yakalamıyorsa öbür sonuçlara da güvenilmez).
function ornekler() {
  const bek = { demirli: [1200, 7, 16, 8, 2], karisik: [1200, 24, 28, 7, 2], paletli: [1120, 20, 22, 6, 2], cuvalli: [1110, 10, 12, 3, 3] }, kl = (x) => JSON.parse(JSON.stringify(x)), P = {};
  for (const ad in D.DENEME) {
    const m = D.DENEME[ad], p = E.plan(m, { budget: 1e9, random: 10 }), S = E.sabitle(m, p.blocks), boy = Math.max(...p.blocks.map((b) => b.x + b.dx)), [L, adim, direk, girgir, stanga] = bek[ad]; n++; P[ad] = { m, p, S };
    const e = D.check(m, p.blocks, p.unplaced).concat(D.sabitDenet(m, p.blocks, S)); if (e.length) fail(ad, 'örnek yük', e);
    if (p.unplaced.length || boy > L + 0.1 || p.blocks.length > adim || S.eksik || S.direk.length > direk || S.girgir.length > girgir || S.stanga.length > stanga) fail(ad, 'örnek yük', ['beklenenden kötü: ' + JSON.stringify([p.unplaced, boy, p.blocks.length, S.eksik, S.direk.length, S.girgir.length, S.stanga.length])]);
  }
  const boz = (ad, ne, beklenen, f) => {
    const m = kl(P[ad].m), l = kl(P[ad].p.blocks), S = kl(P[ad].S), un = kl(P[ad].p.unplaced), bul = (id) => l.filter((b) => b.item === id), son = (id) => bul(id).sort((a, b) => b.step - a.step)[0]; n++;
    f({ m, l, S, un, bul, son }); const e = D.check(m, l, un).concat(D.sabitDenet(m, l, S)); if (!e.some((x) => beklenen.test(x))) fail(ad, 'bozuk yerleşim yakalanmadı', [ne + ' → ' + (e.slice(0, 3).join(' | ') || 'temiz')]);
  };
  boz('karisik', 'üstteki rolikler havaya kalktı', /tutunamıyor|altı boş/, (q) => { q.son('ince').z += 12; });
  boz('karisik', 'rolik rolik içinde', /rolik rolik içinde/, (q) => { q.son('ince').z -= 5; });
  boz('karisik', 'rolik direk payına girdi', /dışarı taşıyor/, (q) => { q.bul('buyuk')[0].y -= 3; });
  boz('karisik', 'bir rolik eksildi', /adet|sayı|tutm/, (q) => { const b = q.son('ince'); b.rl.length -= 2; b.n--; b.ny--; });
  boz('karisik', 'üstteki rolik alttakinden önce', /tutunamıyor|altı boş/, (q) => { const a = q.son('ince'), b = q.bul('buyuk').sort((x, y) => x.step - y.step)[0], s = a.step; a.step = b.step; b.step = s; });
  boz('karisik', 'üstüne konmaz', /üstüne konmaz|kat sınırı/, (q) => { q.m.items[0].ustYok = true; });
  boz('demirli', 'palet roliğin içine girdi', /içinde|örtüş|üst üste|çakış/, (q) => { q.son('palet').z += 8; });
  boz('demirli', 'paletin üstüne rolik konmaz', /üstüne rolik konmaz/, (q) => { q.m.items[1].ustYok = true; });
  boz('cuvalli', 'durak sırası ters', /durak sırası|sıra/, (q) => { q.m.items[2].stop = 'kabin'; q.m.items[0].stop = 'kapi'; q.l.forEach((b) => { b.order = { buyuk: 3, cuval: 1 }[b.item] || b.order; }); });
  boz('karisik', 'direkler eksik', /direğe dayanmıyor/, (q) => { q.S.direk = q.S.direk.filter((d) => d.yan); });
  boz('karisik', 'direk geç geliyor', /direk rolikten sonra/, (q) => { q.S.direk.forEach((d) => { d.once = 99; }); });
  boz('paletli', 'direk rolik paletinin içinde', /direk kutu içinde/, (q) => { q.m.truck.direk = 9; q.S.direk.forEach((d) => { d.z0 = 0; }); });
  boz('karisik', 'gırgır yok', /gırgır yok/, (q) => { q.S.girgir.pop(); });
  boz('karisik', 'gırgır roliklerin içinden', /gırgır rolikten geçiyor/, (q) => { q.S.girgir[0].hat.forEach((h, i, l) => { if (i && i < l.length - 1) h[1] -= 9; }); });
  boz('karisik', 'gırgır direkle aynı yerde', /gırgır direkle/, (q) => { q.S.girgir[0].x = q.S.direk[0].x; });
  boz('demirli', 'takoz yok', /takoz yok/, (q) => { q.S.takoz = q.S.takoz.filter((t) => t.tur !== 'takoz'); });
  boz('demirli', 'takoz demirin içinde', /takoz kutu içinde/, (q) => { q.S.takoz.filter((t) => t.tur === 'takoz')[0].y -= 30; });
  boz('demirli', 'ştanga malın içinde', /ştanga (kutu|rolik) içinde/, (q) => { q.S.stanga[0].x -= 20; });
  boz('demirli', 'ştanga boşta', /ştanga mala değmiyor/, (q) => { q.S.stanga.forEach((s) => { s.x += 9; }); });
  boz('cuvalli', 'ştanga erken takılıyor', /ştanga sırası yanlış/, (q) => { q.S.stanga.find((s) => s.once).once = 1; });
  boz('cuvalli', 'ştanga geç takılıyor', /mal konduktan sonraya kalmış/, (q) => { delete q.S.stanga.find((s) => s.once).once; });
  { n++; const d = P.demirli, bl = kl(d.p.blocks).filter((b) => b.item !== 'demir'); bl.push(Object.assign(kl(d.p.blocks.find((b) => b.item === 'demir')), { ny: 1, nz: 10, dy: 20, dz: 300 })); if (!D.demirDenet(d.m, bl).length || D.demirDenet(d.m, d.p.blocks).length) fail('demirli', 'denetleyici', ['duvar gibi dizilen demiri yakalamadı']); }
}
if (mode === 'rolik' || mode === 'hepsi') { ornekler(); for (let seed = from; seed < from + count; seed++) rolikSina(seed); console.log('rolik', JSON.stringify(RS)); }
for (let seed = from; seed < from + count && mode !== 'rolik'; seed++) {
  const m = D.randModel(seed);
  if (mode !== 'esle') {
    const a = E.plan(m, { ...PB, balance: false }), b = E.plan(m, PB); n++;
    let e = D.check(m, b.blocks, b.unplaced); if (e.length) fail(seed, 'plan', e);
    const o0 = lateral(m, a.blocks), o1 = lateral(m, b.blocks); stat.m++; stat.off0 += o0; stat.off1 += o1; if (o0 > 10) stat.big0++; if (o1 > 10) stat.big1++; if (o0 > m.truck.W * 0.08) stat.al0 = (stat.al0 || 0) + 1; if (o1 > m.truck.W * 0.08) stat.al1 = (stat.al1 || 0) + 1;
    if (o1 > o0 + 0.5 && a.blocks.length === b.blocks.length) fail(seed, 'denge', ['denge kötüleşti ' + o0.toFixed(1) + '→' + o1.toFixed(1)]);
  }
  if (mode === 'plan') continue;
  // ---- elle düzeltme araçları: yerini al, ortala, kaydır ----
  { const r = D.rng(seed * 31 + 5), ri = (a, b) => a + Math.floor(r() * (b - a + 1)); let p = E.plan(m, PB), bl = p.blocks, un = p.unplaced;
    for (let k = 0; k < 4 && bl.length; k++) {
      const b = bl[ri(0, bl.length - 1)], q = E.displace(m, bl, b.id, ri(0, m.truck.L), ri(0, m.truck.W)); n++;
      if (!q.ok) continue;
      const u = un.slice(); for (const id in q.left) u.push({ item: id, qty: q.left[id] });
      const e = D.check(m, q.blocks, u, { order: false }).filter(x => !/^eziliyor/.test(x)); if (e.length) { fail(seed, 'yerini al', e); break; }
      bl = q.blocks; un = u;
    }
    const pb = p.blocks, off0 = lateral(m, pb), c = E.center(m, pb); n++;
    if (c.ok) { const e = D.check(m, E.stepSort(c.blocks), p.unplaced); if (e.length) fail(seed, 'ortala', e); if (lateral(m, c.blocks) > off0) fail(seed, 'ortala', ['kötüleşti']); stat.c0 = (stat.c0 || 0) + (off0 > m.truck.W * 0.08); stat.c1 = (stat.c1 || 0) + (lateral(m, c.blocks) > m.truck.W * 0.08); }
    const s = E.shift(m, pb, ri(-200, 300)); if (s.ok) { const e = D.check(m, E.stepSort(s.blocks), p.unplaced); if (e.length) fail(seed, 'kaydır', e); }
  }
  // ---- listeyle eşleme ----
  const r = D.rng(seed * 7919 + 13), ri = (a, b) => a + Math.floor(r() * (b - a + 1));
  let p = E.plan(m, PB), blocks = p.blocks, done = {}, un = p.unplaced, orderSafe = true, turned = false;
  const nd = r() < 0.5 ? ri(0, blocks.length) : 0; blocks.slice().sort((a, b) => a.step - b.step).slice(0, nd).forEach(b => done[b.id] = 1);
  // elle birkaç hareket
  for (let k = 0; k < ri(0, 3) && blocks.length; k++) {
    const b = blocks[ri(0, blocks.length - 1)]; let q; const w = ri(0, 3);
    if (w === 0) q = E.slide(m, blocks, b.id, [[1, 0], [0, 1], [-1, 0], [0, -1]][ri(0, 3)]);
    else if (w === 1) q = E.rotate(m, blocks, b.id);
    else if (w === 2) q = E.splitBy(blocks, b.id, ri(1, b.nx), ri(1, b.ny), ri(1, b.nz));
    else q = E.moveTo(m, blocks, b.id, ri(0, m.truck.L), ri(0, m.truck.W));
    if (q.ok) { if (w === 1) turned = true; blocks = q.blocks; orderSafe = false; if (w === 2) { const was = done[b.id]; if (was) q.ids.forEach(i => done[i] = 1); } }
  }
  E.stepSort(blocks, done);
  let e0 = D.check(m, blocks, un, { order: orderSafe, turned }).filter(x => !/^eziliyor/.test(x)); if (e0.length) { fail(seed, 'elle', e0); continue; }
  for (let k = 0; k < 4; k++) {
    const w = ri(0, 9), it = m.items[ri(0, m.items.length - 1)]; let what = '';
    if (w <= 2) { m.items.push(D.randItem(r, 100 + seed * 10 + k, m.stops.length)); what = 'ekle'; }
    else if (w === 3 && m.items.length > 1) { m.items = m.items.filter(x => x !== it); what = 'sil'; }
    else if (w === 4) { it.qty = Math.max(1, Math.floor(it.qty * r())); what = 'azalt'; }
    else if (w === 5) { it.qty = it.qty + ri(1, 40); what = 'artır'; }
    else if (w === 6) { it.l += ri(-8, 12); it.l = Math.max(5, it.l); what = 'ölçü'; }
    else if (w === 7) { const f = ri(0, 4); if (f === 0) it.ustYok = !it.ustYok; else if (f === 1) it.zemin = !it.zemin; else if (f === 2) it.kat = ri(0, 3); else if (f === 3) it.ustKg = ri(0, 90); else { it.kg = ri(0, 60); } what = 'kural' + f; }
    else if (w === 8) { const t2 = D.TRUCKS[ri(0, 4)]; delete m.truck.doorW; delete m.truck.doorH; Object.assign(m.truck, t2); if (r() < 0.5) m.truck.tol = ri(0, 5); what = 'dorse'; }
    else { it.stop = 's' + ri(0, m.stops.length - 1); what = 'durak'; orderSafe = false; }
    const before = JSON.stringify(blocks), t1 = Date.now(), dn0 = Object.keys(done).length;
    if (what === 'sil') { const d3 = Object.assign({}, done), y = E.sync(m, blocks.filter((b) => b.item !== it.id), d3, 9999, true), e = D.check(m, y.blocks, y.unplaced, { order: orderSafe, turned, done: d3, fresh: y.fresh }); n++; if (e.length) { fail(seed, 'yarım kalan sil', e); break; } }   // hesap bitmeden sayfa yenilendi: silinen malın blokları çıkmış, üstündekiler duruyor
    const s = E.sync(m, blocks, done); stat.worst = Math.max(stat.worst, Date.now() - t1); n++;
    if (JSON.stringify(blocks) !== before) fail(seed, 'sync ' + what, ['girdi bloklarını değiştirdi']);
    stat.moved += s.moved; stat.added += s.added; s.unplaced.forEach(u => stat.un += u.qty);
    for (const k2 in done) if (!s.blocks.some(b => b.id === k2)) fail(seed, 'sync ' + what, ['olmayan blok yüklendi işaretli']);
    const e = D.check(m, s.blocks, s.unplaced, { order: orderSafe, turned, done, fresh: s.fresh }); if (e.length) { fail(seed, 'sync ' + what + (dn0 ? '+yüklendi' : ''), e); break; }
    // tekrar çağrılınca hiçbir şey değişmemeli
    const s2 = E.sync(m, s.blocks, Object.assign({}, done)); if (s2.moved) fail(seed, 'sync tekrar ' + what, ['ikinci çağrı mal oynattı ' + s2.moved]);
    blocks = s.blocks; un = s.unplaced;
  }
}
console.log(JSON.stringify({ tohum: from + '-' + (from + count - 1), sınama: n, hata: bad, sn: ((Date.now() - t0) / 1000).toFixed(1), ortSapmaÖnce: stat.m ? (stat.off0 / stat.m).toFixed(1) : 0, ortSapmaSonra: stat.m ? (stat.off1 / stat.m).toFixed(1) : 0, '10cm+ önce': stat.big0, '10cm+ sonra': stat.big1, '%8+ önce': stat.al0 || 0, '%8+ sonra': stat.al1 || 0, ortala: (stat.c0 || 0) + '→' + (stat.c1 || 0), yerDeğişen: stat.moved, yeni: stat.added, dışarıda: stat.un, enUzunSyncMs: stat.worst }));
if (bad) { console.log(kinds); process.exitCode = 1; }
