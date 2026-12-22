/* Motor sınaması. Kullanım: node test/motor.cjs [ilk tohum] [adet] [plan|esle|hepsi]
   plan: rastgele yükleri boş dorseye dizer · esle: dizili planda listeyi değiştirip sync/fill/displace/splitBy sonuçlarını denetler */
const E = require('../src/motor.js'), D = require('./denetle.cjs');
const from = +(process.argv[2] || 1), count = +(process.argv[3] || 60), mode = process.argv[4] || 'hepsi';
const PB = { budget: 60, random: 10 };
let bad = 0, n = 0; const kinds = {}, t0 = Date.now(), stat = { off0: 0, off1: 0, big0: 0, big1: 0, m: 0, moved: 0, added: 0, un: 0, worst: 0 };
function fail(seed, what, errs) { bad++; const k = errs[0].replace(/[ib]?\d+/g, '#').slice(0, 60); kinds[what + ': ' + k] = (kinds[what + ': ' + k] || 0) + 1; if (bad <= 12) console.log('HATA tohum ' + seed + ' · ' + what + ' · ' + errs.slice(0, 3).join(' | ')); }
function lateral(m, blocks) { let w = 0, s = 0; const by = {}; m.items.forEach(i => by[i.id] = i); blocks.forEach(b => { const k = b.n * (by[b.item].kg || 0); w += k; s += k * (b.y + b.dy / 2); }); return w ? Math.abs(s / w - m.truck.W / 2) : 0; }
for (let seed = from; seed < from + count; seed++) {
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
