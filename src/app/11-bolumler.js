/* ---------- Mallar ---------- */
// Malın dizilme kuralları, düz yazı olarak
function itemNotes(it) {
  var t = [];
  if (E.dokme(it)) {   // dökme rolikte kurallar azdır: hep boyuna yatar, birbirinin arasına oturur
    if (it.ustYok) t.push('üstüne konmaz');
    if (it.zemin) t.push('paletin üstüne atılmaz');
    if (num(it.kat) > 0) t.push('en çok ' + Math.floor(num(it.kat)) + ' kat');
    if (num(it.pay) > 0) t.push('+' + cm(it.pay) + ' cm pay');
    if (it.adrCls || it.adrUn) t.push('ADR' + (it.adrCls ? ' ' + it.adrCls : '') + (it.adrUn ? ' UN ' + it.adrUn : ''));
    return t;
  }
  if (it.kind === 'koli') { if (!it.yan) t.push('yan yatmaz'); if (!it.ters) t.push('ters dönmez'); }
  else if (it.yan) t.push('yan yatabilir');
  if (it.yon === 'dik') t.push('dik atış'); else if (it.yon === 'yan') t.push('yan atış');
  if (it.kind === 'ozel') t.push('üstüne ve altına mal konmaz');
  else {
    if (it.ustYok) t.push('üstüne konmaz');
    if (it.zemin && it.kind !== 'diger' && it.kind !== 'demir') t.push('başka malın üstüne konmaz');
    if (num(it.cik) > 0) t.push('ucunda ' + cm(it.cik) + ' cm çıkıntı');
  }
  if (num(it.yanMax) > 0) t.push(num(it.yanMax) === 1 ? 'uç uca dizilir' : 'en çok ' + Math.floor(num(it.yanMax)) + ' yan yana');
  if (num(it.kat) > 0) t.push('en çok ' + Math.floor(num(it.kat)) + ' kat');
  if (num(it.ustKg) > 0) t.push('üstüne en çok ' + n0(num(it.ustKg)) + ' kg');
  if (num(it.pay) > 0) t.push('+' + cm(it.pay) + ' cm pay');
  if (it.adrCls || it.adrUn) t.push('ADR' + (it.adrCls ? ' ' + it.adrCls : '') + (it.adrUn ? ' UN ' + it.adrUn : ''));
  return t;
}
function sizeOk(it) { return num(it.l) > 0 && num(it.w) > 0 && num(it.h) > 0; }
// Kutuda yazan adım numaraları: 4 · 4–6 (arka arkaya) · 4…9 (aralıklı)
function stepSpan(a) {
  if (!a || !a.length) return '';
  var lo = a[0], hi = a[a.length - 1];
  return lo === hi ? String(lo) : lo + (hi - lo + 1 === a.length ? '–' : '…') + hi;
}
function goodRow(it, un, steps, map) {
  var ok = sizeOk(it) && num(it.qty) >= 1, out = un[it.id] || 0, q = Math.max(0, Math.floor(num(it.qty))), foc = ST.ui.focus === it.id, nm = esc(itemName(it)), ids = [], notes = itemNotes(it);
  if (it.code && it.code !== itemName(it)) ids.push('<b>' + esc(it.code) + '</b>');
  if (it.firm && it.firm !== itemName(it)) ids.push(esc(it.firm));
  return '<li class="good">' + (ok
    ? '<button class="sw" data-act="focus" data-id="' + it.id + '" style="--c:' + hexOf(itemCol(it.id, map)) + '" aria-pressed="' + foc + '" title="3B\'de göster" aria-label="' + nm + ', 3B\'de göster">' + (steps ? '<span class="no">' + steps + '</span>' : '') + '</button>'
    : '<button class="sw none" data-act="editItem" data-id="' + it.id + '" aria-label="' + nm + ', eksik bilgiyi tamamla">?</button>') +
    '<button class="g-main" data-act="editItem" data-id="' + it.id + '"><span class="g-n">' + nm + '</span><span class="g-q"><b>' + n0(q) + '</b>' + unitOf(it) + '</span>' +
    '<span>' + (ids.length ? '<span class="g-m">' + ids.join(', ') + '</span>' : '') +
    '<span class="g-m">' + (sizeOk(it) ? sizeText(it) : 'ölçü girilmedi') + (num(it.kg) > 0 ? ', ' + n1(num(it.kg)) + ' kg' : '') + (notes.length ? ', ' + esc(notes.join(', ')) : '') + '</span></span>' +
    (out ? '<span class="g-out">' + (out < q ? n0(q - out) + ' tırda, ' : '') + n0(out) + ' sığmadı</span>' : ok ? '' : '<span class="g-out w">' + (sizeOk(it) ? 'Adet girilmedi' : 'Ölçü eksik') + ', 3B\'de görünmüyor</span>') + '</button></li>';
}
function renderYuk() {
  var m = ST.model, un = {}, sp = {}, map = shadeMap(), tv = 0, tq = 0, tk = 0, ns = m.stops.length, busy = ST.plan.busy;
  if (!busy) ST.plan.unplaced.forEach(function (u) { un[u.item] = (un[u.item] || 0) + u.qty; });
  if (!busy) ST.plan.blocks.forEach(function (b) { (sp[b.item] = sp[b.item] || []).push(b.step); });
  function sorted(a) { return a && a.sort(function (x, y) { return x - y; }); }
  var h = '<div class="addrow"><button class="btn primary" data-act="addItemNew">' + ic('plus') + 'Mal ekle</button>' +
    '<button class="btn up" data-act="scan">' + ic('barcode') + 'Barkod</button><button class="btn up" data-act="import">' + ic('table') + 'Excel</button><button class="btn up" data-act="goodsBook">' + ic('star') + 'Kayıtlı</button></div>';
  if (!ns) {
    $('sheet-mallar').innerHTML = h + '<div class="empty-st"><b>Henüz mal yok</b><p>Malın adını, ölçüsünü ve adedini girin. Program malları indirme sırasına göre dizer, yukarıda 3 boyutlu görürsünüz.</p></div>';
    return;
  }
  h += m.stops.map(function (s, i) {
    var items = m.items.filter(function (it) { return it.stop === s.id; }), sv = 0, sq = 0, sk = 0, off = !!ST.ui.hidden[s.id];
    items.forEach(function (it) { var q = Math.max(0, Math.floor(num(it.qty))); sv += itemVol(it); sq += q; sk += q * Math.max(0, num(it.kg)); });
    tv += sv; tq += sq; tk += sk;
    var sum = (ns > 1 && i === 0 ? ['ilk iner'] : ns > 1 && i === ns - 1 ? ['son iner'] : []).concat(items.length ? [n0(sq) + ' parça', m3(sv) + ' m³'] : ['mal yok']).concat(sk > 0 ? [n0(sk) + ' kg'] : []);
    return '<section class="stop' + (off ? ' off' : '') + '"><div class="stop-h">' + sbadge(s, i + 1) +
      '<button class="stop-n" data-act="stopEdit" data-id="' + s.id + '"><b>' + esc(stopLabel(s)) + (s.code && s.name ? ' ' + esc(s.code) : '') + '</b><small>' + sum.join(', ') + '</small></button>' +
      '<button class="ib" data-act="toggleStop" data-id="' + s.id + '" aria-pressed="' + !off + '" title="' + (off ? '3B\'de göster' : '3B\'de gizle') + '" aria-label="' + (off ? '3B\'de göster' : '3B\'de gizle') + '">' + ic(off ? 'eyeoff' : 'eye') + '</button>' +
      '<button class="ib" data-act="stopEdit" data-id="' + s.id + '" title="Durağı düzenle" aria-label="Durağı düzenle">' + ic('more') + '</button></div>' +
      (items.length ? '<ul class="goods">' + items.map(function (it) { return goodRow(it, un, stepSpan(sorted(sp[it.id])), map); }).join('') + '</ul>' : '') +
      '<div class="stop-foot"><button class="btn sm ghost" data-act="addItem" data-stop="' + s.id + '">' + ic('plus') + 'Bu durağa mal ekle</button></div></section>';
  }).join('');
  h += '<div class="totals"><span>Toplam <b>' + n0(tq) + '</b> parça</span><span><b>' + m3(tv) + '</b> m³</span>' + (tk > 0 ? '<span><b>' + n0(tk) + '</b> kg</span>' : '') + '</div>' +
    '<div class="row"><button class="btn sm" data-act="addStop">' + ic('plus') + 'Durak ekle</button><button class="btn sm" data-act="clearAll">' + ic('trash') + 'Listeyi boşalt</button></div>';
  $('sheet-mallar').innerHTML = h;
}
// Durak penceresi: ad, kod, indirme sırası, silme
function stopHtml(s) {
  var a = ST.model.stops, i = a.indexOf(s);
  return '<div class="g2"><div class="fld"><label for="sn-' + s.id + '">Durağın adı</label><input class="in" id="sn-' + s.id + '" data-f="stopName" data-id="' + s.id + '" value="' + esc(s.name) + '" placeholder="Örn. Almanya" autocomplete="off" maxlength="40"></div>' +
    '<div class="fld"><label for="sc-' + s.id + '">Durak kodu</label><input class="in" id="sc-' + s.id + '" data-f="stopCode" data-id="' + s.id + '" value="' + esc(s.code) + '" placeholder="Örn. ASD20" autocomplete="off" maxlength="20"></div></div>' +
    (a.length > 1 ? '<div class="fld"><span class="lb">İndirme sırası: ' + (i + 1) + ' / ' + a.length + '</span><div class="tools"><button class="btn" data-act="stopUp" data-id="' + s.id + '"' + (i === 0 ? ' disabled' : '') + '>' + ic('up') + 'Daha önce insin</button>' +
      '<button class="btn" data-act="stopDown" data-id="' + s.id + '"' + (i === a.length - 1 ? ' disabled' : '') + '>' + ic('down') + 'Daha sonra insin</button></div><div class="hint">Önce inecek mal kapıya yakın yüklenir. Sırayı değiştirince plan yeniden dizilir.</div></div>' : '') +
    '<div class="row"><button class="btn sm danger" data-act="stopDel" data-id="' + s.id + '">' + ic('trash') + 'Durağı sil</button></div>';
}
function openStop(s) { openModal(dlg('Durak ' + (ST.model.stops.indexOf(s) + 1), stopHtml(s), '<button class="btn primary" data-act="closeModal">Tamam</button>'), { light: true, kind: 'stop' }); }

/* ---------- Yükleme ---------- */
function renderAdimlar() {
  var N = ST.plan.blocks.length, cur = ST.ui.sel, dc = doneCount();
  if (!N) { $('stepList').innerHTML = ''; return; }
  $('stepList').innerHTML = '<div class="spread" style="margin-bottom:8px"><h3 class="h-sub">' + (dc ? dc + ' / ' + N + ' adım yüklendi' : N + ' adım') + '</h3>' + (dc ? '<button class="btn sm ghost" data-act="clearDone">İşaretleri temizle</button>' : '') + '</div><div class="steps">' +
    ST.plan.blocks.map(function (b) {
      var it = itemOf(b.item), st = it && stopOf(it.stop), k = konum(b), dn = !!ST.plan.done[b.id];
      return '<button class="stp' + (dn ? ' done' : '') + '" data-act="gotoStep" data-step="' + b.step + '"' + (b.id === cur ? ' aria-current="true"' : '') + '><span class="no">' + b.step + '</span>' +
        '<span><span class="t1">' + esc(itemName(it)) + ', ' + n0(b.n) + ' ' + unitOf(it) + '</span><br><span class="t2">' + (it && it.code && it.code !== itemName(it) ? esc(it.code) + ', ' : '') + dizilis(b) + '<br>' + k.x + (b.z > 0.5 ? ', ' + k.z : '') + '</span></span>' +
        '<span class="r">' + (dn ? ic('ok') : '') + sbadge(st, stopOrder(it && it.stop)) + '</span></button>';
    }).join('') + '</div>';
}

/* ---------- Dorse ---------- */
function numIn(id, attrs, val, unit, ph) {
  // type=number yerine metin alanı: virgül de nokta da yazılabilsin, telefonun ya da tarayıcının diline bakılmasın. Telefonda yine sayı klavyesi açılır.
  var v = (val === 0 || val === '' || val == null) ? (val === 0 && !ph ? '0' : '') : esc(typeof val === 'number' ? inFmt(val) : val);
  return '<div class="inu"><input class="in" type="text" inputmode="decimal" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="24" data-num="1" id="' + id + '" ' + attrs + ' value="' + v + '"' + (ph ? ' placeholder="' + esc(ph) + '"' : '') + '>' + (unit ? '<i>' + unit + '</i>' : '') + '</div>';
}
function chipBtn(act, extra, on, label, small) {
  return '<button class="chip" type="button" data-act="' + act + '" ' + extra + ' aria-pressed="' + !!on + '"><span class="bx">' + ic('check') + '</span><span>' + label + (small ? ' <small>' + small + '</small>' : '') + '</span></button>';
}
// Açılır bölüm; açık olup olmadığı ekran yeniden çizilince de hatırlanır (ST.ui.open)
function foldBox(id, title, small, body, open) {
  var o = ST.ui.open && ST.ui.open[id] !== undefined ? ST.ui.open[id] : !!open;
  return '<details class="fold" id="' + id + '" data-keep="1"' + (o ? ' open' : '') + '><summary>' + ic('right') + '<span>' + title + (small ? ' <small>' + small + '</small>' : '') + '</span></summary><div class="fold-b">' + body + '</div></details>';
}
function truckHints() {
  var t = ST.model.truck, k = Math.max(0, Math.round(num(t.kademe))), a = $('trHint'), b = $('payHint'), c = $('kadV'), T = truckIn(ST.model);
  if (c) c.textContent = k;
  if (a) a.innerHTML = 'İç yükseklik <b>' + cm(effH(t)) + ' cm</b>' + (k ? ' (' + cm(num(t.H)) + ' + ' + k + ' × ' + cm(num(t.kademeCm)) + ')' : '') + ', hacim <b>' + m3(num(t.L) * num(t.W) * effH(t)) + ' m³</b>.' +
    (T.gaps ? ' Paylar düşülünce kullanılabilir alan <b>' + mt(T.L) + ' × ' + mt(T.W) + ' × ' + mt(T.H) + ' m, ' + m3(T.L * T.W * T.H) + ' m³</b>.' : '');
  if (b) b.innerHTML = num(t.gross) > 0 ? 'Yükleyebileceğiniz en çok ağırlık <b>' + n0(Math.max(0, num(t.gross) - num(t.tare))) + ' kg</b>.' : 'Toplam ağırlık limiti girilmedi, ağırlık denetlenmiyor.';
}
function renderDorse() {
  var t = ST.model.truck, r = ST.model.rules, trucks = Store.list('trucks'), T = truckIn(ST.model);
  function f(k, label, unit, hint) {
    return '<div class="fld"><label for="tr-' + k + '">' + label + '</label>' + numIn('tr-' + k, 'data-f="truck" data-k="' + k + '"', num(t[k]), unit) + (hint ? '<div class="hint">' + hint + '</div>' : '') + '</div>';
  }
  // ölçü 0 ise boş görünen alan (kapı açıklığı, paylar)
  function f0(k, label, unit, ph) { return '<div class="fld"><label for="tr-' + k + '">' + label + '</label>' + numIn('tr-' + k, 'data-f="truck" data-k="' + k + '"', num(t[k]) > 0 ? num(t[k]) : '', unit, ph) + '</div>'; }
  var door = num(t.doorW) > 0 || num(t.doorH) > 0, mu = num(t.mu) || 0.3;
  var MUS = [[0.6, 'Kaydırmaz paspas'], [0.5, 'Ahşap palet ya da karton, ahşap zemin'], [0.4, 'Ahşap palet, alüminyum zemin'], [0.3, 'Bilmiyorum (temkinli)'], [0.2, 'Plastik palet ya da streç filmli yük']];
  var h = '<div class="fld"><label for="trSel">Dorse tipi</label><select class="in" id="trSel" data-f="truckPreset"><option value="">' + esc(t.name || 'Özel ölçü') + '</option>' +
    (trucks.length ? '<optgroup label="Kaydettiğiniz tipler">' + trucks.map(function (x) { return '<option value="' + esc(x.id) + '">' + esc(x.name) + ', ' + mt(x.L) + ' × ' + mt(x.W) + ' × ' + mt(x.H) + ' m</option>'; }).join('') + '</optgroup>' : '') +
    '<optgroup label="Hazır tipler">' + PRESETS.map(function (p) { var q = presetTruck(p[0]); return '<option value="' + p[0] + '">' + esc(p[1]) + ', ' + mt(q.L) + ' × ' + mt(q.W) + ' × ' + mt(q.H) + ' m</option>'; }).join('') + '</optgroup>' +
    '</select><div class="hint">Hazır tipler tipik ölçülerdir. Kendi aracınızla karşılaştırıp düzeltin, sonra kaydedin.</div></div>';
  h += '<div class="box"><h3 class="h-sub sec-h">İç ölçüler</h3><div class="g3">' + f('L', 'Boy', 'cm') + f('W', 'En', 'cm') + f('H', 'Yükseklik', 'cm') + '</div>' +
    '<div class="fld"><span class="lb">Çatı yükseltme</span><div class="kad"><div class="cnt"><button type="button" data-act="kademe" data-d="-1" aria-label="Kademe azalt">−</button><b id="kadV">0</b><button type="button" data-act="kademe" data-d="1" aria-label="Kademe artır">+</button></div>' +
    '<span>kademe ×</span>' + numIn('tr-kademeCm', 'data-f="truck" data-k="kademeCm" aria-label="Bir kademenin yüksekliği"', num(t.kademeCm), 'cm') + '</div></div><p class="calc" id="trHint"></p>' +
    '<div class="row"><button class="btn sm" data-act="saveTruck">' + ic('save') + 'Bu dorseyi kaydet</button></div></div>';
  h += '<div class="box"><h3 class="h-sub sec-h">Ağırlık limiti</h3><div class="g2">' + f('gross', 'Araç + yük, en çok', 'kg') + f('tare', 'Boş araç', 'kg') + '</div><p class="calc" id="payHint"></p></div>';
  h += '<div><h3 class="h-sub sec-h">Dizme</h3><div class="stack" style="margin:12px 0 14px">' +
    chipBtn('rule', 'data-k="mix"', r.mix, 'Boş kalan yere erken inecek mal da konsun') + chipBtn('rule', 'data-k="heavy"', r.heavy, 'Ağır koli hafif kolinin üstüne konmasın') +
    chipBtn('truckToggle', 'data-k="side"', !!t.side, 'Araç yandan da yüklenip indirilebiliyor') + '</div>' +
    foldBox('fRule', 'Bu seçenekler ne yapar?', '', '<p class="help"><b>Boş kalan yer:</b> sonraki durağın malının üstünde ya da yanında yer kalırsa, önü açık olmak şartıyla erken inecek mal oraya dizilir. Kapalıyken her durağın malı kendi bölgesinde kalır, doluluk düşebilir.</p>' +
      '<p class="help"><b>Ağır koli:</b> bir koli, altındakinin iki katından ağırsa üstüne dizilmez.</p><p class="help"><b>Yandan yükleme:</b> tenteli dorse gibi yanları açılan araçlar için. Arkası kapalı olsa da yanı açık mal ulaşılır sayılır, kapı ölçüsüne bakılmaz. Alıcı yalnızca arkadan indiriyorsa kapalı bırakın.</p>') +
    foldBox('fTol', 'Sıkıştırma payı', num(t.tol) > 0 ? cm(num(t.tol)) + ' cm' : 'yok', f('tol', 'Bir sırada en çok taşma', 'cm') + '<p class="help">Koliler iterek sığıyorsa: duvardan duvara bir sırada bu kadar santim taşmayı program sığar sayar. Palete ve demire uygulanmaz. 0 yazarsanız ölçüler tam alınır.</p>') +
    foldBox('fDoor', 'Arka kapı açıklığı', door ? (num(t.doorW) > 0 ? cm(num(t.doorW)) : 'iç en') + ' × ' + (num(t.doorH) > 0 ? cm(num(t.doorH)) : 'iç yükseklik') + ' cm' : 'iç ölçüyle aynı', '<div class="g2">' + f0('doorW', 'En', 'cm', 'iç ölçü') + f0('doorH', 'Yükseklik', 'cm', 'iç ölçü') + '</div>' +
      '<p class="help">Kapı içeriden alçaksa yazın (40\' HC konteynerde kapı 2,58 m, içi 2,69 m). Kapıdan girmeyen palet dizilmez ve uyarı çıkar. Koli elde çevrilerek sokulduğu için en küçük iki ölçüsüne bakılır.</p>') +
    foldBox('gapFold', 'Boş bırakılacak pay', T.gaps ? 'kullanılabilir ' + mt(T.L) + ' × ' + mt(T.W) + ' × ' + mt(T.H) + ' m' : 'yok', '<div class="g2">' + f0('gapF', 'Ön duvardan', 'cm', '0') + f0('gapR', 'Arka kapıdan', 'cm', '0') + f0('gapS', 'Her iki yandan', 'cm', '0') + f0('gapT', 'Tavandan', 'cm', '0') + '</div>' +
      '<p class="help">Frigoda soğuk hava dolaşsın diye yük ön duvara ve tavana dayanmaz. Yazdığınız paylar iç ölçüden düşülür, program kalan alana dizer.</p>') +
    foldBox('fCadir', 'Çadır, baba ve direk', t.tente ? 'kapak ' + cm(num(t.kapak)) + ', baba arası ' + cm(num(t.baba)) + ' cm' : 'kapalı kasa', chipBtn('truckToggle', 'data-k="tente"', !!t.tente, 'Yanları çadır') +
      (t.tente ? '<div class="g2">' + f('kapak', 'Yan kapağın yüksekliği', 'cm') + f('baba', 'İki baba arası', 'cm') + f('cadir', 'Kapağın üstündeki çadır demiri', 'sıra') + f('direk', 'Direğin kalınlığı', 'cm', 'Tahta ya da demir') + '</div>' +
        '<div class="fld"><span class="lb">Yana gelen roliğin arkasına</span><div class="seg full" role="group" aria-label="Yana gelen roliğin arkasına kaç direk">' + [[1, 'En az 1 direk'], [2, 'En az 2 direk']].map(function (o) { return '<button type="button" data-act="destek" data-k="' + o[0] + '" aria-pressed="' + ((num(t.destek) === 1 ? 1 : 2) === o[0]) + '">' + o[1] + '</button>'; }).join('') + '</div><div class="hint">Roliğin arkasına denk gelen baba da direk sayılır.</div></div>' : '') +
      '<div class="g2">' + f0('rolH', 'Rolik en çok nereye kadar', 'cm', cm(Math.max(0, T.H0 - 8))) + '</div>' +
      '<p class="help">Rolikler direk kalınlığı kadar içeride durur, direkler roliğin boyuna göre dik konur. Son kutuyu boş bırakırsanız rolik tavana 8 cm kalana kadar atılır; daha alçakta bırakıyorsanız yerden yüksekliğini yazın. Direk, gırgır, ştanga ve takozun yerleri <b>Sabitleme</b> bölümündedir.</p>') +
    foldBox('fLash', 'Kayış hesabı', t.lashOn !== false ? 'açık' : 'kapalı', chipBtn('truckFlag', 'data-k="lashOn"', t.lashOn !== false, 'Kaç kayış gerektiğini tahmin et') + '<div class="g2">' + f('stf', 'Kayışın STF değeri', 'daN', 'Kayış etiketinde yazar') +
      '<div class="fld"><label for="tr-mu">Yük ile zemin arası</label><select class="in" id="tr-mu" data-f="truckMu">' + MUS.map(function (o) { return '<option value="' + o[0] + '"' + (Math.abs(o[0] - mu) < 0.001 ? ' selected' : '') + '>' + o[1] + ' (' + String(o[0]).replace('.', ',') + ')</option>'; }).join('') + '</select></div></div>' +
      '<p class="help">EN 12195-1\'in üstten bastırma yöntemiyle, basitleştirilmiş tahmin: ileriye 0,8 g, geriye ve yanlara 0,5 g; kayış açısı 75°, güvenlik payı 1,1. Ön duvara ya da başka yüke dayalı yönde kayış sayılmaz. Bağlamanın yeterli olmasından yükü bağlayan sorumludur.</p>') +
    foldBox('fAx', 'Aks hesabı', t.axOn !== false ? 'açık' : 'kapalı', chipBtn('truckFlag', 'data-k="axOn"', t.axOn !== false, 'Aks yükünü tahmin et') + '<div class="g2">' + f('trTare', 'Boş dorse', 'kg') + f('kp', 'Çeki pimi, ön duvardan', 'cm') + f('ax', 'Aks ortası, ön duvardan', 'cm') + f('kpMax', 'Çeki pimi limiti', 'kg') + f('axMax', 'Aks grubu limiti', 'kg') + '</div>' +
      '<p class="help">Başlangıç değerleri 3 akslı standart dorse içindir. Limiti bilmiyorsanız 0 yazın, o sınır denetlenmez.</p>') + '</div>';
  $('sheet-dorse').innerHTML = h;
  truckHints();
}
