/* ---------- plan kodu ---------- */
// Otomatik planın yerleşimi koda kısa biçimde eklenir (blok başına bir sayı dizisi): alıcının cihazı planı yeniden hesaplayıp başka dizmesin.
// 14 sayı; sıkışık blokta ardından üç asıl ölçü, dökme rolikte [her roliğin y, z yeri] ve yığının başladığı yer gelir.
var VDIR = ['h', 'w', 'l'];
function packBlocks(blocks) {
  var idx = {};
  ST.model.items.forEach(function (it, i) { idx[it.id] = i; });
  return (blocks || ST.plan.blocks).map(function (b) {
    var a = [idx[b.item], b.x, b.y, b.z, b.dx, b.dy, b.dz, b.nx, b.ny, b.nz, b.ux, b.uy, b.uz, Math.max(0, VDIR.indexOf(b.v))];
    if (b.rl) a.push(b.rl, num(b.x0)); else if (b.sq) a.push(b.ox, b.oy, b.oz);
    return a;
  });
}
// Kısa yerleşimi bloklara çevirir. Beklenmeyen bir değer varsa null döner (plan yeniden hesaplanır).
function unpackBlocks(c, m) {
  if (!Array.isArray(c) || !c.length) return null;
  var ord = {}, out = [];
  function cnt(v) { return typeof v === 'number' && v >= 1 && v <= 1e5 && Math.floor(v) === v; }
  m.stops.forEach(function (s, i) { ord[s.id] = i + 1; });
  for (var i = 0; i < c.length; i++) {
    var a = c[i], it = (Array.isArray(a) && a.length >= 14 && typeof a[0] === 'number') ? m.items[a[0]] : null;
    if (!it || !cnt(a[7]) || !cnt(a[8]) || !cnt(a[9])) return null;
    var b = { id: 'b' + (i + 1), item: it.id, order: ord[it.stop] || 1, x: a[1], y: a[2], z: a[3], dx: a[4], dy: a[5], dz: a[6], nx: a[7], ny: a[8], nz: a[9], ux: a[10], uy: a[11], uz: a[12], v: VDIR[a[13]] || 'h', n: a[7] * a[8] * a[9] };
    if (Array.isArray(a[14])) { b.rl = a[14]; if (num(a[15]) > 0) b.x0 = num(a[15]); }
    else if (a.length >= 17) { b.sq = 1; b.ox = a[14]; b.oy = a[15]; b.oz = a[16]; }
    out.push(b);
  }
  return out;
}
function planCode() {
  function enc(o) { return packCode('TIR1.', o); }
  var p = ST.plan, auto = !p.manual && !hasDone();
  // Elle düzeltilmiş ya da yüklemesi başlamış plan olduğu gibi gider (b). Otomatik planın yerleşimi kısa biçimde eklenir (c).
  var o = { v: 1, m: ST.model, b: (p.stale || auto) ? null : planSnap() };
  if (auto && p.blocks.length) {
    o.c = packBlocks();
    var full = enc(o);
    if (full.length <= 60000) return full;
    delete o.c;   // kod tek mesaja sığmayacak kadar uzadıysa yerleşim çıkarılır; alıcıda yeniden hesaplanır
  }
  return enc(o);
}
// Kodu mesajın içinden ayıklar: önündeki ve arkasındaki yazı, araya giren satır sonları ve boşluklar okumayı bozmaz.
function readCode(text) {
  var s = String(text || '').replace(/\s+/g, ''), i = s.indexOf('TIR1.');
  if (i < 0) return null;
  try {
    var A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/', bytes = [], buf = 0, bits = 0, k;
    for (k = i + 5; k < s.length; k++) {
      var ch = s.charAt(k);
      if (ch === '=') break;                 // dolgu işareti: kod burada biter
      var val = A.indexOf(ch);
      if (val < 0) continue;                 // koda ait olmayan işaret (nokta, tırnak…) atlanır
      buf = (buf << 6) | val; bits += 6;
      if (bits >= 8) { bits -= 8; bytes.push((buf >> bits) & 255); buf &= (1 << bits) - 1; }
    }
    // Kodun ardından yazı geldiyse fazladan bayt çözülmüş olur: ilk { … } nesnesinin bittiği yerde kesilir.
    var depth = 0, str = false, escp = false, end = -1;
    for (k = 0; k < bytes.length && end < 0; k++) {
      var c = bytes[k];
      if (str) { if (escp) escp = false; else if (c === 92) escp = true; else if (c === 34) str = false; }
      else if (c === 34) str = true;
      else if (c === 123) depth++;
      else if (c === 125 && --depth === 0) end = k + 1;
    }
    if (end < 0) return null;
    var o = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes.slice(0, end))));
    return o && o.m ? o : null;
  } catch (e) { return null; }
}
// Yalnız kutuları yazılmış yerleşime rolikleri baştan yığar (bas: yığının başladığı yer). Aynı kutular için sonuç her cihazda aynıdır.
function rolikYig(kutu, bas) { return E.yigin(engineInput(ST.model), kutu, {}, kutu.length, bas).blocks.filter(function (b) { return b.rl; }); }
// ek: bağlantıyla gelen planda { man: elle düzeltilmiş mi, done: yüklenmiş blokların sıraları, rol: rolikler yazılmadı, baştan yığılacak [yığının başladığı yer] }
function loadModel(m, snap, packed, ek) {
  ST.model = fixModel(clone(m)); ST.rev = 0;
  ST.ui.hidden = {}; ST.ui.upTo = 0; ST.ui.sel = null; ST.ui.move = false; ST.ui.focus = null; ST.ui.fresh = null; ST.ui.cut = null;
  // Koddaki kısa yerleşim (otomatik plan) tam kayda çevrilir; listeyle tutmuyorsa planRestore reddeder ve plan yeniden hesaplanır.
  if (!snap && packed) {
    var bl = ek && ek.rol && !packed.length ? [] : unpackBlocks(packed, ST.model);
    if (bl && ek && ek.rol) { try { bl = bl.concat(rolikYig(bl, num(ek.rol[0]))); } catch (e) { bl = null; } }
    if (bl) snap = autoSnap(bl);
    if (bl && ek) { snap.man = !!ek.man; snap.idMax = bl.length; ek.done.forEach(function (i) { if (bl[i]) snap.done[bl[i].id] = 1; }); }
  }
  if (snap && Array.isArray(snap.blocks) && snap.blocks.length && planRestore(snap)) saveDraft();
  else recalc();
  renderAll();
}
function truckName(base, k) { var t = ' (' + k + '. tır)'; return base.slice(0, 80 - t.length) + t; }
// Sığmayanlar için ikinci tır: bu plan yalnızca sığanlarla "1. tır" olarak kaydedilir, kalanlar için yeni plan açılır.
function secondTruck() {
  var m = ST.model, un = {}, total = 0;
  ST.plan.unplaced.forEach(function (u) { un[u.item] = u.qty; total += u.qty; });
  if (!total) return;
  var RE = /\s*(?:·|,|\()\s*(\d+)\.\s*tır\)?$/i, mt2 = RE.exec(m.name || ''), k = mt2 ? parseInt(mt2[1], 10) : 1, base = (m.name || 'Plan').replace(RE, '');
  if (base === 'Yeni plan' || !base) base = planName();
  var m2 = clone(m);
  m2.id = uid('p'); m2.name = truckName(base, k + 1); m2.sample = false; m2.updated = Date.now();
  // ikinci tır başka araçtır: plaka ve sürücü boş gelir; sefer no ve tarih kalır
  m2.trip = fixTrip({ sefer: tripOf().sefer, tarih: tripOf().tarih });
  m2.items = m.items.filter(function (it) { return un[it.id]; }).map(function (it, i) { var c = clone(it); c.id = uid('i') + i; c.qty = un[it.id]; return c; });
  var used = {};
  m2.items.forEach(function (it) { used[it.stop] = 1; });
  m2.stops = m2.stops.filter(function (s) { return used[s.id]; });
  // birinci tır: adetleri sığan kadar yap
  var oldPlan = ST.plan;
  m.items.forEach(function (it) { if (un[it.id]) it.qty = Math.floor(num(it.qty)) - un[it.id]; });
  m.items = m.items.filter(function (it) { return num(it.qty) >= 1 || !(num(it.l) > 0 && num(it.w) > 0 && num(it.h) > 0); });
  m.name = truckName(base, k); m.sample = false;
  if (oldPlan.manual || hasDone()) {
    var ok = {};
    m.items.forEach(function (it) { ok[it.id] = 1; });
    oldPlan.blocks = oldPlan.blocks.filter(function (b) { return ok[b.item]; });
    oldPlan.unplaced = []; analyze();
  } else {
    recalc();
    if (ST.plan.unplaced.length) { ST.plan = oldPlan; ST.plan.unplaced = []; ST.plan.manual = true; analyze(); }
  }
  doSave(true);
  var first = m.name;
  loadModel(m2, null);
  ST.dirty = true; goTab('mallar');
  toast('"' + first + '" kaydedildi. Şimdi ' + n0(total) + ' parçalık ' + (k + 1) + '. tır açık.', 5000);
}

