/* ---------- barkod okutma ---------- */
// Barkod yalnızca ürünü tanıtır; ölçü ve ağırlık etikette yazmaz. Kod kayıtlı mallarda varsa ölçüler oradan gelir, yoksa bir kez girilir.
// Okutma yolları: etiketin fotoğrafı, elle yazma, klavye gibi yazan el okuyucusu. Fotoğraf cihazdan çıkmaz: barkod sayfanın içinde okunur.
var SCAN = null, CAM = null, ZX = null;
// Etiketten okunan metinden ürün kodu: "15,00;29951,FLO,116" → kod "29951,FLO,116", kolide 15 adet (adet;artikel biçimi) · "(01)08716057099363(10)AB" → 8716057099363
function parseCode(raw) {
  var s = str(raw, 300).replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim(), pcs = 0, m;
  if ((m = /\((?:01|02)\)(\d{14})/.exec(s))) s = m[1].replace(/^0/, '');
  else if ((m = /^(\d{1,6}(?:[.,]\d{1,3})?)\s*;\s*(\S.*)$/.exec(s))) { pcs = Math.round(inNum(m[1])); s = m[2].trim(); }
  return { code: s.slice(0, 60), pcs: pcs > 0 ? pcs : 0 };
}
// Okunan metinlerden tekrarsız ürün kodları (aynı etiketteki "kod" ve "adet;kod" kareleri tek ürün sayılır)
function codesOf(list) {
  var seen = Object.create(null), out = [];
  (list || []).forEach(function (c) {
    var p = parseCode(c.text), k = normCode(p.code);
    if (!k) return;
    if (seen[k]) { if (p.pcs && !seen[k].pcs) seen[k].pcs = p.pcs; return; }
    seen[k] = p; out.push(p);
  });
  return out;
}
function b64Bytes(s) {
  var bin = atob(String(s).replace(/\s+/g, '')), a = new Uint8Array(bin.length);
  for (var i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
  return a;
}
function waitMax(p, ms) {
  return new Promise(function (res, rej) {
    var t = setTimeout(function () { rej(new Error('süre')); }, ms);
    p.then(function (v) { clearTimeout(t); res(v); }, function (e) { clearTimeout(t); rej(e); });
  });
}
// Barkod okuyucu (zxing-wasm 3.1.6): sayfanın yanındaki zxing klasöründen, ilk okutmada yüklenir. Tek dosyalık kopyada kitaplık sayfanın içinde durur.
function loadZxing() {
  if (ZX) return ZX;
  var js = document.getElementById('zx-js'), wb = document.getElementById('zx-wasm'), p;
  if (js && wb) p = new Promise(function (res) {
    var s = document.createElement('script'); s.text = js.textContent; document.head.appendChild(s); s.parentNode.removeChild(s);
    res(b64Bytes(wb.textContent));
  });
  else p = loadScript('zxing/reader.js').then(function () { return fetch('zxing/reader.wasm'); })
    .then(function (r) { if (!r.ok) throw new Error('wasm ' + r.status); return r.arrayBuffer(); })
    .then(function (b) { return new Uint8Array(b); });
  var z = p.then(function (bytes) {
    if (!window.ZXingWASM) throw new Error('zxing');
    return window.ZXingWASM.prepareZXingModule({ overrides: { wasmBinary: bytes }, fireImmediately: true });
  }).then(function () { return window.ZXingWASM; });
  ZX = z;
  z.then(null, function () { if (ZX === z) ZX = null; });   // açılamadıysa sonraki okutmada yeniden denenir
  return z;
}
function loadPhoto(file) {
  return new Promise(function (res, rej) {
    var u = URL.createObjectURL(file), im = new Image();
    function done() { try { URL.revokeObjectURL(u); } catch (e) {} }
    im.onload = function () { if (im.naturalWidth > 0 && im.naturalHeight > 0) res({ img: im, w: im.naturalWidth, h: im.naturalHeight, done: done }); else { done(); rej(new Error('foto')); } };
    im.onerror = function () { done(); rej(new Error('foto')); };
    im.src = u;
  });
}
// Fotoğraftaki barkodları okur. Dönen: { codes: [{ text, fmt }], engine: bir okuyucu çalıştı mı }.
// Önce ZXing (EAN, Code 128, Data Matrix, QR…); o açılamazsa ya da bir şey bulamazsa tarayıcının kendi okuyucusu (varsa) denenir.
function readPhoto(file) {
  return loadPhoto(file).then(function (ph) {
    var ran = false;
    function frame(side) {
      var k = Math.min(1, side / Math.max(ph.w, ph.h)), c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(ph.w * k)); c.height = Math.max(1, Math.round(ph.h * k));
      c.getContext('2d').drawImage(ph.img, 0, 0, c.width, c.height);
      return c;
    }
    function zx(c) {
      return waitMax(loadZxing(), 30000).then(function (Z) {
        return Z.readBarcodes(c.getContext('2d').getImageData(0, 0, c.width, c.height), { tryHarder: true, maxNumberOfSymbols: 16 });
      }).then(function (rs) {
        ran = true;
        return (rs || []).filter(function (r) { return r && r.text && r.isValid !== false; }).map(function (r) { return { text: String(r.text), fmt: String(r.format || '') }; });
      });
    }
    function nat(c) {
      if (!window.BarcodeDetector) return Promise.resolve([]);
      return Promise.resolve().then(function () { return new window.BarcodeDetector().detect(c); }).then(function (rs) {
        ran = true;
        return (rs || []).filter(function (r) { return r && r.rawValue; }).map(function (r) { return { text: String(r.rawValue), fmt: String(r.format || '') }; });
      }, function () { return []; });
    }
    var c1 = frame(2000);
    return zx(c1).then(function (a) { return (a.length || Math.max(ph.w, ph.h) <= 2000) ? a : zx(frame(3200)); })
      .then(null, function () { return []; })
      .then(function (a) { return a.length ? a : nat(c1); })
      .then(function (a) { ph.done(); return { codes: a, engine: ran }; });
  });
}
function openScan() {
  openModal(scanDlg(), { light: true, kind: 'scan' });
  var f = $('scanIn'), fine = false;
  try { fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches; } catch (e) {}
  if (f && fine) try { f.focus({ preventScroll: true }); } catch (e) {}   // bilgisayarda el okuyucusu hemen yazabilsin; telefonda klavye kendiliğinden açılmasın
}
function reScan() {
  if (!SCAN || MODAL.kind !== 'scan' || $('modal').hidden) return;
  var b = $('dlgB'), sc = b ? b.scrollTop : 0, v = ($('scanIn') || {}).value || '';
  $('modal').innerHTML = scanDlg();
  if ($('dlgB')) $('dlgB').scrollTop = sc;
  if ($('scanIn')) $('scanIn').value = v;
}
function scanDlg() {
  var s = SCAN, st = stopOf(s.stop), h;
  h = '<p class="help">Etiketin fotoğrafını çekin, program barkodu okur. Kod kayıtlıysa ölçüler kendiliğinden gelir; yeniyse bir kez girersiniz.' +
    (st ? ' Mallar <b>' + esc(stopOrder(st.id) + '. ' + stopLabel(st)) + '</b> durağına eklenir.' : '') + '</p>' +
    '<div class="tools"><button class="btn primary" data-act="scanCam">' + ic('camera') + 'Fotoğraf çek</button><button class="btn" data-act="scanGal">' + ic('image') + 'Galeriden seç</button></div>';
  if (s.busy) h += '<p class="note" role="status"><span class="spin"></span> Fotoğraf okunuyor…</p>';
  else if (s.msg) h += '<div class="als" role="status"><div class="al ' + (s.ok ? 'good' : 'warn') + '">' + ic(s.ok ? 'ok' : 'warn') + '<div><b>' + esc(s.msg) + '</b>' + (s.sub ? '<span>' + esc(s.sub) + '</span>' : '') + '</div></div></div>';
  if (s.list.length) h += '<p class="help">Fotoğrafta ' + s.list.length + ' ürün kodu var. Eklemek istediğinize dokunun.</p><ul class="lst">' + s.list.map(function (p, i) {
    var t = findByCode(p.code);
    return '<li><div><div class="t1">' + esc(p.code) + (p.done ? ' <span class="tag g">Eklendi</span>' : '') + '</div><div class="t2">' +
      esc((t ? itemName(t) + ', ' + tplSpec(t) : 'Yeni kod: ölçüleri bir kez girersiniz') + (p.pcs ? ', kolide ' + n0(p.pcs) + ' adet' : '')) + '</div></div>' +
      '<div class="acts"><button class="btn sm' + (p.done ? '' : ' primary') + '" data-act="scanPick" data-i="' + i + '">' + (p.done ? 'Yine ekle' : 'Ekle') + '</button></div></li>';
  }).join('') + '</ul>';
  h += '<div class="fld"><label for="scanIn">Kodu elle yazın ya da el okuyucusuyla okutun</label><div class="inbtn">' +
    '<input class="in" id="scanIn" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="120" enterkeyhint="go"><button class="btn" data-act="scanTyped">Tamam</button></div></div>';
  return dlg('Barkod okut', h, s.added ? '<button class="btn" data-act="closeModal">Bitti</button>' : '');
}
// Okunan (ya da yazılan) kodla mal penceresini açar: kayıtlı kodda ölçüler dolu gelir, yeni kodda yalnızca kod yazılıdır
function scanUse(p) {
  var st = ST.model.stops, stop = SCAN ? SCAN.stop : '', t = findByCode(p.code), it;
  if (stop !== '__new' && !stopOf(stop)) stop = st.length ? st[st.length - 1].id : '__new';
  it = t ? tplToItem(t, stop) : defItem('koli', stop);
  it.code = p.code;
  openItem(it, true);
  IT.scan = p;
  IT.hint = (t ? 'Kayıtlı mal. Ölçüler ve ağırlık kayıttan geldi; adedi yazıp ekleyin.' : 'Yeni kod. Ölçüleri bir kez girin; program bu kodu hatırlar.') + (p.pcs ? ' Etikete göre kolide ' + n0(p.pcs) + ' adet var.' : '');
  reItem();
  var f = $(t ? 'f-qty' : 'f-name');
  if (f) try { f.focus(); if (t && f.select) f.select(); } catch (e) {}
}
function pickPhoto(cam, capture) {
  var f = $('camIn');
  CAM = cam; f.value = '';
  if (capture) f.setAttribute('capture', 'environment'); else f.removeAttribute('capture');
  f.click();
}
function onPhoto(file) {
  var cam = CAM;
  CAM = null;
  if (!cam) return;
  if (cam.mode === 'scan') { if (!SCAN || cam.s !== SCAN) return; cam.job = SCAN.job = (SCAN.job || 0) + 1; SCAN.busy = true; SCAN.msg = ''; SCAN.sub = ''; SCAN.ok = false; SCAN.list = []; reScan(); }
  else toast('Barkod okunuyor…', 8000);
  readPhoto(file).then(function (r) { photoDone(cam, r.codes, r.engine); }, function () { photoDone(cam, null, true); });
}
function photoDone(cam, codes, engine) {
  var plan = (codes || []).filter(function (c) { return LINK_RE.test(c.text); })[0];
  if (plan) { openLink(plan.text); return; }   // etiket değil, başka telefondaki planın karekodu okutuldu
  var list = codesOf(codes), none = 'Etiketi daha yakından, düz ve net çekip yeniden deneyin ya da kodu elle yazın.', off = 'Kodu elle yazın ya da el okuyucusu kullanın.';
  if (cam.mode === 'scan') {
    if (!SCAN || cam.s !== SCAN || cam.job !== SCAN.job) return;   // pencere bu arada kapandı ya da yeni bir fotoğraf çekildi
    SCAN.busy = false;
    if (MODAL.kind !== 'scan' || $('modal').hidden) return;        // bu arada kod elle yazılıp mal penceresi açıldı: onu bozma
    if (list.length === 1) { scanUse(list[0]); return; }
    if (codes === null) { SCAN.msg = 'Fotoğraf açılamadı'; SCAN.sub = 'Başka bir fotoğraf deneyin ya da kodu elle yazın.'; }
    else if (!list.length) { SCAN.msg = engine ? 'Barkod okunamadı' : 'Bu cihazda fotoğraftan barkod okunamıyor'; SCAN.sub = engine ? none : off; }
    else SCAN.list = list;
    reScan();
    return;
  }
  if (!IT || cam.it !== IT) return;
  if (codes === null) { toast('Fotoğraf açılamadı. Başka bir fotoğraf deneyin.', 4500); return; }
  if (!list.length) { toast(engine ? 'Barkod okunamadı. ' + none : 'Bu cihazda fotoğraftan barkod okunamıyor. Kodu elle yazın.', 5500); return; }
  IT.d.code = list[0].code; IT.touched = true;
  codeFilled((list.length > 1 ? 'Fotoğrafta ' + list.length + ' kod var, ilki alındı: ' : 'Kod okundu: ') + list[0].code);
}
// Mal penceresinde kod yazıldı ya da fotoğraftan okundu. Yeni malın yüksekliği henüz girilmemişse ve kod kayıtlıysa ölçüler kayıttan dolar.
function codeFilled(msg) {
  var d = IT.d, t = (IT.isNew && !(num(d.h) > 0)) ? findByCode(d.code) : null, was = d.code;
  if (t) { itemFill(t); d.code = was; reItem(); toast('Kayıtlı mal: ' + itemName(t) + '. Ölçüler ve ağırlık dolduruldu.', 4000); return true; }
  if (msg) { reItem(); toast(msg, 4000); }
  return false;
}
