/* ---------- rapor ---------- */
var REP_PAL = { floor: hex3('#c5ccd6'), wall: hex3('#e4e8ee'), frame: hex3('#56667d'), tire: hex3('#2a3442'), cab: hex3('#93a3b8'), dim: hex3('#d9e0ea'), edge: [0.05, 0.08, 0.13], hi: [1, 1, 1], bad: hex3('#d03b3b'), kapak: hex3('#ffffff'), cadir: hex3('#8e9bad'), sabit: sabitPal(), ink: '#0f1b2d', halo: '#ffffff', bg: [1, 1, 1] };
// yyyy-aa-gg → gg.aa.yyyy (boşsa boş)
function isoTr(s) { var a = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ''); return a ? a[3] + '.' + a[2] + '.' + a[1] : ''; }
// Raporun ve Excel'in başındaki sefer / araç bilgisi: yalnızca girilenler
function tripRows(L) {
  L = L || LANG.tr;
  var tr = tripOf(), out = [], K = L.trip;
  if (tr.sefer) out.push({ l: K.sefer, v: tr.sefer });
  if (tr.plaka) out.push({ l: K.plaka, v: tr.plaka });
  if (tr.dplaka) out.push({ l: K.dplaka, v: tr.dplaka });
  if (tr.surucu || tr.tel) out.push({ l: K.surucu, v: [tr.surucu, tr.tel].filter(Boolean).join(', ') });
  if (tr.karne) out.push({ l: K.karne, v: tr.karne });
  if (tr.muhur) out.push({ l: K.muhur, v: tr.muhur });
  return out;
}
// Malın özel talimatları (rapor dilinde; kullanıcının notu olduğu gibi)
function itemRules(it, L) {
  var R = L.rules, a = [];
  if (it.kind === 'koli' && !it.yan) a.push(R.yan);
  if (it.kind === 'koli' && !it.ters) a.push(R.ters);
  if (it.ustYok) a.push(Math.floor(num(it.kat)) > 1 ? R.ustYokKat(Math.floor(num(it.kat))) : R.ustYok);
  if (num(it.ustKg) > 0) a.push(R.ustKg(L.f.n0(num(it.ustKg))));
  if (it.zemin && E.dokme(it)) a.push(R.zeminR); else if (it.zemin && it.kind !== 'diger' && it.kind !== 'ozel' && it.kind !== 'demir') a.push(R.zemin);
  if (it.shape === 'silindir') a.push(R.round);
  if (it.kind === 'ozel') a.push(R.special);
  if (it.adrCls || it.adrUn) a.push(R.adr(it.adrUn, it.adrCls));
  if (it.note) a.push(it.note);
  return a;
}
// lang: 'tr' | 'en' | 'ru' · photos: [{ img, cap }] (yükleme fotoğrafları, rapora eklenecekse)
function reportData(logo, lang, photos) {
  var L = LANG[lang] || LANG.tr, f = L.f, m = ST.model, an = ST.an, T = truckIn(m), t = m.truck, sh = shadeMap('durak'), lp = LIGHT_S.map(hex3), kad = Math.max(0, Math.round(num(t.kademe))), side = !!t.side;
  var tr = tripOf(), F = firmGet(), day = isoTr(tr.tarih) || dateStr(), ld = ldmOf(), lash = lashPlan(), trips = tripRows(L);
  function dirKisa(d) { var a = []; if (d.left) a.push(L.dir.left); if (d.right) a.push(L.dir.right); return a.length ? a.join(' ') : (d.rear ? L.dir.rear : L.dir.top); }
  var blocks = ST.plan.blocks.map(function (b) { var c = clone(b); c.color = hexOf(col3(b, sh, lp)); c.rnd = rodAxis(b); return c; });
  // Firma bandı ve sefer satırı başlığı uzatır: 3B görüntü o kadar alçalır, durak tablosu ilk sayfada kalır
  var sb = sabit3B(0, true), h3 = Math.max(214, 292 - ((logo || F.name || F.info) ? 66 : 0) - (trips.length ? (trips.length > 4 ? 39 : 20) : 0) - (sb ? 24 : 0)), img = null;
  try {
    var pal = clone(REP_PAL); pal.font = L.fd || Report.FD;
    img = Viewer3D.snapshot({ L: T.L, W: T.W, H: T.H, kp: T.kp || 160, ax: T.ax || Math.round(T.L * 0.68) }, ST.plan.blocks.map(function (b) {
      var it = itemOf(b.item);
      return { id: b.id, x: b.x, y: b.y, z: b.z, dx: b.dx, dy: b.dy, dz: b.dz, nx: b.nx, ny: b.ny, nz: b.nz, rnd: rodAxis(b), rl: b.rl || null, D: b.rl ? b.uy : 0, tur: doku(b, it), col: col3(b, sh, lp), st: 0, label: b.step, key: b.item, lines: labelLines(it, gor().f.qty ? b.n : 0, L) };
    }), pal, 714, h3, 2, L.tags, gor().names, sb);
  } catch (e) { img = null; }
  var over = an.payloadMax !== null && an.payloadMax > 0 && an.kg > an.payloadMax + 0.5;
  var notes = [];
  m.items.forEach(function (it) { var a = itemRules(it, L); if (a.length) notes.push([itemName(it, L)].concat(itemIds(it)).join(', ') + ' (' + itemSpec(it, L) + '): ' + a.join(', ')); });
  var lashRows = [];
  if (lash.on) ST.plan.blocks.forEach(function (b) {
    var q = lash.by[b.id], it = itemOf(b.item), s = it && stopOf(it.stop);
    if (q && q.n > 0) lashRows.push(L.lashRow(b.step, stopLabel(s, L), q.n, q.dirs.map(function (d) { return L.lashDirs[d]; })));
  });
  var used = an.usedLen + T.offX, isler = {};
  sabitIs().forEach(function (r) {   // adımın önünde ve ardında yapılacak sabitleme işi, adım satırının üstüne ve altına yazılır
    var q = isler[r.step] = isler[r.step] || { once: [], sonra: [] }, y = sabitYaz(r, L);
    q[r.once ? 'once' : 'sonra'].push({ renk: SABIT_RENK[r.tur], bas: r.once ? L.sab.once(r.step) : L.sab.sonra(r.step), t: f.n0(r.n) + ' × ' + y.t + ': ' + y.d });
  });
  return {
    T: L.T, fd: L.fd, fb: L.fb,
    name: m.name || 'Plan', date: day, truckLine: L.truckNames[t.name] || t.name || 'Dorse',
    firm: { name: F.name, info: F.info, img: logo || null }, trip: trips, driver: tr.surucu,
    metaLine: [m.name || 'Plan', tr.sefer ? L.tripWord + ' ' + tr.sefer : '', tr.plaka].filter(Boolean).join(', '), truckSub: L.sub(m.stops.length, ST.plan.blocks.length, f.n0(an.n)), truck: T, blocks: blocks, img3d: img, img3dH: h3,
    sabit: sb, renk: SABIT_RENK, sabitSay: sabitSay().map(function (q) { return { renk: SABIT_RENK[q[0]], t: L.al.sabitAd(q[0], q[1]) }; }),
    facts: [
      { l: L.facts.size, v: f.mt(T.L0) + ' × ' + f.mt(T.W0) + ' × ' + f.mt(T.H0) + ' ' + L.mU, s: T.gaps ? L.facts.usable(f.mt(T.L) + ' × ' + f.mt(T.W) + ' × ' + f.mt(T.H)) : kad ? L.facts.roof(kad) : L.facts.noRoof },
      { l: L.facts.vol, v: f.m3(an.vol) + ' / ' + f.m3(an.truckVol) + ' ' + L.m3U, s: L.facts.full(Math.round(an.fill * 100), f.m3(Math.max(0, an.truckVol - an.vol))) },
      { l: L.facts.wt, v: f.n0(an.kg) + ' ' + L.kgU, s: an.payloadMax ? L.facts.limit(f.n0(an.payloadMax)) : L.facts.noLimit, bad: over },
      { l: L.facts.len, v: f.mt(used) + ' ' + L.mU, s: L.facts.rear(f.mt(Math.max(0, T.L0 - used))) }
    ],
    stops: m.stops.map(function (s, i) {
      var st = an.stops[i];
      return { order: i + 1, name: stopLabel(s, L), code: s.code, color: LIGHT_S[(s.c || 0) % 8], dark: (s.c || 0) % 8 === 3, n: f.n0(st.n), vol: f.m3(st.vol), kg: f.n0(st.kg), ldm: st.n ? f.n2(ld.stop[s.id] || 0) : '', pos: st.n ? f.cm(st.x0 + T.offX) + '–' + f.cm(st.x1 + T.offX) : '—' };
    }),
    steps: ST.plan.blocks.map(function (b) {
      var it = itemOf(b.item), s = it && stopOf(it.stop);
      return {
        step: b.step, order: stopOrder(it && it.stop), color: LIGHT_S[((s && s.c) || 0) % 8], dark: ((s && s.c) || 0) % 8 === 3, stop: stopLabel(s, L), code: s ? s.code : '',
        name: itemName(it, L), ids: itemIds(it).join(', '), spec: it ? itemSpec(it, L) : '', n: f.n0(b.n), unit: unitOf(it, L), vol: f.m3(blockVol(b)) + ' ' + L.m3U, kg: blockKg(b) > 0 ? f.n0(blockKg(b)) + ' ' + L.kgU : '', diz: dizilis(b, L),
        once: (isler[b.step] || {}).once || [], sonra: (isler[b.step] || {}).sonra || [],
        durus: durus(b, it, L) + (b.rl ? '' : ', ' + f.cm(b.ox || b.ux) + ' × ' + f.cm(b.oy || b.uy) + ' × ' + f.cm(b.oz || b.uz) + (b.sq ? L.sq : '')), posX: posX(b, L), posYZ: konumKisa(b, L), dir: side ? dirKisa(loadDirs(b)) : ''
      };
    }),
    unplaced: ST.plan.unplaced.map(function (u) { var it = itemOf(u.item); return it ? L.unpl([itemName(it, L)].concat(itemIds(it)).join(', '), itemSpec(it, L), f.n0(u.qty), unitOf(it, L), f.m3(u.qty * unitVol(it)), stopLabel(stopOf(it.stop), L)) : ''; }).filter(Boolean),
    total: { n: f.n0(an.n), vol: f.m3(an.vol), kg: f.n0(an.kg), ldm: f.n2(ld.total) },
    notes: notes, alerts: buildAlerts(L), side: side,
    lash: lashRows.length ? [L.lashNote(f.n0(lash.stf), f.n2(lash.mu))].concat(lashRows) : [],
    photos: photos || []
  };
}
var REP_OPEN = false;   // "Rapor bilgileri" bölümü açık mı (pencere yeniden açılınca hatırlanır)
function repSum() {
  var t = tripOf(), f = firmGet(), a = [];
  if (t.sefer) a.push('Sefer ' + t.sefer);
  if (t.plaka) a.push(t.plaka);
  if (t.surucu) a.push(t.surucu);
  if (f.name) a.push(f.name);
  return a.length ? a.join(', ') : 'sefer no, plaka, sürücü, firma adı ve logo ekleyin';
}
function logoHtml() {
  var f = firmGet();
  return (f.logo ? '<img src="' + f.logo + '" alt="Firma logosu">' : '') + '<button type="button" class="btn sm" data-act="logoPick">' + ic('image') + (f.logo ? 'Logoyu değiştir' : 'Logo seç') + '</button>' +
    (f.logo ? '<button type="button" class="btn sm ghost" data-act="logoDel">Kaldır</button>' : '');
}
function repFormHtml() {
  var t = tripOf(), f = firmGet();
  function fld(k, label, ph, extra) {
    return '<div class="fld"><label for="rp-' + k + '">' + label + '</label><input class="in" id="rp-' + k + '" data-trip="' + k + '" value="' + esc(t[k]) + '"' + (ph ? ' placeholder="' + esc(ph) + '"' : '') +
      ' maxlength="' + TRIP_F[k] + '" autocomplete="off"' + (extra || '') + '></div>';
  }
  function ffld(k, label, ph, max) {
    return '<div class="fld"><label for="rf-' + k + '">' + label + '</label><input class="in" id="rf-' + k + '" data-firm="' + k + '" value="' + esc(f[k]) + '" placeholder="' + esc(ph) + '" maxlength="' + max + '" autocomplete="off"></div>';
  }
  function nfld(k, label, unit) { return '<div class="fld"><label for="rf-' + k + '">' + label + '</label>' + numIn('rf-' + k, 'data-firm="' + k + '"', f[k], unit) + '</div>'; }
  var lang = repLang(), nF = FOTO.list.length;
  return '<div class="fld"><span class="lb">Rapor dili</span><div class="seg full" role="group" aria-label="Rapor dili">' +
    ['tr', 'en', 'ru'].map(function (c) { return '<button type="button" data-act="repLang" data-k="' + c + '" aria-pressed="' + (lang === c) + '">' + LANG[c].name + '</button>'; }).join('') +
    '</div><div class="hint">Programın yazdığı her şey seçilen dile çevrilir; mal ve durak adları sizin yazdığınız gibi kalır.</div></div>' +
    '<div class="chips">' + chipBtn('repNames', '', gor().names, 'Resimde mal adları') + (nF ? chipBtn('repFoto', '', REP_FOTO, 'Yükleme fotoğrafları', nF + ' fotoğraf') : '') + '</div>' +
    '<details class="fold" id="repMore"' + (REP_OPEN ? ' open' : '') + '><summary>' + ic('right') + '<span>Rapor bilgileri <span class="rep-sum" id="repSum">' + esc(repSum()) + '</span></span></summary><div class="fold-b rep-f">' +
    '<div class="g2">' + fld('sefer', 'Sefer / iş no', 'Örn. 2026-114') + fld('tarih', 'Yükleme tarihi', '', ' type="date"') + '</div>' +
    '<div class="g2">' + fld('plaka', 'Çekici plakası', 'Örn. 34 ABC 123', ' autocapitalize="characters"') + fld('dplaka', 'Dorse plakası', 'Örn. 34 XYZ 45', ' autocapitalize="characters"') + '</div>' +
    '<div class="g2">' + fld('surucu', 'Sürücü', 'Ad soyad') + fld('tel', 'Sürücü telefonu', 'Örn. 0532 000 00 00', ' type="tel" inputmode="tel"') + '</div>' +
    '<div class="g2">' + fld('karne', 'TIR karnesi no', 'Örn. XC12345678', ' autocapitalize="characters"') + fld('muhur', 'Mühür no', 'Birden çoksa aralarına virgül') + '</div>' +
    '<span class="h-sub">Firma bilgisi (bu cihazdaki her raporda çıkar)</span>' +
    '<div class="g2">' + ffld('name', 'Firma adı', 'Örn. Örnek Lojistik', 60) + ffld('info', 'Adres / telefon', 'Örn. İstanbul, 0212 000 00 00', 120) + '</div>' +
    '<div class="fld"><span class="lb">Logo</span><div class="logo-p" id="logoP">' + logoHtml() + '</div></div>' +
    '<span class="h-sub">Ücretlendirme katsayıları</span>' +
    '<div class="g2">' + nfld('ldmKg', '1 ldm kaç kg sayılır', 'kg') + nfld('m3Kg', '1 m³ kaç kg sayılır', 'kg') + '</div>' +
    '<p class="help">Özet bölümündeki durak tablosunda ve Excel\'de "ücretli kg" bu katsayılarla hesaplanır: gerçek ağırlık, ldm karşılığı ve hacim karşılığından büyük olanı. Taşıyıcıya göre değişir (karayolunda 1 m³ çoğunlukla 333 kg sayılır); kendi tarifenizi yazın.</p>' +
    '<p class="help">Sefer ve araç bilgisi bu plana kaydedilir, yeni planda boş gelir. Firma bilgisi bu cihazda kalır ve yedek dosyasına da girer.</p>' +
    '</div></details>' +
    '<details class="fold" id="labFold"><summary>' + ic('right') + 'Durak etiketleri (mallara yapıştırmak için)</summary><div class="fold-b">' +
    '<p class="help">Her durak için büyük numaralı, durağın renginde etiket; A4 sayfaya iki etiket gelir. Yükleyen de indiren de hangi malın hangi durağa ait olduğunu uzaktan görür. Etiket raporla aynı dilde çıkar.</p>' +
    '<div class="fld"><span class="lb">Her duraktan kaç etiket</span><div class="seg" role="group" aria-label="Etiket sayısı">' +
    [1, 2, 4, 8].map(function (n) { return '<button type="button" data-act="labN" data-k="' + n + '" aria-pressed="' + (LAB.n === n) + '">' + n + '</button>'; }).join('') + '</div></div>' +
    '<div class="row"><button type="button" class="btn sm" data-act="labPdf">' + ic('download') + 'Etiket PDF</button>' + (canPrintHere() ? '<button type="button" class="btn sm" data-act="labPrint">' + ic('print') + 'Etiketleri yazdır</button>' : '') + '</div></div></details>';
}
var REP_FOTO = true, LAB = { n: 2 };
function repLang() { var v = Store.pref('repLang'); return LANG[v] ? v : 'tr'; }
function openReport() {
  if (busyNote()) return;
  if (!ST.plan.blocks.length) { toast('Önce yük ekleyin.'); return; }
  var canPrint = canPrintHere();
  openModal(dlg('Yükleme planı raporu', '<div id="repForm" class="rep-f">' + repFormHtml() + '</div><p class="help" id="repMsg">Rapor hazırlanıyor…</p><div class="pages" id="repPages"></div>',
    '<button class="btn primary rf" data-act="repPdf" id="repBtn" disabled>' + ic('download') + 'PDF indir</button>' +
    '<button class="btn rf" data-act="repXlsx" id="repXls">' + ic('table') + 'Excel</button>' +
    (canPrint ? '<button class="btn rf" data-act="repPrint" id="repPrn" disabled>' + ic('print') + 'Yazdır</button>' : ''), true), { light: true, kind: 'rep' });
  REP = { jpgs: null, t: 0, cur: null };
  repBuild();
}
// Yükleme fotoğraflarını rapora çizilecek resimlere çevirir: [{ img, cap }]
function repPhotos(L) {
  if (!REP_FOTO || !FOTO.list.length) return Promise.resolve([]);
  return Promise.all(FOTO.list.map(function (p) {
    return new Promise(function (res) {
      var u = URL.createObjectURL(p.blob), im = new Image();
      im.onload = function () { res({ img: im, cap: L.photoCap(p.step, dateStr(p.time) + ' ' + new Date(p.time).toTimeString().slice(0, 5)), u: u }); };
      im.onerror = function () { URL.revokeObjectURL(u); res(null); };
      im.src = u;
    });
  })).then(function (a) { return a.filter(Boolean); });
}
function repButtons(on) { ['repBtn', 'repPrn'].forEach(function (id) { var b = $(id); if (b) b.disabled = !on; }); }
// Bilgi alanı değişti: sayfalar eskidi, kısa bir beklemeden sonra yeniden çizilir (yazarken her harfte değil)
function repSoon() {
  if (!REP) return;
  REP.jpgs = null; REP.cur = null; repButtons(false);
  var m = $('repMsg'); if (m) m.textContent = 'Rapor güncelleniyor…';
  var s = $('repSum'); if (s) s.textContent = repSum();
  clearTimeout(REP.t); REP.t = setTimeout(repBuild, 450);
}
// Rapor sayfalarını çizer. Yazı tipleri ve logo hazır olunca başlar; araya yeni bir değişiklik girerse eski çizim bırakılır.
function repBuild() {
  if (!REP) return;
  var token = {}, rep = REP;
  rep.cur = token; rep.jpgs = null; repButtons(false);
  function live() { return REP === rep && rep.cur === token && $('repPages'); }
  function go() {
    if (!live()) return;
    var lang = repLang();
    Promise.all([logoImg(), repPhotos(LANG[lang])]).then(function (r) {
      var logo = r[0], ph = r[1];
      if (!live()) { ph.forEach(function (p) { URL.revokeObjectURL(p.u); }); return; }
      try {
        var pages = Report.build(reportData(logo, lang, ph));
        ph.forEach(function (p) { URL.revokeObjectURL(p.u); });
        rep.jpgs = pages.map(function (c) { return Report.jpeg(c, 0.9); });
        rep.name = 'yukleme-plani-' + slug(ST.model.name) + '-' + dateStr().split('.').reverse().join('-') + '.pdf';
        $('repPages').innerHTML = rep.jpgs.map(function (j, i) { return '<img src="' + j.url + '" alt="Rapor sayfa ' + (i + 1) + '" width="' + j.w + '" height="' + j.h + '">'; }).join('');
        $('repMsg').textContent = rep.jpgs.length + ' sayfa. PDF\'i indirip yükleme ekibine gönderebilir, yazdırabilir ya da Excel olarak alabilirsiniz.';
        repButtons(true);
        var c = window.claude;
        if (c && typeof c.use === 'function') c.use('downloads').then(function (d) {
          if (d || !live()) return;
          ['repBtn', 'repXls'].forEach(function (id) { var b = $(id); if (b) b.hidden = true; });
          $('repMsg').textContent = rep.jpgs.length + ' sayfa. Bu görünümde dosya indirilemiyor: sayfa görsellerine uzun basıp kaydedin ya da paylaşın.';
        }, function () {});
      } catch (e) { $('repMsg').textContent = 'Rapor hazırlanamadı. Sayfayı yenileyip tekrar deneyin.'; }
    });
  }
  var waited = false, start = function () { if (waited) return; waited = true; setTimeout(go, 40); };
  // Raporda kullanılan bütün yazı tipi kalınlıkları önceden yüklenir; yüklenmemiş kalınlık canvas'ta başka yazı tipiyle çıkar.
  try { Promise.all([document.fonts.load('700 20px "Barlow Condensed"'), document.fonts.load('600 11px "Barlow Condensed"'), document.fonts.load('600 14px Barlow'), document.fonts.load('500 12px Barlow'), document.fonts.load('400 14px Barlow'), document.fonts.load('700 15px Barlow')]).then(start, start); } catch (e) { start(); }
  setTimeout(start, 1800);
}
// Yazdır: yalnızca verilen sayfa görselleri basılır (rapor ya da etiket), her biri tam A4 sayfa. Basım bitince normale döner.
function printPages(urls) {
  if (!urls || !urls.length) return;
  printDone();
  var box = document.createElement('div'), st = document.createElement('style');
  box.id = 'prn';
  box.innerHTML = urls.map(function (u) { return '<img src="' + u + '" alt="">'; }).join('');
  document.body.appendChild(box);
  st.id = 'printPage'; st.textContent = '@page{size:A4 portrait;margin:0}'; document.head.appendChild(st);
  var imgs = Array.prototype.slice.call(box.querySelectorAll('img'));
  Promise.all(imgs.map(function (i) { return i.decode ? i.decode().catch(function () {}) : Promise.resolve(); })).then(function () {
    document.documentElement.classList.add('printing');
    window.addEventListener('afterprint', printDone);
    try { window.print(); } catch (e) { printDone(); toast('Bu görünümde yazdırılamıyor: PDF indirip yazdırın.', 5000); }
  });
}
function repPrint() { if (REP && REP.jpgs) printPages(REP.jpgs.map(function (j) { return j.url; })); }
// Claude'da yayınlanan sayfada (window.claude var) yazdırma penceresi açılamaz: orada Yazdır düğmesi gösterilmez, PDF indirip yazdırılır.
function canPrintHere() { return typeof window.print === 'function' && !window.claude; }
function printDone() {
  document.documentElement.classList.remove('printing');
  var st = $('printPage'); if (st && st.parentNode) st.parentNode.removeChild(st);
  var box = $('prn'); if (box && box.parentNode) box.parentNode.removeChild(box);
  window.removeEventListener('afterprint', printDone);
}

/* ---------- durak etiketleri ---------- */
function labelData(lang) {
  var L = LANG[lang] || LANG.tr, f = L.f, an = ST.an, tr = tripOf(), items = [];
  ST.model.stops.forEach(function (s, i) {
    var st = an && an.stops[i];
    if (!st || !st.n) return;
    var firms = [];
    ST.model.items.forEach(function (it) { if (it.stop === s.id) { var id = itemIds(it), nm = itemName(it, L) + (id.length ? ' (' + id.join(', ') + ')' : ''); if (firms.indexOf(nm) < 0) firms.push(nm); } });
    for (var c = 0; c < LAB.n; c++) items.push({ order: i + 1, name: stopLabel(s, L), code: s.code, color: LIGHT_S[(s.c || 0) % 8], dark: (s.c || 0) % 8 === 3, firms: firms.join(', '), info: L.labelInfo(f.n0(st.n), f.m3(st.vol), st.kg > 0 ? f.n0(st.kg) : '') });
  });
  return { items: items, meta: [ST.model.name || 'Plan', tr.sefer ? L.tripWord + ' ' + tr.sefer : '', tr.plaka, isoTr(tr.tarih) || dateStr()].filter(Boolean).join(', '), fd: L.fd, fb: L.fb };
}
// Etiket sayfaları (JPEG); yazı tipleri yüklenince çizilir
function labelPages() {
  var fonts;
  try { fonts = Promise.all([document.fonts.load('700 60px "Barlow Condensed"'), document.fonts.load('600 28px Barlow'), document.fonts.load('500 19px Barlow')]); } catch (e) { fonts = Promise.resolve(); }
  return fonts.catch(function () {}).then(function () {
    var D = labelData(repLang());
    if (!D.items.length) return [];
    return Report.labels(D).map(function (c) { return Report.jpeg(c, 0.9); });
  });
}

