/* ---------- Excel'e aktarma ---------- */
function r1(v) { return Math.round((v || 0) * 10) / 10; }
function r3(v) { return Math.round((v || 0) * 1000) / 1000; }
// Bir sayfa: satırlar, sütun genişlikleri (karakter), sayı biçimleri { sütun: '0.000' }, süzgeç (başlık satırında)
function xSheet(X, rows, widths, fmts, filter) {
  var ws = X.utils.aoa_to_sheet(rows), c, r;
  ws['!cols'] = widths.map(function (w) { return { wch: w }; });
  if (fmts) for (r = 1; r < rows.length; r++) for (c in fmts) { var cell = ws[X.utils.encode_cell({ r: r, c: +c })]; if (cell && cell.t === 'n') cell.z = fmts[c]; }
  if (filter && rows.length > 1) ws['!autofilter'] = { ref: X.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: rows.length - 1, c: rows[0].length - 1 } }) };
  return ws;
}
function exportXlsx() {
  var m = ST.model, an = ST.an;
  if (!m.items.length) { toast('Önce yük ekleyin.'); return; }
  toast('Excel dosyası hazırlanıyor…');
  loadXlsx().then(function () {
    var X = window.XLSX, wb = X.utils.book_new(), T = truckIn(m), tr = tripOf(), F = firmGet(), side = !!m.truck.side, un = {}, ld = ldmOf(), lp = lashPlan();
    ST.plan.unplaced.forEach(function (u) { un[u.item] = u.qty; });
    // 1) Yükleme adımları (yerler ön duvardan ve sol duvardan, pay dahil)
    var steps = [['Adım', 'Sıra', 'Durak', 'Durak kodu', 'Mal kodu', 'Mal adı', 'Firma', 'Tür', 'Boy (cm)', 'En (cm)', 'Yükseklik (cm)', 'Adet', 'Birim', 'm³', 'Kg', 'Diziliş', 'Duruş', 'Kabinden başlangıç (cm)', 'Kabinden bitiş (cm)', 'Soldan (cm)', 'Zeminden (cm)', 'Yer tarifi']
      .concat(side ? ['Yükleme yönü'] : [], ['Kayış (tahmini)', 'ADR', 'Yüklendi', 'Not'])];
    ST.plan.blocks.forEach(function (b) {
      var it = itemOf(b.item), s = it && stopOf(it.stop), k = konum(b), q = lp.on ? lp.by[b.id] : null;
      steps.push([b.step, stopOrder(it && it.stop), stopLabel(s), s ? s.code : '', it ? it.code : '', it ? it.name : '', it ? it.firm : '', it ? turAdi(it) : '', it ? r1(num(it.l)) : '', it ? r1(num(it.w)) : '', it ? r1(num(it.h)) : '',
        b.n, unitOf(it), r3(blockVol(b) / 1e6), r1(blockKg(b)), dizilis(b), durus(b, it) + ', ' + (b.rl ? durusOlcu(b) : cm(b.ox || b.ux) + ' × ' + cm(b.oy || b.uy) + ' × ' + cm(b.oz || b.uz) + (b.sq ? ' sıkışık' : '')),
        r1(b.x + T.offX), r1(b.x + b.dx + T.offX), r1(b.y + T.offY), r1(b.z), k.y + ', ' + k.z]
        .concat(side ? [dirText(loadDirs(b))] : [], [q ? (q.up ? 'alttakiyle birlikte' : q.n) : '', it && (it.adrCls || it.adrUn) ? LANG.tr.rules.adr(it.adrUn, it.adrCls) : '', ST.plan.done[b.id] ? 'Evet' : '', it ? it.note : '']));
    });
    X.utils.book_append_sheet(wb, xSheet(X, steps, [6, 5, 16, 11, 14, 22, 20, 8, 8, 8, 10, 7, 7, 8, 9, 26, 28, 12, 12, 9, 10, 34].concat(side ? [18] : [], [12, 22, 9, 24]), { 13: '0.000', 14: '#,##0.0' }, true), 'Yükleme adımları');
    // 2) Yük listesi: başlıkları bu programın Excel'den aktarmasıyla birebir eşleşir, dosya geri aktarılabilir
    // geri aktarılabilen sütunlar önde (aktarma en çok 20 sütun okur), yalnızca bilgi veren sütunlar sonda
    var cikVar = m.items.some(function (it) { return num(it.cik) > 0; }), ek = cikVar ? 1 : 0;   // ucu çıkıntılı demir varsa çıkıntı sütunu da yazılır
    var items = [['Sıra', 'Durak', 'Durak kodu', 'Mal kodu', 'Mal adı', 'Firma', 'Tür', 'Boy', 'En', 'Yükseklik', 'Adet', 'Kg', 'Şişme payı', 'Not', 'ADR sınıfı', 'UN no'].concat(cikVar ? ['Çıkıntı'] : [], ['Toplam kg', 'm³', 'ldm', 'Ücretli kg', 'Yüklenen', 'Sığmayan', 'Kurallar'])];
    m.stops.forEach(function (s, i) {
      m.items.filter(function (it) { return it.stop === s.id; }).forEach(function (it) {
        var q = Math.max(0, Math.floor(num(it.qty))), l = ld.item[it.id] || 0;
        items.push([i + 1, stopLabel(s), s.code || '', it.code || '', it.name || '', it.firm || '', turAdi(it), r1(num(it.l)), r1(num(it.w)), r1(num(it.h)), q, r3(num(it.kg)), r1(num(it.pay)), it.note || '',
          it.adrCls || '', it.adrUn || ''].concat(cikVar ? [num(it.cik) > 0 ? r1(num(it.cik)) : ''] : [], [r1(q * num(it.kg)), r3(itemVol(it) / 1e6), ST.plan.stale ? '' : Math.round(l * 100) / 100, ST.plan.stale ? '' : Math.round(chargeKg(q * num(it.kg), l, itemVol(it))),
          ST.plan.stale ? '' : placedOf(it.id), ST.plan.stale ? '' : (un[it.id] || 0), itemNotes(it).join(', ')]));
      });
    });
    var bic = { 11: '#,##0.###' };
    ['#,##0.0', '0.000', '0.00', '#,##0'].forEach(function (z, i) { bic[16 + ek + i] = z; });
    X.utils.book_append_sheet(wb, xSheet(X, items, [5, 16, 11, 14, 22, 20, 12, 7, 7, 10, 7, 8, 10, 24, 10, 8].concat(cikVar ? [8] : [], [10, 8, 7, 11, 9, 9, 40]), bic, true), 'Yük listesi');
    // 3) Duraklar
    var gap = {}, stops = [['Sıra', 'Durak', 'Durak kodu', 'Parça', 'm³', 'Kg', 'ldm', 'Ücretli kg', 'Kabinden başlangıç (cm)', 'Kabinden bitiş (cm)', 'İnince arkada boş (m)']];
    an.gaps.forEach(function (g) { gap[g.order] = g.gap; });
    m.stops.forEach(function (s, i) {
      var st = an.stops[i], l = ld.stop[s.id] || 0;
      stops.push([i + 1, stopLabel(s), s.code || '', st.n, r3(st.vol / 1e6), r1(st.kg), Math.round(l * 100) / 100, Math.round(chargeKg(st.kg, l, st.vol)), st.n ? r1(st.x0 + T.offX) : '', st.n ? r1(st.x1 + T.offX) : '', gap[i + 1] !== undefined ? Math.round(gap[i + 1]) / 100 : '']);
    });
    X.utils.book_append_sheet(wb, xSheet(X, stops, [5, 18, 10, 8, 9, 10, 7, 11, 12, 12, 12], { 4: '0.000', 5: '#,##0.0', 6: '0.00', 7: '#,##0', 10: '0.00' }, false), 'Duraklar');
    // 4) Sabitleme: direk, gırgır, ştanga, takoz yerleri, iş sırasına göre
    var sb = sabitIs();
    if (sb.length) {
      var AD = { direk: 'Direk', girgir: 'Gırgır', stanga: 'Ştanga', takoz: 'Takoz', altlik: 'Altlık' };
      X.utils.book_append_sheet(wb, xSheet(X, [['Adım', 'Ne zaman', 'Ne', 'Kaç tane', 'Mal', 'Kabinden (cm)', 'Nasıl']].concat(sb.map(function (r) {
        var y = sabitYaz(r), b = blockByStep(r.step);
        return [r.step, r.once ? 'yüklemeden önce' : 'yükleyince', AD[r.tur], r.n, b ? itemName(itemOf(b.item)) : '', r.x.map(cm).join(', '), y.t + ': ' + y.d];
      })), [6, 16, 9, 9, 24, 34, 90], null, true), 'Sabitleme');
    }
    // 5) Özet
    var sum = [['Bilgi', 'Değer'], ['Plan', m.name || 'Plan'], ['Yükleme tarihi', isoTr(tr.tarih) || dateStr()]];
    if (F.name) sum.push(['Firma', F.name + (F.info ? ', ' + F.info : '')]);
    [['Sefer / iş no', tr.sefer], ['Çekici plakası', tr.plaka], ['Dorse plakası', tr.dplaka], ['Sürücü', tr.surucu], ['Sürücü telefonu', tr.tel], ['TIR karnesi no', tr.karne], ['Mühür no', tr.muhur]].forEach(function (a) { if (a[1]) sum.push(a); });
    sum.push(['Dorse', (m.truck.name || 'Dorse') + ', ' + mt(T.L0) + ' × ' + mt(T.W0) + ' × ' + mt(T.H0) + ' m' + (T.gaps ? ' (kullanılabilir ' + mt(T.L) + ' × ' + mt(T.W) + ' × ' + mt(T.H) + ' m)' : '')], ['Parça', an.n], ['Yüklenen hacim (m³)', r3(an.vol / 1e6)], ['Dorse hacmi (m³)', r3(an.truckVol / 1e6)],
      ['Doluluk (%)', Math.round(an.fill * 100)], ['Ağırlık (kg)', r1(an.kg)], ['Yük limiti (kg)', an.payloadMax ? r1(an.payloadMax) : 'girilmedi'], ['Kullanılan boy (m)', Math.round(an.usedLen + T.offX) / 100], ['Toplam ldm', Math.round(ld.total * 100) / 100], ['Sığmayan parça', unplacedTotal()]);
    if (lp.on && ST.plan.blocks.length) sum.push(['Yük bağlama (tahmini)', lp.total + ' kayış, STF ' + n0(lp.stf) + ' daN, sürtünme ' + NF2.format(lp.mu)]);
    if (ST.plan.stale) sum.push(['Not', 'Plan yük listesinin ya da dorsenin eski hâline göre. Programda "Yeniden hesapla" deyin.']);
    sum.push(['', ''], ['Uyarılar', '']);
    buildAlerts().forEach(function (a) { sum.push([a.lvl === 'bad' ? 'Sorun' : a.lvl === 'warn' ? 'Dikkat' : a.lvl === 'good' ? 'Tamam' : 'Bilgi', a.t + (a.d ? ': ' + a.d : '')]); });
    sum.push(['', ''], ['', 'Ağırlık ve aks değerleri tahmindir, kantar yerine geçmez.']);
    X.utils.book_append_sheet(wb, xSheet(X, sum, [22, 90], null, false), 'Özet');
    var buf = X.write(wb, { type: 'array', bookType: 'xlsx', compression: true });
    var name = 'yukleme-plani-' + slug(m.name) + '-' + dateStr().split('.').reverse().join('-') + '.xlsx';
    return saveFile(name, new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })).then(function (r) {
      if (r === 'saved' || r === 'tried') toast('Excel dosyası indirildi: ' + name, 5000);
      else if (r === 'busy') toast('Önceki indirme isteği açık. Onu yanıtlayıp tekrar deneyin.');
      else if (r !== 'declined') toast('Bu görünümde dosya indirilemiyor.', 5000);
    });
  }).catch(function () { toast('Excel dosyası hazırlanamadı. Sayfayı yenileyip tekrar deneyin.', 5000); });
}

/* ---------- logo ---------- */
// Seçilen resim küçültülüp (en çok 480 × 160) bu cihaza kaydedilir; şeffaflık korunur, büyük fotoğraf JPEG'e çevrilir.
function readLogo(file) {
  if (!file) return;
  if (!/^image\//.test(file.type || '') && !/\.(png|jpe?g|gif|webp|svg|bmp)$/i.test(file.name || '')) { toast('Bu dosya bir resim değil.'); return; }
  var url = URL.createObjectURL(file), im = new Image();
  im.onload = function () {
    var w0 = im.naturalWidth || 300, h0 = im.naturalHeight || 100, s = Math.min(1, 480 / w0, 160 / h0);
    var w = Math.max(1, Math.round(w0 * s)), h = Math.max(1, Math.round(h0 * s)), c = document.createElement('canvas'), data = '';
    c.width = w; c.height = h;
    try {
      c.getContext('2d').drawImage(im, 0, 0, w, h);
      data = c.toDataURL('image/png');
      if (data.length > 300000) { var x = c.getContext('2d'); x.globalCompositeOperation = 'destination-over'; x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); data = c.toDataURL('image/jpeg', 0.9); }
    } catch (e) { data = ''; }
    URL.revokeObjectURL(url);
    if (!data || data.length > 400000) { toast('Logo kullanılamadı: resim çok büyük ya da okunamadı.', 5000); return; }
    firmGet().logo = data;
    if (!firmSave()) { toast('Logo kaydedilemedi: cihaz belleği dolu olabilir.', 5000); return; }
    var p = $('logoP'); if (p) p.innerHTML = logoHtml();
    toast('Logo eklendi.'); repSoon();
  };
  im.onerror = function () { URL.revokeObjectURL(url); toast('Resim açılamadı.'); };
  im.src = url;
}
function saveFile(name, blob) {
  function anchor() {
    try {
      var u = URL.createObjectURL(blob), a = document.createElement('a');
      a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(u); }, 5000);
      return 'tried';
    } catch (e) { return 'unavailable'; }
  }
  var c = window.claude;
  if (!c || typeof c.use !== 'function') return Promise.resolve(anchor());
  return c.use('downloads').then(function (d) {
    if (!d) return 'unavailable';
    return d.save({ filename: name, data: blob }).then(function () { return 'saved'; }, function (e) {
      var code = e && e.code;
      return code === 'declined' ? 'declined' : code === 'rate_limited' ? 'busy' : 'unavailable';
    });
  }, function () { return 'unavailable'; });
}

var REASON = {
  disari: 'Dorsenin dışına taşıyor.', sigmaz: 'Bu blok dorseye bu yönde sığmıyor.', tavan: 'Tavana sığmıyor.', carpisma: 'Başka bir malla çakışıyor.',
  destek: 'Altı boş kalıyor. Tam oturacağı bir yere koyun.', kural: 'Bu mal oraya konamaz: altındaki malın üstüne mal konmuyor ya da bu mal başka malın üstüne konmuyor.',
  yasli: 'Zaten dayalı, daha fazla gitmiyor.', 'ustu-dolu': 'Üstünde mal varken çevrilemez.', yok: 'Blok bulunamadı.', tek: 'Bu yönde tek parça var, bölünemez.',
  bos: 'Orada yerinden çıkacak mal yok.', hepsi: 'Bloğun tamamı seçili. Ayırmak için sayıyı azaltın.', olcu: 'Bu kadar parça ayrılamıyor.', kg: 'Ağırlık girilmediği için ortalanamıyor.', yer: 'Kaydıracak yer yok.',
  yigin: 'Rolikler yığın hâlinde kendiliğinden dizilir, elle taşınmaz.', rolik: 'Üstünde ya da orada tıra yüklenmiş rolik var. Önce o adımın "Yüklendi" işaretini kaldırın.'
};
