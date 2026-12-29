/* ---------- Kayıtlar ---------- */
function storeNote() {
  var s = Store.status();
  if (s.state !== 'cloud') return Store.canKeep() ? 'Kayıtlar bu cihazda, tarayıcının belleğinde saklanıyor; tarayıcı verisi silinirse kaybolur. Aşağıdaki Yedek bölümünden ara ara yedek dosyası alın.'
    : 'Bu açılışta tarayıcı kayıt tutmuyor: kayıtlar sayfa kapanınca silinir. Saklamak için Planı gönder ile bağlantıyı kendinize gönderin.';
  if (!s.canWrite) return 'Bu görünümde hesaba kayıt yazılamıyor: kaydettikleriniz yalnızca bu cihazda kalır. Ara ara yedek dosyası alın.';
  // hesaba yazılamayan kayıt: çok büyük plan (256 KB üstü) ya da hesaptaki kayıt yeri dolu
  if (s.err === 'invalid_argument') return 'Bir kayıt hesaba yazılamayacak kadar büyük (çok kalemli plan); o kayıt yalnızca bu cihazda duruyor. Yedek dosyası alın.';
  if (s.err === 'quota_exceeded') return 'Hesaptaki kayıt yeri doldu: yeni kayıtlar yalnızca bu cihazda duruyor. Eski planları dosyaya taşıyıp silin.';
  if (s.slow && !s.loaded) return 'Kayıtlara şu an ulaşılamıyor; bu cihazdaki kopya gösteriliyor. Bağlantı gelince kendiliğinden eşitlenir.';
  if (s.pending) return s.pending + ' kayıt gönderilmeyi bekliyor. Bağlantı gelince hesabınıza yazılır.';
  return 'Kayıtlar hesabınızda saklanıyor: telefonda ve bilgisayarda aynı liste görünür.';
}
// Kayıtlı plan listesi (arama kutusuna göre süzülür; çok plan birikince ilk 40'ı gösterilir)
var KQ = '';
function planSearchText(p) {
  var m = p.model || {}, a = [p.name, p.sum];
  (m.stops || []).forEach(function (s) { a.push(s.name, s.code); });
  (m.items || []).forEach(function (it) { a.push(it.name, it.code, it.firm); });
  if (m.trip) a.push(m.trip.sefer, m.trip.plaka, m.trip.dplaka, m.trip.surucu, m.trip.karne, m.trip.muhur);
  return fold(a.filter(Boolean).join(' '));
}
function planListHtml() {
  var plans = Store.list('plans'), q = fold(KQ), words = q.split(/\s+/).filter(Boolean);
  if (!plans.length) return '<p class="help">Henüz kayıtlı plan yok. Ekranın üstündeki <b>Kaydet</b> düğmesi açık planı buraya ekler.</p>';
  var hit = words.length ? plans.filter(function (p) { var t = planSearchText(p); return words.every(function (w) { return t.indexOf(w) >= 0; }); }) : plans;
  if (!hit.length) return '<p class="help">"' + esc(KQ) + '" ile eşleşen plan yok.</p>';
  return '<ul class="lst">' + hit.slice(0, 40).map(function (p) {
    return '<li><div><div class="t1">' + esc(p.name || 'Plan') + (p.id === ST.model.id ? ' <span class="tag g">Açık</span>' : '') + '</div><div class="t2">' + dateStr(p.updated) + (p.sum ? ', ' + esc(String(p.sum).replace(/ · /g, ', ')) : '') + '</div></div>' +
      '<div class="acts"><button class="btn sm" data-act="openPlan" data-id="' + esc(p.id) + '">Aç</button><button class="ib" data-act="copyPlan" data-id="' + esc(p.id) + '" title="Kopyasını aç (yeni plan olarak)" aria-label="Kopyasını aç">' + ic('copy') + '</button>' +
      '<button class="ib" data-act="delRec" data-col="plans" data-id="' + esc(p.id) + '" title="Sil" aria-label="Sil">' + ic('trash') + '</button></div></li>';
  }).join('') + '</ul>' + (hit.length > 40 ? '<p class="help">' + (hit.length - 40) + ' plan daha var; aramayı daraltın.</p>' : '');
}
// Bu cihazda kayıtların tuttuğu yer (karakter); tarayıcıların çoğu yaklaşık 5 milyon karaktere izin verir. Sınır aynı adresteki öbür uygulamalarla ortaktır: hepsi sayılır.
var STORE_CAP = 5e6;
// Son yedekten bu yana geçen takvim günü: dün akşam alınan yedek bu sabah "bugün alındı" görünmesin. Hiç alınmadıysa -1
function bkDays(t) {
  if (!(t > 0)) return -1;
  function gun(x) { var d = new Date(x); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()); }
  return Math.max(0, Math.round((gun(Date.now()) - gun(t)) / 864e5));
}
function storeUse() {
  var n = 0;
  try { for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (k) n += k.length + (localStorage.getItem(k) || '').length; } } catch (e) {}
  return n;
}
function kayitHtml() {
  var plans = Store.list('plans'), tpls = Store.list('templates'), trucks = Store.list('trucks'), th = themePref(), TH = [['auto', 'Otomatik'], ['light', 'Açık'], ['dark', 'Koyu']];
  var h = '<div class="row"><button class="btn primary" data-act="newPlan">' + ic('plus') + 'Yeni plan</button><button class="btn" data-act="sharePlan">' + ic('upload') + 'Planı gönder</button></div>';
  h += '<div class="stack"><h3 class="h-sub">Kayıtlı planlar</h3>' + (plans.length > 3 ? '<div class="fld"><label for="kSearch" class="sr">Planlarda ara</label><input class="in" id="kSearch" type="search" value="' + esc(KQ) + '" placeholder="Ara: plan, durak, mal, kod, firma, plaka" autocomplete="off"></div>' : '') +
    '<div id="kPlans">' + planListHtml() + '</div><p class="help">' + esc(storeNote()) + '</p></div>';
  var days = bkDays(num(Store.pref('bkLast'))), use = storeUse(), pct = Math.round(use / STORE_CAP * 100);
  h += '<div>' + foldBox('kMal', 'Kayıtlı mallar', tpls.length || 'yok', '<p class="help">Kodu yazılan her mal ölçüleriyle birlikte buraya kaydedilir. Aynı kodu bir daha yazınca ya da okutunca ölçüler kendiliğinden gelir.</p><div class="row"><button class="btn sm" data-act="goodsBook">Kayıtlı malları aç</button></div>');
  h += foldBox('kDor', 'Dorse tipleri', trucks.length || 'yok', trucks.length ? '<ul class="lst">' + trucks.map(function (t) {
    return '<li><div><div class="t1">' + esc(t.name) + '</div><div class="t2">' + mt(t.L) + ' × ' + mt(t.W) + ' × ' + mt(t.H) + ' m, ' + n0(num(t.gross)) + ' kg</div></div>' +
      '<div class="acts"><button class="btn sm" data-act="useTruck" data-id="' + esc(t.id) + '">Kullan</button><button class="ib" data-act="delRec" data-col="trucks" data-id="' + esc(t.id) + '" title="Sil" aria-label="Sil">' + ic('trash') + '</button></div></li>';
  }).join('') + '</ul>' : '<p class="help">Araç ölçülerini <b>Dorse</b> bölümünden kaydedebilirsiniz.</p>');
  h += foldBox('kYed', 'Yedek', days < 0 ? 'alınmadı' : days === 0 ? 'bugün alındı' : days === 1 ? 'dün alındı' : days + ' gün önce', '<p class="help">Planlar, kayıtlı mallar, dorse tipleri ve firma bilgisi tek dosyaya yazılır. Dosyayı kendinize e-postayla gönderin ya da buluta koyun. Geri yüklerken bu cihazdaki kayıtlar silinmez. Yükleme fotoğrafları yedeğe girmez.</p>' +
    '<div class="row"><button class="btn sm" data-act="backup">' + ic('download') + 'Yedek indir</button><button class="btn sm" data-act="restore">' + ic('upload') + 'Yedeği geri yükle</button></div>');
  h += foldBox('kAkt', 'Kodla aktar', '', '<p class="help">Kayıtlı mallar kodla taşınır. Bağlantı açılamayan yerde plan da kodla gönderilebilir: kodu mesajla yollayın, karşı taraf <b>Gelen kodu aç</b> deyip yapıştırsın.</p>' +
    '<div class="row"><button class="btn sm" data-act="pasteCode">' + ic('download') + 'Gelen kodu aç</button><button class="btn sm" data-act="copyTpls">' + ic('copy') + 'Kayıtlı malların kodu</button><button class="btn sm" data-act="copyCode">' + ic('copy') + 'Açık planın kodu</button></div>');
  // bellek: tarayıcının kayıt yeri sınırlı; dolmaya yaklaşınca eski planlar dosyaya taşınır
  h += foldBox('kBel', 'Bellek', '%' + pct + ' dolu', '<div class="k-use' + (pct >= 70 ? ' w' : '') + '">' + (use < 1e5 ? 'Kayıtlar çok az yer tutuyor.' : 'Kayıtlar yaklaşık ' + NF1.format(use / 1e6) + ' MB yer tutuyor; tarayıcının sınırı yaklaşık 5 MB.') + (pct >= 70 ? ' Sınıra yaklaştı: eski planları dosyaya taşıyın.' : '') + '</div>' +
    '<div class="meter' + (pct >= 85 ? ' bad' : '') + '"><i style="width:' + Math.min(100, pct) + '%"></i></div>' +
    '<div class="row"><button class="btn sm" data-act="archive"' + (plans.length ? '' : ' disabled') + '>' + ic('download') + 'Eski planları dosyaya taşı</button></div>', pct >= 70);
  h += foldBox('kGor', 'Görünüm', TH.filter(function (o) { return o[0] === th; })[0][1].toLocaleLowerCase('tr-TR'), '<div class="fld"><div class="seg full" role="group" aria-label="Görünüm">' +
    TH.map(function (o) { return '<button type="button" data-act="setTheme" data-k="' + o[0] + '" aria-pressed="' + (th === o[0]) + '">' + o[1] + '</button>'; }).join('') + '</div><div class="hint">Otomatik, telefonun ayarına uyar. Açık görünüm güneş altında daha rahat okunur.</div></div>');
  if (!kuruluMu()) h += foldBox('kKur', 'Telefona ekle', '', kurHtml());
  h += '</div>';
  return h;
}

/* ---------- yedek dosyası ---------- */
function bkId(v) { return (typeof v === 'string' && /^[\w-]{1,80}$/.test(v)) ? v : null; }
function bkTime(v) { return (typeof v === 'number' && isFinite(v) && v > 0 && v < 4102444800000) ? v : Date.now(); }
function bkFirm(f) {
  if (!f || typeof f !== 'object') return null;
  return { name: str(f.name, 60).trim(), info: str(f.info, 120).trim(), logo: (typeof f.logo === 'string' && /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(f.logo) && f.logo.length < 400000) ? f.logo : '',
    ldmKg: num(f.ldmKg) > 0 ? Math.min(num(f.ldmKg), 1e5) : 1750, m3Kg: num(f.m3Kg) > 0 ? Math.min(num(f.m3Kg), 1e4) : 333 };
}
// Yedekten gelen kaydı uygulamanın kendi kaydettiği biçime getirir; bozuk kayıt atlanır.
function bkClean(col, arr) {
  var out = [], seen = {};
  (Array.isArray(arr) ? arr : []).slice(0, 5000).forEach(function (r) {
    if (!r || typeof r !== 'object') return;
    var id = bkId(r.id), o;
    if (!id || seen[id]) return;
    seen[id] = 1;
    if (col === 'plans') {
      if (!r.model || typeof r.model !== 'object') return;
      var m = fixModel(clone(r.model));
      m.id = id;   // plan kaydının kimliği ile planın kimliği aynıdır
      o = { id: id, name: str(r.name, 80) || m.name, updated: bkTime(r.updated), sum: str(r.sum, 80), model: m, manual: (r.manual && typeof r.manual === 'object') ? clone(r.manual) : null };
    } else if (col === 'templates') {
      o = { id: id, updated: bkTime(r.updated), kind: r.kind };
      ITEM_F.forEach(function (k) { o[k] = r[k]; });
      fixItemFields(o);
    } else {
      o = fixTruck(clone(r)); o.id = id; o.updated = bkTime(r.updated); o.name = str(r.name, 60) || 'Dorse';
    }
    out.push(o);
  });
  return out;
}
function doBackup() {
  var o = { app: 'tir-yukleme-plani', kind: 'yedek', v: 1, date: Date.now(), plans: Store.plain('plans'), templates: Store.plain('templates'), trucks: Store.plain('trucks'), firm: firmGet() };
  var n = o.plans.length + o.templates.length + o.trucks.length, name = 'tir-yedek-' + dateStr().split('.').reverse().join('-') + '.json';
  saveFile(name, new Blob([JSON.stringify(o)], { type: 'application/json' })).then(function (r) {
    if (r === 'declined') return;
    if (r === 'busy') { toast('Önceki indirme isteği açık. Onu yanıtlayıp tekrar deneyin.'); return; }
    if (r === 'unavailable') { toast('Bu görünümde dosya indirilemiyor.', 5000); return; }
    Store.pref('bkLast', Date.now()); renderKayitlar();
    toast('Yedek indirildi: ' + name + ' (' + n + ' kayıt). Dosyayı kendinize e-postayla gönderin ya da buluta koyun.', 7000);
  });
}
function fileText(f) {
  if (f.text) return f.text();
  return new Promise(function (res, rej) { var r = new FileReader(); r.onload = function () { res(String(r.result)); }; r.onerror = rej; r.readAsText(f); });
}
function readBackup(file) {
  fileText(file).then(function (t) {
    var o = null;
    try { o = JSON.parse(String(t).replace(/^﻿/, '')); } catch (e) {}
    if (!o || typeof o !== 'object' || !(Array.isArray(o.plans) || Array.isArray(o.templates) || Array.isArray(o.trucks))) { toast('Bu dosya bir yükleme planı yedeği değil.', 5000); return; }
    var sets = { plans: bkClean('plans', o.plans), templates: bkClean('templates', o.templates), trucks: bkClean('trucks', o.trucks) }, put = {}, add = 0, upd = 0;
    Object.keys(sets).forEach(function (col) {
      put[col] = sets[col].filter(function (r) {
        var cur = Store.get(col, r.id);
        if (!cur) { add++; return true; }
        if (r.updated > (cur.updated || 0)) { upd++; return true; }   // yalnızca yedekteki hâli daha yeniyse değişir
        return false;
      });
    });
    var firm = bkFirm(o.firm), f0 = firmGet(), firmNew = !!(firm && (firm.name || firm.info || firm.logo) && !f0.name && !f0.info && !f0.logo);
    var total = sets.plans.length + sets.templates.length + sets.trucks.length;
    if (!add && !upd && !firmNew) { toast(total ? 'Yedekteki ' + total + ' kaydın hepsi bu cihazda zaten var.' : 'Yedekte kayıt yok.', 5000); return; }
    var what = [];
    if (add) what.push(add + ' kayıt eklenecek');
    if (upd) what.push(upd + ' kayıt yedekteki daha yeni hâliyle değişecek');
    if (firmNew) what.push('firma bilgisi eklenecek');
    confirmBox('Yedek geri yüklensin mi?', (o.date ? dateStr(bkTime(o.date)) + ' tarihli yedek' : 'Yedek') + ': ' + sets.plans.length + ' plan, ' + sets.templates.length + ' kayıtlı mal, ' + sets.trucks.length + ' dorse tipi. ' +
      what.join(', ') + '. Bu cihazdaki diğer kayıtlar silinmez, açık plan değişmez.', 'Geri yükle', function () {
        var ok = true;
        Object.keys(put).forEach(function (col) { if (put[col].length && !Store.putMany(col, put[col])) ok = false; });
        if (firmNew) { FIRM = firm; if (!firmSave()) ok = false; }
        openKayitlar(); renderDorse();
        toast(ok ? 'Yedek geri yüklendi: ' + (add + upd) + ' kayıt' + (firmNew ? ' ve firma bilgisi' : '') + '.' : 'Cihaz belleği dolu: kayıtların bir kısmı yazılamadı.', 5000);
      });
  }, function () { toast('Dosya okunamadı.'); });
}

/* ---------- görünüm (tema) ---------- */
var THEME_SET = false;   // data-theme'i bu sayfa mı koydu (otomatiğe dönünce yalnızca kendi koyduğunu kaldırır)
function themePref() { var v = Store.pref('theme'); return (v === 'light' || v === 'dark') ? v : 'auto'; }
function applyTheme(v) {
  var de = document.documentElement;
  if (v === 'light' || v === 'dark') { de.setAttribute('data-theme', v); THEME_SET = true; }
  else if (THEME_SET) { de.removeAttribute('data-theme'); THEME_SET = false; }
}
function openKayitlar() { openModal(dlg('Planlar ve kayıtlar', kayitHtml()), { light: true, kind: 'kayit' }); }
// Pencere açıksa içeriği tazeler (kayıt eklenince, silinince, bağlantı gelince)
function renderKayitlar() {
  var b = $('dlgB');
  if (MODAL.kind !== 'kayit' || $('modal').hidden || !b) return;
  var sc = b.scrollTop, a = document.activeElement, inS = a && a.id === 'kSearch', pos = inS ? a.selectionStart : 0;
  b.innerHTML = kayitHtml(); b.scrollTop = sc;
  // arama kutusuna yazılırken liste tazelenirse imleç yerinde kalsın
  if (inS && $('kSearch')) try { $('kSearch').focus({ preventScroll: true }); $('kSearch').setSelectionRange(pos, pos); } catch (e) {}
}
/* ---------- eski planları dosyaya taşıma ---------- */
var ARCH = { days: 180 };
function archList() {
  var lim = Date.now() - ARCH.days * 864e5;
  return Store.list('plans').filter(function (p) { return p.id !== ST.model.id && (p.updated || 0) < lim; });
}
function archHtml() {
  var list = archList(), old = list.length ? list[list.length - 1] : null;
  return '<p class="help">Seçilen süreden eski planlar önce bir yedek dosyasına yazılır, sonra bu cihazdan silinir. Açık plan taşınmaz. Gerekirse Yedek bölümündeki <b>Yedeği geri yükle</b> ile geri getirirsiniz; planların yükleme fotoğrafları ise silinir.</p>' +
    '<div class="fld"><span class="lb">Hangi planlar</span><div class="seg full" role="group" aria-label="Plan yaşı">' +
    [[90, '3 aydan eski'], [180, '6 aydan eski'], [365, '1 yıldan eski']].map(function (o) { return '<button type="button" data-act="archDays" data-k="' + o[0] + '" aria-pressed="' + (ARCH.days === o[0]) + '">' + o[1] + '</button>'; }).join('') + '</div></div>' +
    '<div class="note">' + (list.length ? list.length + ' plan taşınacak (en eskisi ' + dateStr(old.updated) + ').' : 'Bu süreden eski plan yok.') + '</div>';
}
function openArchive() {
  openModal(dlg('Eski planları dosyaya taşı', archHtml(), '<button class="btn" data-act="records">Vazgeç</button><button class="btn danger" data-act="archGo">Dosyaya yaz ve sil</button>'), { light: true, kind: 'arch' });
}
function archGo() {
  var list = archList();
  if (!list.length) { toast('Bu süreden eski plan yok.'); return; }
  var ids = list.map(function (p) { return p.id; }), name = 'tir-arsiv-' + dateStr().split('.').reverse().join('-') + '.json';
  var o = { app: 'tir-yukleme-plani', kind: 'yedek', v: 1, date: Date.now(), plans: Store.plain('plans').filter(function (p) { return ids.indexOf(p.id) >= 0; }), templates: [], trucks: [] };
  saveFile(name, new Blob([JSON.stringify(o)], { type: 'application/json' })).then(function (r) {
    if (r !== 'saved' && r !== 'tried') { toast(r === 'declined' ? 'Dosya yazılmadı, planlar silinmedi.' : 'Dosya indirilemedi, planlar silinmedi.', 5000); return; }
    fotoCountFor(ids).then(function (nf) {
      confirmBox('Planlar bu cihazdan silinsin mi?', list.length + ' plan "' + name + '" dosyasına yazıldı. Dosyanın indiğini kontrol edin; silinince yalnızca o dosyadan geri yüklenebilir.' + (nf ? ' Bu planların ' + nf + ' yükleme fotoğrafı da silinecek.' : ''), 'Sil', function () {
        Store.delMany('plans', ids); fotoDelPlans(ids);
        openKayitlar(); toast(list.length + ' plan dosyaya taşındı, bu cihazda yer açıldı.', 5000);
      }, true);
    });
  });
}

// Kaydet düğmesindeki nokta: açık planda kaydedilmemiş değişiklik var
function dirtyDot() { $('saveBtn').classList.toggle('dirty', unsaved()); }
function renderHead() { $('planNameT').textContent = ST.model.name || 'Plan'; dirtyDot(); }
function renderStepUI() { renderStepper(); renderStepCard(); renderAdimlar(); renderLine(); }
function renderPlan() {
  ST.alerts = ST.model.items.length ? buildAlerts() : [];
  renderBanner(); renderStepUI(); renderSabit(); renderKpis(); renderAlerts(); renderOuts(); renderWeight(); renderStopTable(); renderTabs();
}
function renderAll() {
  renderHead(); renderPlan(); renderYuk(); renderDorse(); syncTruck(); syncViewer(); renderKayitlar();
  if (FOTO.ok && FOTO.plan !== ST.model.id) fotoRefresh();   // başka plan açıldı: onun fotoğrafları yüklenir
}
