/* ---------- mal ekleme / düzenleme ---------- */
// Varsayılandan farklı seçenek var mı? Varsa "Daha fazla seçenek" açık gelir.
function itemAdvanced(d) {
  var b = defItem(d.kind, d.stop), dz = dizilimli(d.kind) && dizilimOf(d) !== '';   // dizilim düğmeleriyle seçilen sınırlar zaten üstte görünür
  return d.dik !== b.dik || d.yan !== b.yan || d.ters !== b.ters || !!d.ustYok !== !!b.ustYok || !!d.zemin !== !!b.zemin || (!dz && (num(d.kat) > 0 || num(d.yanMax) > 0)) || num(d.ustKg) > 0 || !!d.note || !!d.adrCls || !!d.adrUn;
}
function dizilimli(k) { return k === 'diger' || k === 'demir'; }   // "Dizilim" düğmeleri olan türler
function openItem(item, isNew) {
  var d = clone(item), st = ST.model.stops;
  if (isNew) { if (!st.length) d.stop = '__new'; else if (d.stop === '__new' || !stopOf(d.stop)) d.stop = st[st.length - 1].id; }
  IT = { d: d, isNew: !!isNew, ns: { name: '', code: '' }, more: !isNew && itemAdvanced(d), sug: 'firm' };
  openModal(itemDlg()); itemCalc(); itemKeys();
}
// Mal penceresinde görünen yazı alanları, sırasıyla (kapalı "Daha fazla seçenek" içindekiler hariç)
function itemInputs() {
  var b = $('dlgB');
  // Kapalı <details> içi yeni tarayıcılarda display:none değil (content-visibility): ayrıca denetlenir
  return b ? Array.prototype.filter.call(b.querySelectorAll('input.in'), function (x) { return !x.disabled && !x.closest('details:not([open])') && x.getClientRects().length > 0; }) : [];
}
// Telefon klavyesindeki Enter tuşu: sonraki alana geç, son alanda "bitti" (kaydet)
function itemKeys() {
  var list = itemInputs();
  list.forEach(function (x, i) { x.setAttribute('enterkeyhint', i < list.length - 1 ? 'next' : 'done'); });
}
// Tek alana yazılan birden çok ölçü: "60x40x35", "60 40 35", "60-40-35". Tek sayıysa null.
function splitDims(v) {
  var a = String(v || '').replace(/cm/ig, ' ').split(/[x×*\/\-\s]+/i).filter(Boolean);
  return (a.length === 2 || a.length === 3) && a.every(function (x) { return /^\d+([.,]\d+)?$/.test(x); }) ? a.map(inNum) : null;
}
// "60x40x35" yazılan alandaki ölçüleri sıradaki alanlara dağıtır. Pencere yeniden çizilmez: o an dokunulan düğme boşa gitmesin. Dönen: dağıtıldı mı
function spreadDims(el) {
  var ord = ['l', 'w', 'h'], i0 = ord.indexOf(el.getAttribute('data-fk')), dm = i0 < 0 ? null : splitDims(el.value), d = IT.d;
  if (!dm) return false;
  dm.forEach(function (v, i) { var k = ord[i0 + i], x = k && $('f-' + k); if (!k) return; d[k] = v; if (x) x.value = inFmt(v); });
  if (yuvarlakMi(d)) d.h = d.w;
  IT.touched = true;
  var y = $('f-yon'); if (y) y.innerHTML = yonHtml(d);
  itemCalc();
  return true;
}
function acrossCount(d, mode) {
  var W = truckIn(ST.model).W, p = Math.max(0, num(d.pay)), a = num(d.l) + p, b = num(d.w) + p;
  if (!(a > 0 && b > 0)) return 0;
  return Math.floor((W + 0.001) / (mode === 'dik' ? Math.min(a, b) : Math.max(a, b)));
}
function segHtml(label, act, list, cur, hint) {
  return '<div class="fld"><span class="lb">' + label + '</span><div class="seg full two" role="group" aria-label="' + label + '">' + list.map(function (o) {
    return '<button type="button" data-act="' + act + '" data-k="' + o[0] + '" aria-pressed="' + (cur === o[0]) + '"><b>' + o[1] + '</b><small>' + o[2] + '</small></button>';
  }).join('') + '</div>' + (hint ? '<div class="hint">' + hint + '</div>' : '') + '</div>';
}
function yonHtml(d) {
  if (d.kind === 'koli' || d.kind === 'cuval' || E.dokme(d) || Math.abs(num(d.l) - num(d.w)) < 0.01) return '';
  return segHtml('Atış yönü', 'itYon', [['auto', 'Otomatik', 'program seçer'], ['dik', 'Dik', acrossCount(d, 'dik') + ' yan yana'], ['yan', 'Yan', acrossCount(d, 'yan') + ' yan yana']], d.yon, 'Dik: uzun kenar dorse boyunca. Yan: uzun kenar dorse enine.');
}
function dizilimOf(d) { var y = num(d.yanMax), k = num(d.kat); return y === 1 && k === 1 ? 'boyuna' : y === 0 && k === 1 ? 'yan' : y === 0 && k === 0 ? 'auto' : ''; }
// Yazarken çıkan öneriler: firma alanında bilinen firmalar, ad alanında adı benzeyen kayıtlı mallar
function knownFirms() {
  var seen = {}, out = [];
  ST.model.items.concat(Store.list('templates')).forEach(function (x) { var n = str(x.firm, 80).trim(), k = fold(n); if (k && !seen[k]) { seen[k] = 1; out.push(n); } });
  return out;
}
function sugHtml() {
  var d = IT.d, q, list;
  if (IT.sug === 'name') {
    q = fold(d.name);
    list = q.length < 2 || !IT.isNew || num(d.h) > 0 ? [] : Store.list('templates').filter(function (t) { return fold(t.name).indexOf(q) >= 0; }).slice(0, 6);
    return list.map(function (t) { return '<button type="button" data-act="itFill" data-id="' + esc(t.id) + '">' + esc(itemName(t)) + ', ' + sizeText(t) + '</button>'; }).join('');
  }
  q = fold(d.firm);
  list = knownFirms().filter(function (n) { var k = fold(n); return k !== q && (!q || k.indexOf(q) >= 0); }).slice(0, 8);
  return list.map(function (n) { return '<button type="button" data-act="itFirm" data-v="' + esc(n) + '">' + esc(n) + '</button>'; }).join('');
}
function renderSug() { var el = $('f-sug'); if (el && IT) { el.innerHTML = sugHtml(); el.hidden = !el.innerHTML; } }
function sizeText(it) { return yuvarlakMi(it) ? cm(num(it.l)) + ' cm, çap ' + cm(num(it.w)) + ' cm' : cm(num(it.l)) + ' × ' + cm(num(it.w)) + ' × ' + cm(num(it.h)) + ' cm'; }
// Türün altında yazan kısa bilgi
var KIND_NOT = {
  cuval: 'Dolu çuvalın, yere yatık hâldeki ölçülerini girin.',
  demir: 'Demir, profil, kiriş. En alta konur, üstüne palet dizilebilir. Gereken takoz ve altlık hesaplanır.',
  diger: 'Boru, varil gibi öteki mallar. En dış ölçülerini girin.',
  ozel: 'Araç, makine gibi tek parça büyük mallar. En dış ölçülerini girin. Üstüne ve altına mal konmaz.'
};
var ROLIK_NOT = {
  tek: 'Kumaş topu, rulo. Birbirinin arasına oturtularak dizilir. Direklerin ve gırgırların yeri Sabitleme bölümünde yazar.',
  paket: 'Birkaç rolik streçle sarılıp tek paket yapılmışsa. Paketin en dış çapını girin.',
  paletli: 'Rolikler paletin üstünde geliyorsa. Paletle birlikte en dış ölçülerini girin.'
};
function itemDlg() {
  var d = IT.d, ns = IT.ns, stops = ST.model.stops, sug = sugHtml(), yuv = yuvarlakMi(d), dok = E.dokme(d), bilgi = d.kind === 'rolik' ? ROLIK_NOT[d.shape] : KIND_NOT[d.kind];
  function nf(k, label, unit, ph) { return '<div class="fld"><label for="f-' + k + '">' + label + '</label>' + numIn('f-' + k, 'data-fk="' + k + '"', num(d[k]) > 0 ? num(d[k]) : '', unit, ph || ' ') + '</div>'; }
  function tx(k, label, max, ph, extra) { return '<div class="fld"><label for="f-' + k + '">' + label + '</label><input class="in" id="f-' + k + '" data-fk="' + k + '" value="' + esc(d[k]) + '" autocomplete="off" maxlength="' + max + '" placeholder="' + ph + '"' + (extra || '') + '></div>'; }
  var body = (IT.hint ? '<p class="note">' + esc(IT.hint) + '</p>' : '') + '<div class="fld"><div class="seg full kinds" role="group" aria-label="Malın türü">' + ['koli', 'palet', 'rolik', 'cuval', 'demir', 'diger', 'ozel'].map(function (k) {
    return '<button type="button" data-act="itKind" data-k="' + k + '" aria-pressed="' + (d.kind === k) + '">' + KINDS[k].t + '</button>';
  }).join('') + '</div>' + (d.kind === 'rolik' || !bilgi ? '' : '<div class="hint">' + bilgi + '</div>') + '</div>';
  if (d.kind === 'rolik') body += segHtml('Nasıl geliyor?', 'itShape', [['tek', 'Tek tek', 'dökme'], ['paket', 'Paket', 'streçli'], ['paletli', 'Paletli', 'palet üstünde']], d.shape, bilgi);
  body += '<div class="fld"><label for="f-code">Mal kodu</label><div class="inbtn"><input class="in" id="f-code" data-fk="code" value="' + esc(d.code) + '" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="60" placeholder="Örn. KZK-41">' +
    '<button type="button" class="btn" data-act="itScan" title="Barkodu fotoğraftan oku" aria-label="Barkodu fotoğraftan oku">' + ic('barcode') + '</button>' +
    (IT.isNew && !IT.scan && Store.list('templates').length ? '<button type="button" class="btn" data-act="itFromTpl" title="Kayıtlı mallardan seç" aria-label="Kayıtlı mallardan seç">' + ic('star') + '</button>' : '') + '</div>' +
    (IT.isNew && !d.code ? '<div class="hint">Kodu yazılan mal hatırlanır, bir dahaki sefere ölçüleri kendiliğinden gelir.</div>' : '') + '</div>';
  body += '<div class="fld"><div class="g2">' + tx('name', 'Mal adı', 60, 'Örn. Kazak') + tx('firm', 'Firma', 60, 'Örn. Numune Tekstil') + '</div><div class="sug" id="f-sug"' + (sug ? '' : ' hidden') + '>' + sug + '</div></div>';
  body += '<div class="fld"><label for="f-stop">İneceği durak</label><select class="in" id="f-stop" data-fk="stop">' + stops.map(function (s, i) {
    return '<option value="' + esc(s.id) + '"' + (s.id === d.stop ? ' selected' : '') + '>' + (i + 1) + '. ' + esc(stopLabel(s)) + (s.code ? ' ' + esc(s.code) : '') + '</option>';
  }).join('') + '<option value="__new"' + (d.stop === '__new' ? ' selected' : '') + '>Yeni durak ekle</option></select></div>';
  if (d.stop === '__new') body += '<div class="fld"><div class="g2"><div class="fld"><label for="f-nsn">Durağın adı</label><input class="in" id="f-nsn" data-ns="name" value="' + esc(ns.name) + '" placeholder="Örn. Almanya" maxlength="40" autocomplete="off"></div>' +
    '<div class="fld"><label for="f-nsc">Durak kodu</label><input class="in" id="f-nsc" data-ns="code" value="' + esc(ns.code) + '" placeholder="Örn. ASD20" maxlength="20" autocomplete="off"></div></div>' +
    '<div class="hint">' + (stops.length ? 'Yeni durak en son iner. Sırayı sonra değiştirebilirsiniz.' : 'Malın indirileceği ülke, şehir ya da alıcı. Boş bırakabilirsiniz.') + '</div></div>';
  if (d.kind === 'diger') body += segHtml('Şekil', 'itShape', [['kutu', 'Kutu', 'düz paket'], ['uzun', 'Uzun', 'boru, profil'], ['silindir', 'Yuvarlak', 'boru, varil']], d.shape, '');
  body += '<div class="fld"><span class="h-sub">' + 'Tek ' + (d.kind === 'rolik' ? { paket: 'paketin', paletli: 'paletin' }[d.shape] || 'roliğin' : 'parçanın') + ' ölçüsü' + '</span><div class="big ' + (yuv ? 'g2">' + nf('l', 'Boy', 'cm') + nf('w', 'Çap', 'cm') : 'g3">' + nf('l', 'Boy', 'cm') + nf('w', 'En', 'cm') + nf('h', 'Yükseklik', 'cm')) + '</div></div>';
  body += '<div class="g3">' + nf('qty', 'Adet', '') + nf('kg', 'Ağırlık', 'kg') + nf('pay', 'Şişme payı', 'cm', '0') + '</div>';
  if (d.kind === 'demir') body += '<div class="fld"><label for="f-cik">Ucundaki çıkıntı</label>' + numIn('f-cik', 'data-fk="cik"', num(d.cik) > 0 ? num(d.cik) : '', 'cm', 'Düz demir: boş bırakın') + '<div class="hint">Ucundaki bağlantı parçası demirin üstünden kaç cm taşıyor? Üstüne mal konursa araya o kalınlıkta altlık hesaplanır.</div></div>';
  body += '<div class="calc" id="f-calc"></div>';
  body += '<div id="f-yon">' + yonHtml(d) + '</div>';
  if (dizilimli(d.kind)) body += segHtml('Dizilim', 'itDizilim', [['auto', 'Otomatik', 'program seçer'], ['boyuna', 'Uç uca', 'tek şerit'], ['yan', 'Tek kat', 'yan yana']], dizilimOf(d), '');
  body += '<details class="fold" id="itMore"' + (IT.more ? ' open' : '') + '><summary>' + ic('right') + 'Daha fazla seçenek</summary><div class="fold-b">' +
    (dok ? '' : '<div class="fld"><span class="lb">Hangi duruşlarda yüklenebilir?</span><div class="chips">' +
    chipBtn('itFlag', 'data-k="dik"', d.dik, 'Dik') + chipBtn('itFlag', 'data-k="yan"', d.yan, 'Yan yatık') + chipBtn('itFlag', 'data-k="ters"', d.ters, 'Tepe taklak') +
    '</div><div class="hint">Program yalnızca işaretli duruşları kullanır. Yan yatık: malın yan yüzü yere gelir. Tepe taklak kapalıysa raporda "baş aşağı çevirmeyin" yazar.</div></div>') +
    (d.kind === 'ozel' ? '' : '<div class="fld"><span class="lb">İstif</span><div class="chips">' + chipBtn('itFlag', 'data-k="ustYok"', d.ustYok, 'Üstüne mal konmaz') + chipBtn('itFlag', 'data-k="zemin"', d.zemin, dok ? 'Paletin üstüne atılmaz' : 'Başka malın üstüne konmaz') + '</div>' +
      (d.ustYok && dok ? '<div class="hint">Üstüne hiçbir şey konmaz, başka rolik de.</div>' : d.ustYok ? '<div class="hint">Üstüne hiçbir şey konmaz, kendi cinsi de: mal tek kat dizilir. Kendi cinsinden üst üste dizilebiliyorsa aşağıya kat sayısını yazın.</div>' : '') + '</div>' +
      '<div class="g2"><div class="fld"><label for="f-kat">En fazla üst üste</label>' + numIn('f-kat', 'data-fk="kat"', num(d.kat) > 0 ? num(d.kat) : '', 'kat', d.ustYok ? 'Tek kat' : 'Sınır yok') + '</div>' +
      (dok ? '</div>' : '<div class="fld"><label for="f-yanMax">En fazla yan yana</label>' + numIn('f-yanMax', 'data-fk="yanMax"', num(d.yanMax) > 0 ? num(d.yanMax) : '', 'adet', 'Sınır yok') + '</div></div>' +
      '<div class="fld"><label for="f-ustKg">Bir parçanın üstüne en fazla</label>' + numIn('f-ustKg', 'data-fk="ustKg"', num(d.ustKg) > 0 ? num(d.ustKg) : '', 'kg', 'Sınır yok') + '<div class="hint">Tek parçanın ezilmeden taşıyabileceği ağırlık. Girerseniz program üstüne o kadarını dizer.</div></div>')) +
    '<div class="fld"><span class="lb">Tehlikeli madde (ADR)</span><div class="g2"><select class="in" id="f-adrCls" data-fk="adrCls" aria-label="ADR sınıfı"><option value="">Değil</option>' +
    ADR_CLS.map(function (c) { return '<option value="' + c + '"' + (d.adrCls === c ? ' selected' : '') + '>Sınıf ' + c + '</option>'; }).join('') + '</select>' +
    '<input class="in" id="f-adrUn" data-fk="adrUn" value="' + esc(d.adrUn || '') + '" inputmode="numeric" maxlength="4" placeholder="UN no" autocomplete="off" aria-label="UN numarası"></div>' +
    '<div class="hint">Raporda ve uyarılarda çıkar. Birlikte yükleme yasaklarını ve belgeleri program denetlemez.</div></div>' +
    tx('note', 'Not (raporda çıkar)', 80, 'Örn. kırılır') +
    '<div><button type="button" class="btn sm" data-act="itTpl">' + ic('star') + 'Kayıtlı mallara ekle</button></div></div></details>';
  var foot = IT.isNew ? (IT.scan ? '' : '<button class="btn" data-act="itSaveMore">Ekle, yenisini gir</button>') + '<button class="btn primary" data-act="itSave">Ekle</button>'
    : '<button class="btn danger fit" data-act="itDel" aria-label="Malı sil" title="Malı sil">' + ic('trash') + '</button><button class="btn primary" data-act="itSave">Kaydet</button>';
  return dlg(IT.isNew ? 'Mal ekle' : 'Malı düzenle', body, foot);
}
function reItem() {
  var b = $('dlgB'), sc = b ? b.scrollTop : 0;
  $('modal').innerHTML = itemDlg();
  if ($('dlgB')) $('dlgB').scrollTop = sc;
  itemCalc(); itemKeys();
}
// Yazarken her tuşta değil, kısa bir duraklamadan sonra hesaplanır: yavaş telefonda yazı takılmasın
var CALCT = 0;
function itemCalcSoon() { clearTimeout(CALCT); CALCT = setTimeout(itemCalc, 200); }
function itemCalc() {
  var el = $('f-calc'), d = IT && IT.d;
  clearTimeout(CALCT);
  if (!el || !d) return;
  if (!(num(d.l) > 0 && num(d.w) > 0 && (num(d.h) > 0 || yuvarlakMi(d)))) { el.innerHTML = 'Ölçüleri girince hacim ve bir sıraya kaç adet sığdığı burada yazar.'; return; }
  var T = truckIn(ST.model), u = unitOf(d), q = Math.max(0, Math.floor(num(d.qty))), one = clone(d), dok = E.dokme(d), rs;
  if (yuvarlakMi(one)) one.h = one.w;
  one.id = 'x'; one.stop = 'x'; one.qty = Math.min(1e5, Math.max(1, q));
  var tiny = (num(one.l) < 1 || num(one.w) < 1 || num(one.h) < 1) ? '<br><b>Ölçü 1 cm\'den küçük.</b> Ölçüler santimetredir: 40 cm için 40 yazın.' : dok && num(one.l) < num(one.w) ? '<br><b>Boyu çapından kısa.</b> Boy ile çapı ters yazmış olabilirsiniz.' : '';
  var row = dok ? null : E.rowOf(one, T), free = ST.an && IT.isNew && !ST.model.sample && ST.plan.blocks.length ? ' Tırda şu an ' + m3(Math.max(0, ST.an.truckVol - ST.an.vol)) + ' m³ boş.' : '';
  var txt = 'Tek parça <b>' + m3(unitVol(one)) + ' m³</b>' + (q >= 1 ? ', toplam <b>' + m3(q * unitVol(one)) + ' m³</b>' : '') + '.' + free + '<br>';
  var dr = E.door(one, T);
  if (dr.door && dr.ok === 0 && dr.all > 0) {
    el.innerHTML = txt + '<b>Bu mal arka kapıdan girmiyor</b> (kapı ' + cm(T.doorW > 0 ? T.doorW : T.W0) + ' × ' + cm(T.doorH > 0 ? T.doorH : T.H0) + ' cm). ' +
      (d.kind === 'koli' ? 'En küçük iki ölçüsü bile kapıya sığmıyor.' : 'Yüksekliğini ya da izin verilen duruşları kontrol edin.') + ' Yandan yüklenebiliyorsa Dorse bölümünde açın.' + tiny;
    return;
  }
  if (dok) rs = E.rolikSay(one, T);
  if (!row && !rs) { el.innerHTML = txt + '<b>Bu ölçü dorseye sığmıyor.</b> Ölçüleri ya da izin verilen duruşları kontrol edin.' + tiny; return; }
  if (rs) txt += 'Birbirinin arasına oturtunca ' + cm(rs.boy) + ' cm boya <b>' + n0(rs.per) + ' ' + u + '</b> sığar, dorsede böyle ' + rs.sira + ' sıra yer var.';
  else txt += 'Bir sırada <b>' + row.my + ' yan yana × ' + row.mz + ' kat = ' + n0(row.per) + ' ' + u + '</b>, ' + cm(row.depth) + ' cm yer tutar' + (row.sq ? ' (sıkıştırarak)' : '') + '.';
  if (q >= 1) {
    var inp = { truck: T, stops: [{ id: 'x' }], items: [one], rules: ST.model.rules }, r = E.plan(inp, { budget: 80, random: 0 }), a = E.analyze(inp, r.blocks, r.unplaced);
    var left = r.unplaced.length ? r.unplaced[0].qty : 0;
    txt += ' Hepsi <b>' + mt(a.usedLen) + ' m</b> boy tutar' + (left ? ', <b>' + n0(left) + ' adedi boş dorseye bile sığmaz</b>' : '') + '.';
  }
  el.innerHTML = txt + tiny;
}
function itemValid(d) {
  d.qty = Math.floor(num(d.qty));
  if (yuvarlakMi(d)) d.h = d.w;   // yuvarlak malda yükseklik çapa eşittir
  d.name = str(d.name, 200).trim(); d.note = str(d.note, 500).trim();
  fixItemFields(d);
  if (!d.dik && !d.yan && !d.ters) d.dik = true;
  function stop(k, msg) { toast(msg, 4500); var el = $('f-' + k); if (el) try { el.focus(); el.select(); } catch (e) {} return false; }
  var bad = !(d.l > 0) ? ['l', 'Boy'] : !(d.w > 0) ? ['w', yuvarlakMi(d) ? 'Çap' : 'En'] : !(d.h > 0) ? ['h', 'Yükseklik'] : !(d.qty >= 1) ? ['qty', 'Adet'] : null;
  if (bad) return stop(bad[0], bad[1] + ' boş. Boy, en, yükseklik ve adet girilmeden mal 3B\'de çizilemez.');
  // el okuyucusu barkodu adet alanına yazarsa plan milyonlarca parçayla dolmasın
  if (d.qty > 9999999) return stop('qty', 'Adet çok büyük. Barkod adet alanına okutulmuş olabilir.');
  return true;
}
