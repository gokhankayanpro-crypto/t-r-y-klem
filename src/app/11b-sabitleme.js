/* ---------- Sabitleme: direk, gırgır, ştanga, takoz ---------- */
// Yerleri motor hesaplar (E.sabitle, 05'teki sabitleme()). Burada iş sırasına göre satırlara ayrılır: ekran, adım kartı, rapor ve Excel aynı satırları kullanır.
var SAB_TUR = ['takoz', 'altlik', 'direk', 'girgir', 'stanga'];
// Satır: { k (anahtar), step, once (true: o adım yüklenmeden önce, false: yüklenince yapılır), tur, n (kaç tane), x (kabinden uzaklıklar, cm), o (yazıda geçen ölçüler), p (parçalar) }
function sabitIs() {
  var s = sabitleme(), ox = truckIn(ST.model).offX, m = {}, out = [], cift = {};
  if (!s) return out;
  function ekle(step, once, tur, k, x, o, p) {
    var id = step + (once ? 'o-' : 's-') + tur + '-' + k, r = m[id];
    if (!r) out.push(r = m[id] = { k: id, step: step, once: once, tur: tur, n: 0, x: [], o: o, p: [] });
    x = x === null ? null : Math.round(x + ox);
    if (x !== null && r.x.indexOf(x) < 0) r.x.push(x);
    r.n++; r.p.push(p);
  }
  s.takoz.forEach(function (t) { ekle(t.once, true, t.tur, t.dz, null, { boy: t.dz }, t); });
  // karşılıklı duran iki direk birlikte konur: hangisi önce gerekiyorsa o adımdan önce
  s.direk.forEach(function (d) { var k = [d.x, d.z0, d.z1].join('|'); (cift[k] = cift[k] || []).push(d); });
  s.direk.forEach(function (d) {
    var c = cift[[d.x, d.z0, d.z1].join('|')], yan = c.length > 1 ? 2 : d.yan;
    ekle(Math.min.apply(null, c.map(function (q) { return q.once; })), true, 'direk', [yan, d.z0, d.z1].join('|'), d.x, { yan: yan, boy: d.z1 - d.z0, z: d.z0 }, d);
  });
  s.girgir.forEach(function (g) { ekle(g.sonra, false, 'girgir', g.yer, g.x, { yer: g.yer, once: !!g.once }, g); });
  s.stanga.forEach(function (q) { ekle(q.once || q.sonra, !!q.once, 'stanga', [q.kim, q.yon, q.z].join('|'), q.x, { mal: q.kim, yon: q.yon, z: q.z }, q); });
  out.forEach(function (r) { r.x.sort(function (a, b) { return a - b; }); });
  return out.sort(function (a, b) {
    return a.step - b.step || (a.once ? 0 : 1) - (b.once ? 0 : 1) || SAB_TUR.indexOf(a.tur) - SAB_TUR.indexOf(b.tur) || (a.x[0] || 0) - (b.x[0] || 0);
  });
}
// Satırın yazısı: { t: ne, d: nerede }
function sabitYaz(r, L) {
  L = L || LANG.tr;
  var x = r.x.map(L.f.cm), it = r.o.mal && itemOf(r.o.mal);
  r.o.n = r.n;
  if (r.tur === 'stanga') { r.o.kim = itemName(it, L); r.o.rolik = !!it && E.dokme(it); }
  return L.sab[r.tur](r.o, x.length > 1 ? x.slice(0, -1).join(', ') + L.sab.ve + x[x.length - 1] : x[0] || '');
}
// Kaç direk, gırgır, ştanga, takoz: [['direk', 16], …], olmayan tür yazılmaz
function sabitSay() {
  var s = sabitleme(), n = { direk: 0, girgir: 0, stanga: 0, takoz: 0, altlik: 0 };
  if (s) { n.direk = s.direk.length; n.girgir = s.girgir.length; n.stanga = s.stanga.length; s.takoz.forEach(function (t) { n[t.tur]++; }); }
  return Object.keys(n).filter(function (k) { return n[k]; }).map(function (k) { return [k, n[k]]; });
}
// Yükte dökme rolik ya da demir var mı: direk ve gırgır asıl bunlar için
function sabitliYuk() { return ST.plan.blocks.some(function (b) { var it = itemOf(b.item); return !!b.rl || (it && it.kind === 'demir'); }); }

/* ---------- 3B'ye giden parçalar ---------- */
// Öne çıkan satırı ve onun açtığı adım süzgecini bırakır (sabSil yalnızca durumu, sabBirak ekranı da tazeler)
function sabSil() { if (!ST.ui.sab) return false; ST.ui.sab = null; ST.ui.upTo = 0; return true; }
function sabBirak() { if (sabSil()) { renderSabit(); renderStepUI(); } }
function sabSec() {
  if (ST.ui.tab !== 'sabit' || !ST.ui.sab || ST.ui.sel || focusId()) return null;
  return sabitIs().filter(function (r) { return r.k === ST.ui.sab; })[0] || null;
}
// Dönen: { cati (kapak, baba, çadır demiri), parca: [...], etiket (öne çıkan parçaların kabinden uzaklığı) } ya da null. rapor: ekranda ne seçiliyse seçili olsun, bütün parçalar
function sabit3B(up, rapor) {
  var s = sabitleme(), sec = rapor ? null : sabSec(), T = truckIn(ST.model), L = LANG.tr, out;
  if (!s || !ST.plan.blocks.length) return null;
  if (!sec && (!gor().sab || !(ST.ui.tab === 'sabit' && !rapor || sabitliYuk()) || (!rapor && ST.model.stops.some(function (q) { return ST.ui.hidden[q.id]; })))) return null;
  out = { cati: s.tente ? { kapak: s.kapak, baba: s.baba, cadir: s.cadir, y: T.offY } : null, parca: [], etiket: [] };
  function var_mi(p, once) { return sec ? sec.p.indexOf(p) >= 0 : !up || once <= up; }
  function koy(o, x, y, z) { o.on = !!sec; out.parca.push(o); if (sec && x !== null) out.etiket.push({ p: [x, y, z], t: L.f.cm(Math.round(x + T.offX)) }); }
  s.takoz.forEach(function (t) { if (var_mi(t, t.once)) koy({ tur: t.tur, x: t.x, y: t.y, z: t.z, dx: t.dx, dy: t.dy, dz: t.dz }, null); });
  s.direk.forEach(function (d) {
    var k = Math.max(3, T.direk), y = d.yan ? T.W + T.offY - k : -T.offY;
    if (var_mi(d, d.once)) koy({ tur: 'direk', x: d.x - 5, y: y, z: d.z0, dx: 10, dy: k, dz: d.z1 - d.z0 }, d.x, y + k / 2, d.z1);
  });
  s.girgir.forEach(function (g) { if (var_mi(g, g.sonra)) koy({ tur: 'girgir', x: g.x, hat: g.hat }, g.x, T.W / 2, Math.max.apply(null, g.hat.map(function (q) { return q[1]; }))); });
  s.stanga.forEach(function (q) { if (var_mi(q, q.once || q.sonra)) koy({ tur: 'stanga', x: q.x, y: -T.offY, z: q.z, dy: T.W + 2 * T.offY }, q.x, T.W / 2, q.z); });
  return out;
}

/* ---------- bölüm ---------- */
function sabitGrup(rows) {   // aynı adımın öncesi ya da sonrası bir başlıkta toplanır
  var g = [];
  rows.forEach(function (r) { var l = g[g.length - 1]; if (!l || l.step !== r.step || l.once !== r.once) g.push(l = { step: r.step, once: r.once, rows: [] }); l.rows.push(r); });
  return g;
}
function renderSabit() {
  var el = $('sheet-sabit'), rows = sabitIs(), say = sabitSay(), s = sabitleme(), lp = lashPlan(), sec = sabSec(), AD = { direk: 'Direk', girgir: 'Gırgır', stanga: 'Ştanga', takoz: 'Takoz', altlik: 'Altlık' }, h;
  var ne = foldBox('sbNe', 'Hangisi ne için?', '', '<dl class="sc-facts sb-ne">' + [
    ['direk', 'Tahta ya da demir, yan kapağın iç yüzüne dik konur. Yeri roliğin boyuna göredir: rolik iki baba arasından çadıra çıkmaz.'],
    ['girgir', 'Rolik yığınının üstünden geçer, rolikler oynamaz. Üstüne mal konacak demir de önce gırgırla bağlanır.'],
    ['stanga', 'Önü ya da arkası boş kalan palet devrilmesin, yığının ucundaki rolik kaymasın diye konur.'],
    ['takoz', 'Demirden taşan paletin altındaki boşluğa konur.'],
    ['altlik', 'Demirin ucundaki çıkıntı palete değmesin diye demirle palet arasına konur.']].map(function (r) { return '<dt><i class="sbc ' + r[0] + '"></i>' + AD[r[0]] + '</dt><dd>' + r[1] + '</dd>'; }).join('') + '</dl>') +
    foldBox('sbOl', 'Çadır, baba ve direk ölçüleri', s && s.tente ? 'kapak ' + cm(s.kapak) + ' cm' : 'kapalı kasa', '<p class="help">Yerler dorsenin ölçülerine göre hesaplanır: kapak yüksekliği, iki baba arası, çadır demirleri, direk kalınlığı.</p><div class="row"><button class="btn sm" data-act="goCadir">Ölçüleri değiştir</button></div>');
  if (ST.plan.busy) { el.innerHTML = '<p class="help">Plan hesaplanıyor…</p>'; return; }
  if (!ST.plan.blocks.length) { el.innerHTML = '<div class="empty-st"><b>Yüklenecek mal yok</b><p>Malları ekleyince direk, gırgır, ştanga ve takozun nereye konacağı burada yazar.</p><button class="btn primary" data-act="addItemNew">' + ic('plus') + 'Mal ekle</button></div><div>' + ne + '</div>'; return; }
  var kayis = lp.on && lp.total ? '<p class="help">Palet, koli ve demir için ağırlığa göre ayrıca yaklaşık <b>' + n0(lp.total) + ' kayış</b> hesaplanıyor (tahmini). Hangi mala kaç tane, Yükleme bölümünde adımın "Bağlama" satırında yazar.</p>' : '';
  if (!rows.length) h = '<div class="empty-st"><b>Konacak bir şey çıkmadı</b><p>Bu yükte çadıra dayanan rolik, üstüne mal konan demir ya da önü boş kalıp devrilecek palet yok.</p></div>' + kayis;
  else {
    h = '<div class="sbt">' + say.map(function (q) { return '<div><i class="sbc ' + q[0] + '"></i><b>' + n0(q[1]) + '</b><span>' + AD[q[0]] + '</span></div>'; }).join('') + '</div>' +
      '<div class="spread"><p class="help sb-h">Yükleme sırasına göre yazılı. Satıra dokununca yeri 3B\'de görünür, üstünde kabinden kaç cm olduğu yazar.</p>' + chipBtn('sabGoster', '', gor().sab, '3B\'de göster') + '</div>' +
      (s.eksik ? '<p class="note w">' + esc(LANG.tr.al.direkAz().t) + '. ' + esc(LANG.tr.al.direkAz().d) + '</p>' : '') +
      sabitGrup(rows).map(function (g) {
        var b = blockByStep(g.step), it = b && itemOf(b.item);
        return '<section class="sbg"><div class="sbg-h"><span class="no">' + g.step + '</span><h3>Adım ' + g.step + (g.once ? ' yüklenmeden önce' : ' yüklenince') + '</h3><small>' + esc(itemName(it)) + '</small></div>' + g.rows.map(function (r) {
          var y = sabitYaz(r), on = !!sec && sec.k === r.k;
          return '<button class="sbr" data-act="sabSec" data-k="' + esc(r.k) + '" aria-pressed="' + on + '"><i class="sbc ' + r.tur + '"></i><b class="n">' + n0(r.n) + '</b><span><span class="t1">' + esc(y.t) + '</span><span class="t2">' + esc(y.d) + '</span></span></button>';
        }).join('') + '</section>';
      }).join('') + kayis;
  }
  el.innerHTML = h + '<div>' + ne + '</div><p class="help">' + esc(LANG.tr.sab.not) + '</p>';
}
// Adım kartındaki iki satır: bu adımdan önce ve sonra yapılacak sabitleme işi
function sabitAdim(step, once) {
  var A = LANG.tr.al.sabitAd;
  return sabitIs().filter(function (r) { return r.step === step && r.once === once; }).map(function (r) {
    var y = sabitYaz(r), i = y.t.indexOf(', ');
    return '<b>' + A(r.tur, r.n) + '</b>' + (i > 0 ? ' ' + esc(y.t.slice(i + 2)) : '') + ': ' + esc(y.d);
  }).join('<br>');
}
