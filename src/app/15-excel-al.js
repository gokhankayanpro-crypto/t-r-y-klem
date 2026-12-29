/* ---------- Excel'den aktarma ---------- */
// code: malın kodu · stopCode: durağın kodu (ikisi ayrı sütun)
var IMP_F = [['', 'Kullanma'], ['code', 'Mal kodu'], ['name', 'Mal adı'], ['firm', 'Firma'], ['dims', 'Ölçü (40x60x40)'], ['l', 'Boy'], ['w', 'En'], ['h', 'Yükseklik'], ['cap', 'Çap (rolik)'], ['qty', 'Adet'], ['kg', 'Kg (adet başı)'], ['kgT', 'Kg (satır toplamı)'], ['stop', 'Durak'], ['stopCode', 'Durak kodu'], ['kind', 'Tür'], ['pay', 'Şişme payı'], ['note', 'Not'], ['adrCls', 'ADR sınıfı'], ['adrUn', 'UN no'], ['cik', 'Demirin ucundaki çıkıntı']];
function fold(s) { return String(s == null ? '' : s).toLocaleLowerCase('tr-TR').replace(/ı/g, 'i').replace(/ş/g, 's').replace(/ğ/g, 'g').replace(/ü/g, 'u').replace(/ö/g, 'o').replace(/ç/g, 'c').trim(); }
// Başlıktan sütunun ne olduğunu tahmin eder. prev: soldaki sütunun tahmini ("Durak" sütununun sağındaki yalın "Kod" durağın kodudur)
function guessCol(h, prev) {
  var t = fold(h);
  if (!t) return '';
  if (/^un\b|un no|un numara/.test(t)) return 'adrUn';
  if (/\badr\b|tehlikeli/.test(t)) return 'adrCls';
  if (/olcu|ebat|boyut/.test(t)) return 'dims';
  if (/yukseklik|^yuk\.$|height|^h$/.test(t)) return 'h';   // "Yük." yükseklik kısaltmasıdır; noktasız "Yük" başlığı yükseklik sayılmaz
  if (/^boy|uzunluk|length|^l$/.test(t)) return 'l';
  if (/^en$|^en |genislik|width|^w$/.test(t)) return 'w';
  if (/\bcapi?\b|diameter/.test(t)) return 'cap';
  if (/cikinti/.test(t)) return 'cik';
  if (/adet|aded|miktar|sayi|qty|quantity|^kap\b/.test(t)) return 'qty';
  if (/\bkg\b|agirlik|weight|kilo/.test(t)) return /toplam|total|tum/.test(t) ? 'kgT' : 'kg';   // "Toplam Kg" satırın tamamının ağırlığıdır, adede bölünür
  if (/barkod|barcode|artikel|\bsku\b|\bean\b/.test(t)) return 'code';
  if (/kod|code/.test(t)) {
    if (/durak|varis|teslim|sehir|ulke/.test(t)) return 'stopCode';
    if (/firma|musteri|siparis|gonderici|alici/.test(t)) return '';   // firma ya da sipariş kodu, malın kodu değildir
    if (/urun|stok|mal|parca|item|product/.test(t)) return 'code';
    return prev === 'stop' ? 'stopCode' : 'code';
  }
  if (/ulke|durak|varis|sehir|teslim|bosaltma/.test(t)) return 'stop';
  if (/^tur|^tip|cins|ambalaj/.test(t)) return 'kind';
  if (/sisme|\bpay/.test(t)) return 'pay';
  if (/not|aciklama/.test(t)) return 'note';
  if (/firma|musteri|gonderici|company|customer/.test(t)) return /\bmal\b|urun/.test(t) ? 'name' : 'firm';   // "Firma / mal adı": önceki sürümün verdiği dosyada mal adıdır
  if (/^ad|^mal|urun|stok|isim|product|description/.test(t)) return 'name';
  return '';
}
// Kopyalanan hücreleri ve CSV'yi satırlara, hücrelere ayırır. Tırnakla başlayan hücreyi ayraç da satır sonu da bölmez:
// "Numune, Tekstil",40,60 → 3 hücre; Excel, içinde Alt+Enter olan hücreyi de tırnakla verir. Hücre ortasındaki tırnak (5" boru) düz yazıdır.
function parseText(text) {
  var s = String(text || '').replace(/\r\n?/g, '\n'), rows = [], row = [], cur = '', i = 0, ch, son, ilk, sep;
  // Tırnaklı hücrenin bittiği yer (kapanan tırnak); düzgün kapanmıyorsa -1, o zaman tırnak düz yazıdır
  function bitis(a, tek) {
    for (var k = a; k < s.length; k++) {
      if (tek && s.charAt(k) === '\t') return -1;
      if (s.charAt(k) !== '"') continue;
      if (s.charAt(k + 1) === '"') { k++; continue; }
      return /^[ ]*([\t;,\n]|$)/.test(s.slice(k + 1, k + 9)) ? k : -1;
    }
    return -1;
  }
  // Ayraç ilk dolu satırdan anlaşılır (başlıktaki hücrenin içinde satır sonu olabilir)
  s = s.replace(/^\s*\n/, '');
  son = s.charAt(0) === '"' ? bitis(1, false) : -1;
  ilk = s.slice(0, (s.indexOf('\n', son + 1) + 1 || s.length + 1) - 1);
  sep = ilk.indexOf('\t') >= 0 ? '\t' : ilk.indexOf(';') >= 0 ? ';' : ',';
  function hucre() { row.push(cur.replace(/\s*\n\s*/g, ' ').trim()); cur = ''; }
  function satir() { hucre(); if (row.some(function (c) { return c !== ''; })) rows.push(row); row = []; }
  for (; i < s.length; i++) {
    ch = s.charAt(i);
    if (ch === '"' && cur.trim() === '' && (son = bitis(i + 1, sep === '\t')) >= 0) { cur = s.slice(i + 1, son).replace(/""/g, '"'); i = son; }
    else if (ch === sep) hucre();
    else if (ch === '\n') satir();
    else cur += ch;
  }
  satir();
  return rows;
}
function impSetRows(rows) {
  // Excel dosyasından sayı olarak gelen hücre Türkçe yazıma çevrilir (0.125 → "0,125"); yoksa "0.125" yazısı binlik sanılıp 125 okunurdu.
  rows = (rows || []).map(function (r) { return (r || []).map(function (c) { return c == null ? '' : typeof c === 'number' ? (isFinite(c) ? String(c).replace('.', ',') : '') : String(c).trim(); }); }).filter(function (r) { return r.some(function (c) { return c !== ''; }); });
  if (!rows.length) { toast('Okunacak satır bulunamadı.'); return; }
  var n = 0;
  rows.forEach(function (r) { n = Math.max(n, r.length); });
  n = Math.min(n, 20);
  var total = rows.length;
  rows = rows.slice(0, 2000).map(function (r) { r = r.slice(0, n); while (r.length < n) r.push(''); return r; });
  var header = !rows[0].some(function (c) { return c !== '' && !isNaN(trNum(c)) && /^[\d.,\s-]+$/.test(c); });
  var map = [];
  if (header) { var used = {}; map = rows[0].map(function (c, i) { var g = guessCol(c, i ? guessCol(rows[0][i - 1]) : ''); if (g && used[g]) g = ''; used[g] = 1; return g; }); }
  if (!map.some(function (m) { return m; })) { var def = ['name', 'l', 'w', 'h', 'qty', 'kg', 'stop', 'stopCode']; map = rows[0].map(function (c, i) { return def[i] || ''; }); }
  IMP = { rows: rows, header: header, map: map, unit: 'cm', cut: total > rows.length ? total : 0 };
  $('modal').innerHTML = importDlg();
}
function importDlg() {
  if (!IMP || !IMP.rows) {
    return dlg('Excel\'den aktar', '<p class="help">Excel\'de satırları seçip kopyalayın ve aşağıya yapıştırın ya da dosyayı seçin. Sütunları bir sonraki adımda eşleştirirsiniz. Kodu kayıtlı malların ölçüsü boşsa kayıttan dolar.</p>' +
      '<div class="fld"><label for="impText">Kopyalanan hücreler</label><textarea class="in" id="impText" rows="7" spellcheck="false" placeholder="Mal kodu&#9;Mal adı&#9;Firma&#9;Boy&#9;En&#9;Yükseklik&#9;Adet&#9;Kg&#9;Durak"></textarea></div>' +
      '<div class="row"><button class="btn sm" data-act="impFile">' + ic('upload') + 'Dosya seç (.xlsx, .csv)</button></div>',
      '<button class="btn" data-act="closeModal">Vazgeç</button><button class="btn primary" data-act="impParse">Devam</button>');
  }
  var data = IMP.header ? IMP.rows.slice(1) : IMP.rows, n = IMP.rows[0].length, c, r;
  var head = '<tr>';
  for (c = 0; c < n; c++) head += '<th><select data-imp="' + c + '" id="imp-c' + c + '" aria-label="' + (c + 1) + '. sütun">' + IMP_F.map(function (f) { return '<option value="' + f[0] + '"' + (IMP.map[c] === f[0] ? ' selected' : '') + '>' + f[1] + '</option>'; }).join('') + '</select></th>';
  head += '</tr>';
  var rowsH = '';
  IMP.rows.slice(0, 7).forEach(function (row, i) {
    rowsH += '<tr' + (IMP.header && i === 0 ? ' class="hd"' : '') + '>';
    for (c = 0; c < n; c++) rowsH += '<td>' + esc(row[c]) + '</td>';
    rowsH += '</tr>';
  });
  return dlg('Sütunları eşleştir', '<p class="help">Her sütunun üstünden ne olduğunu seçin. Ölçü tek hücredeyse (40x60x40) "Ölçü" seçin.</p>' +
    '<div class="row">' + chipBtn('impHeader', '', IMP.header, 'İlk satır başlık') +
    '<div class="fld" style="flex:1;min-width:150px"><label for="impUnit">Ölçü birimi</label><select class="in" id="impUnit" data-imp="unit"><option value="cm"' + (IMP.unit === 'cm' ? ' selected' : '') + '>cm</option><option value="mm"' + (IMP.unit === 'mm' ? ' selected' : '') + '>mm</option><option value="m"' + (IMP.unit === 'm' ? ' selected' : '') + '>m</option></select></div></div>' +
    '<div class="imp-t"><table><thead>' + head + '</thead><tbody>' + rowsH + '</tbody></table></div>' +
    '<div class="calc" id="impPrev">' + impPreview() + '</div>' +
    '<div class="note">' + n0(data.length) + ' satır okunacak' + (IMP.rows.length > 7 ? ' (ilk 7 satır gösteriliyor)' : '') + '.' + (IMP.cut ? ' <b>Dosyada ' + n0(IMP.cut) + ' satır var; yalnızca ilk 2.000 satır alınır.</b>' : '') + '</div>',
    '<button class="btn" data-act="impBack">Geri</button><button class="btn primary" data-act="impApply">' + n0(data.length) + ' satırı ekle</button>');
}
// Bir satırı seçili sütun eşleştirmesine göre okur; önizleme de aktarma da aynı okumayı kullanır. Kodu, adı ve ölçüsü olmayan satırda null döner.
// find(kod): kayıtlı mallardan aynı kodlu mal. Satırda ölçü yoksa ölçüler ve istif kuralları oradan gelir (o.tpl).
function impRow(row, find) {
  var v = {}, o = {}, k = IMP.unit === 'mm' ? 0.1 : IMP.unit === 'm' ? 100 : 1;
  // cm ve mm'de "1.200" bin iki yüzdür; metreyle yazılan ölçüde nokta hep ondalıktır (1,2 m)
  function olcu(x) { return (IMP.unit === 'm' && /^\s*\d+\.\d+\s*m?\s*$/.test(x) ? parseFloat(x) : trNum(x)) || 0; }
  IMP.map.forEach(function (f, i) { if (f) v[f] = row[i]; });
  o.l = 0; o.w = 0; o.h = 0;
  if (v.dims) {
    var ns = String(v.dims).match(/\d[\d.,]*/g) || [];
    if (ns.length >= 3) { o.l = olcu(ns[0]) * k; o.w = olcu(ns[1]) * k; o.h = olcu(ns[2]) * k; }
  } else { o.l = olcu(v.l) * k; o.w = olcu(v.w) * k; o.h = olcu(v.h) * k; }
  var cap = olcu(v.cap) * k;
  if (cap > 0) o.w = o.h = cap;
  ['l', 'w', 'h'].forEach(function (q) { o[q] = Math.max(0, Math.round(o[q] * 10) / 10) || 0; });
  var q = trNum(v.qty); o.qty = q >= 1 ? Math.floor(q) : 1;
  // Ağırlık: adet başı sütunu doluysa o alınır; yoksa satır toplamı adede bölünür (gram hassasiyetinde)
  var kg = trNum(v.kg), kt = trNum(v.kgT);
  o.kg = kg > 0 ? kg : kt > 0 ? Math.round(kt / o.qty * 1000) / 1000 : 0;
  var py = trNum(v.pay); o.pay = py > 0 ? py * k : 0;
  o.cik = Math.max(0, olcu(v.cik) * k);
  o.code = str(v.code, 60).trim(); o.name = str(v.name, 60).trim(); o.firm = str(v.firm, 60).trim(); o.note = str(v.note, 80).trim();
  o.adsiz = fold(v.stop) === 'adsiz durak' && !fold(v.stopCode);   // bu programın verdiği dosyada adı ve kodu yazılmamış durak
  o.stop = fold(v.stop) === 'adsiz durak' ? '' : v.stop; o.stopCode = v.stopCode;
  // ADR: "3", "Sınıf 3", "4.1" gibi yazılır; listede olmayan sınıf alınmaz
  var ac = String(v.adrCls == null ? '' : v.adrCls).replace(',', '.').match(/\d(\.\d)?/);
  o.adrCls = ac && ADR_CLS.indexOf(ac[0]) >= 0 ? ac[0] : '';
  o.adrUn = String(v.adrUn == null ? '' : v.adrUn).replace(/\D/g, '').slice(0, 4);
  // Rolik yazan satır rolik olur ("Paletli rolik", "Rolik paketi" de bilinir). Tür yazmıyorsa çapı olan mal roliktir.
  var kindT = fold(v.kind), rolik = /rolik|rulo|\btop(u|lari)?\b/.test(kindT) || (!kindT && cap > 0);
  var kind = rolik ? 'rolik' : /cuval|torba/.test(kindT) ? 'cuval' : /palet/.test(kindT) ? 'palet' : /demir|celik|profil|kiris/.test(kindT) ? 'demir' : /boru|varil|makara|diger/.test(kindT) ? 'diger' : /ozel|arac|makine/.test(kindT) ? 'ozel' : kindT ? 'koli' : '';
  o.shape = rolik ? (/palet/.test(kindT) ? 'paletli' : /paket|strec/.test(kindT) ? 'paket' : 'tek') : '';
  if (rolik && o.shape !== 'paletli') {   // üç ölçüden ikisi aynıysa çap odur; boy hangisi olursa olsun
    var d3 = [o.l, o.w, o.h];
    if (o.l > 0 && o.h > 0 && o.w > 0 && o.w !== o.h) { if (o.l === o.w) d3 = [o.h, o.w]; else if (o.l === o.h) d3 = [o.w, o.h]; else d3 = [o.l, Math.max(o.w, o.h)]; }
    o.l = d3[0]; o.w = o.h = d3[1] || d3[2] || 0;
  }
  var t = o.code && find ? find(o.code) : null;
  if (t && (!kind || (kind === t.kind && (!rolik || o.shape === t.shape))) && (!sizeOk(o) || (num(t.l) === o.l && num(t.w) === o.w && num(t.h) === o.h))) {   // aynı mal: ölçüler ve istif kuralları kayıttan
    o.tpl = t; o.kind = t.kind; o.shape = t.shape; o.l = num(t.l); o.w = num(t.w); o.h = num(t.h);
    ['name', 'firm', 'note', 'adrCls', 'adrUn'].forEach(function (f) { if (!o[f]) o[f] = str(t[f], 200); });
    if (!o.kg) o.kg = num(t.kg);
    if (!o.pay) o.pay = num(t.pay);
    if (!o.cik) o.cik = num(t.cik);
  } else o.kind = kind || 'koli';
  return (!o.name && !o.code && !(o.l > 0)) ? null : o;
}
// Eşleştirme penceresindeki denetim satırı: ilk dolu satırın nasıl okunacağını gösterir (birim ya da ağırlık sütunu yanlış seçildiyse hemen görünür).
function impPreview() {
  var data = IMP.header ? IMP.rows.slice(1) : IMP.rows, o = null, a;
  for (var i = 0; i < data.length && !o; i++) o = impRow(data[i], findByCode);
  if (!o) return 'Bu eşleştirmeyle okunacak satır bulunamadı.';
  a = ['<b>' + esc(itemName(o)) + '</b>'].concat(itemIds(o).map(esc));
  a.push(sizeOk(o) ? turAdi(o) + ' ' + sizeText(o) + (o.tpl ? ' (kayıtlı maldan)' : '') : '<b>ölçü okunamadı</b>', '<b>' + n0(o.qty) + '</b> adet',
    o.kg > 0 ? 'tanesi <b>' + NF3.format(o.kg) + ' kg</b>, toplam ' + n0(o.kg * o.qty) + ' kg' : 'ağırlık yok');
  if (o.stop || o.stopCode) a.push('durak ' + esc([o.stop, o.stopCode].filter(Boolean).join(' ')));
  return 'İlk satır şöyle okunacak: ' + a.join(', ') + '.';
}
function impApply() {
  var m = ST.model, data = IMP.header ? IMP.rows.slice(1) : IMP.rows, map = IMP.map, added = 0, newStops = 0, miss = 0, recs = Object.create(null), idx = codeIndex(), kept = 0, ust = null;
  var dims = map.indexOf('dims') >= 0 || (map.indexOf('l') >= 0 && map.indexOf('w') >= 0 && map.indexOf('h') >= 0) || (map.indexOf('l') >= 0 && map.indexOf('cap') >= 0);
  if (!dims && map.indexOf('code') < 0) { toast('Boy, en ve yükseklik sütunlarını (ya da tek "Ölçü" sütununu) seçin.'); return; }
  function find(code) { return idx[normCode(code)] || null; }
  function stopFor(name, code, adsiz) {
    var fn = fold(name), fc = fold(code), i, s;
    if (!fn && !fc) {
      s = adsiz ? m.stops.filter(function (x) { return !fold(x.name) && !fold(x.code); })[0] : m.stops[0];
      if (s) return s;
      if (m.stops.length) newStops++;
      s = { id: uid('s') + '0', name: '', code: '', c: nextSlot(m.stops) };   // boş planda durak sütunu yoksa adsız bir durak açılır
      m.stops.push(s); return s;
    }
    for (i = 0; i < m.stops.length; i++) { s = m.stops[i]; if ((!fn || fold(s.name) === fn) && (!fc || fold(s.code) === fc)) return s; }
    if (m.stops.length === 1 && !m.stops[0].name && !m.stops[0].code && !m.items.length) { m.stops[0].name = str(name, 40); m.stops[0].code = str(code, 20); return m.stops[0]; }
    s = { id: uid('s') + m.stops.length, name: str(name, 40), code: str(code, 20), c: nextSlot(m.stops) };
    m.stops.push(s); newStops++;
    return s;
  }
  data.forEach(function (row) {
    var o = impRow(row, find);
    if (!o) return;   // boş satır: mal da durak da açılmaz
    // Excel'de durak hücresi birleştirilmişse ad yalnızca ilk satırda yazar: durağı boş satır, üstündeki satırın durağına gider
    ust = ust && !o.adsiz && !fold(o.stop) && !fold(o.stopCode) ? ust : stopFor(o.stop, o.stopCode, o.adsiz);
    var sid = ust.id, it = o.tpl ? tplToItem(o.tpl, sid) : defItem(o.kind, sid);
    it.id = uid('i') + added;
    ['l', 'w', 'h', 'qty', 'kg', 'pay', 'code', 'name', 'firm', 'note', 'adrCls', 'adrUn', 'cik'].forEach(function (f) { it[f] = o[f]; });
    if (o.shape) it.shape = o.shape;
    fixItemFields(it);
    m.items.push(it); added++;
    if (!sizeOk(it)) miss++;
    else if (it.code) {   // dosyadaki kodlar da ölçüleriyle hatırlanır (aynı kod birden çoksa sonuncusu)
      var kc = normCode(it.code);
      recs[kc] = it; if (!idx[kc]) idx[kc] = it;
    }
  });
  if (!added) { toast('Eklenecek satır bulunamadı.'); return; }
  kept = tplSaveMany(Object.keys(recs).map(function (k) { return recs[k]; }));
  m.sample = false; ST.dirty = true;
  closeModal(); touch(true); renderAll(); goTab('mallar');
  toast(n0(added) + ' mal eklendi' + (newStops ? ', ' + newStops + ' yeni durak açıldı' : '') + '.' + (miss ? ' ' + n0(miss) + ' malın ölçüsü eksik.' : '') + (kept ? ' ' + n0(kept) + ' kod hatırlanacak.' : ''), 5500);
}
function loadScript(src) {
  return new Promise(function (res, rej) { var s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
}
// Excel okuyucu: sayfanın yanındaki lib klasöründen gelir (internet gerekmez). Tek dosyalık kopyada sayfanın içinde durur; ikisi de yoksa internetten alınır.
function loadXlsx() {
  if (window.XLSX) return Promise.resolve();
  var el = document.getElementById('xlsx-src');
  if (el) {
    try { var s = document.createElement('script'); s.text = el.textContent; document.head.appendChild(s); s.parentNode.removeChild(s); } catch (e) {}
    if (window.XLSX) return Promise.resolve();
  }
  function web() { return loadScript('https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js'); }
  return loadScript('lib/xlsx.full.min.js').then(function () { if (!window.XLSX) return web(); }, web);
}
function impReadFile(file) {
  var name = String(file.name || '').toLowerCase();
  if (/\.(csv|txt|tsv)$/.test(name)) {
    return file.arrayBuffer().then(function (buf) {
      var t;
      try { t = new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch (e) { t = new TextDecoder('windows-1254').decode(buf); }
      return parseText(t.replace(/^﻿/, ''));
    });
  }
  return loadXlsx().then(function () { return file.arrayBuffer(); }).then(function (buf) {
    var wb = window.XLSX.read(buf, { type: 'array' });
    // Bu programın verdiği Excel dosyası geri aktarılırken "Yük listesi" sayfası okunur; başka dosyada ilk sayfa
    var sn = wb.SheetNames.filter(function (n) { return fold(n) === 'yuk listesi'; })[0] || wb.SheetNames[0];
    return window.XLSX.utils.sheet_to_json(wb.Sheets[sn], { header: 1, raw: true, defval: '' });
  });
}

