/* ---------- yükleme fotoğrafları ---------- */
// Fotoğraflar bu cihazda, tarayıcının dosya deposunda (IndexedDB) durur: kayıt belleği sınırına takılmaz; yedek dosyasına ve plan koduna girmez.
// Kayıt: { id, plan (planın kimliği), step (çekildiği adım; 0 = genel), item, time, w, h, blob (JPEG) }
var FOTO = { ok: null, db: null, list: [], plan: null, pick: null, urls: [] };
function fotoDb() {
  if (FOTO.db) return Promise.resolve(FOTO.db);
  return new Promise(function (res, rej) {
    try {
      if (!window.indexedDB) throw new Error('yok');
      var r = indexedDB.open('tir-foto', 1);
      r.onupgradeneeded = function () { var s = r.result.createObjectStore('foto', { keyPath: 'id' }); s.createIndex('plan', 'plan'); };
      r.onsuccess = function () { FOTO.db = r.result; FOTO.ok = true; res(FOTO.db); };
      r.onerror = function () { FOTO.ok = false; rej(r.error); };
      r.onblocked = function () { FOTO.ok = false; rej(new Error('blocked')); };
    } catch (e) { FOTO.ok = false; rej(e); }
  });
}
function fotoTx(mode, fn) {
  return fotoDb().then(function (db) {
    return new Promise(function (res, rej) {
      var t = db.transaction('foto', mode), r = fn(t.objectStore('foto'));
      t.oncomplete = function () { res(r && r.result !== undefined ? r.result : undefined); };
      t.onerror = function () { rej(t.error); };
      t.onabort = function () { rej(t.error); };
    });
  });
}
// Açık planın fotoğraflarını yükler; ekranı tazeler
function fotoRefresh() {
  if (!ST.model) return;
  var id = ST.model.id;
  FOTO.plan = id;
  fotoTx('readonly', function (s) { return s.index('plan').getAll(id); }).then(function (rows) {
    if (!ST.model || ST.model.id !== id) return;
    FOTO.list = (rows || []).sort(function (a, b) { return a.time - b.time; });
    renderStepCard(); renderAdimlar(); renderOuts(); renderFotoDlg();
    var c = $('repForm'); if (c && REP) { c.innerHTML = repFormHtml(); }
  }, function () { FOTO.list = []; renderStepCard(); renderAdimlar(); renderOuts(); });
}
// Uzun kenar en çok 1600 px, JPEG (yaklaşık 200–400 KB)
function fotoShrink(file) {
  return new Promise(function (res) {
    if (!/^image\//.test(file.type || '') && !/\.(jpe?g|png|heic|webp)$/i.test(file.name || '')) { res(null); return; }
    var url = URL.createObjectURL(file), im = new Image();
    im.onload = function () {
      var s = Math.min(1, 1600 / Math.max(im.naturalWidth || 1, im.naturalHeight || 1)), w = Math.max(1, Math.round(im.naturalWidth * s)), h = Math.max(1, Math.round(im.naturalHeight * s));
      var c = document.createElement('canvas'); c.width = w; c.height = h;
      var x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.drawImage(im, 0, 0, w, h);
      URL.revokeObjectURL(url);
      c.toBlob(function (bl) { res(bl ? { blob: bl, w: w, h: h } : null); }, 'image/jpeg', 0.82);
    };
    im.onerror = function () { URL.revokeObjectURL(url); res(null); };
    im.src = url;
  });
}
function fotoAdd(files, blockId) {
  var b = blockId && blockById(blockId), plan = ST.model.id, all = Array.prototype.slice.call(files || []), list = all.slice(0, 20), n = 0, skip = 0, p = Promise.resolve();
  if (!list.length) return;
  toast('Fotoğraf kaydediliyor…', 8000);
  list.forEach(function (file) {
    p = p.then(function () { return fotoShrink(file); }).then(function (r) {
      if (!r) { skip++; return null; }
      return fotoTx('readwrite', function (s) { return s.put({ id: uid('f') + n, plan: plan, step: b ? b.step : 0, item: b ? b.item : null, time: Date.now(), w: r.w, h: r.h, blob: r.blob }); }).then(function () { n++; });
    });
  });
  p.then(function () {
    fotoRefresh();
    // atlanan dosyalar da söylenir: resim olmayan dosya ve bir seferde 20'den fazla seçim
    var left = (skip ? ' ' + skip + ' dosya resim olmadığı için alınmadı.' : '') + (all.length > 20 ? ' Bir seferde en çok 20 fotoğraf alınır; ' + (all.length - 20) + ' dosya alınmadı.' : '');
    toast(n ? n + ' fotoğraf eklendi' + (b ? ' (adım ' + b.step + ')' : '') + '.' + left + ' Fotoğraflar bu cihazda kalır, yedek dosyasına girmez.' : 'Fotoğraf eklenemedi: dosya resim değil.' + (all.length > 20 ? ' Bir seferde en çok 20 dosya alınır.' : ''), 6000);
  }, function () { toast('Fotoğraf kaydedilemedi: bu tarayıcı fotoğraf saklamaya izin vermiyor olabilir.', 5000); });
}
// Planlar silinirken fotoğrafları da silinir
function fotoDelPlans(ids) {
  if (!ids.length || FOTO.ok === false) return Promise.resolve(0);
  return fotoTx('readwrite', function (s) {
    var n = { result: 0 };
    ids.forEach(function (pid) { var r = s.index('plan').getAllKeys(pid); r.onsuccess = function () { r.result.forEach(function (k) { s.delete(k); n.result++; }); }; });
    return n;
  }).catch(function () { return 0; });
}
function fotoCountFor(ids) {
  if (!ids.length || FOTO.ok === false) return Promise.resolve(0);
  return fotoTx('readonly', function (s) {
    var n = { result: 0 };
    ids.forEach(function (pid) { var r = s.index('plan').count(pid); r.onsuccess = function () { n.result += r.result; }; });
    return n;
  }).catch(function () { return 0; });
}
function fotoUrlsFree() { FOTO.urls.forEach(function (u) { URL.revokeObjectURL(u); }); FOTO.urls = []; }
function fotoDlgHtml() {
  fotoUrlsFree();
  var h = '<p class="help">Yükleme sırasında çekilen fotoğraflar, hasar ya da eksik itirazında işe yarar. Bu cihazda saklanır; plan silinince fotoğrafları da silinir. Rapora eklemek için Rapor penceresindeki seçeneği açın.</p>' +
    '<div class="row"><button class="btn sm" data-act="fotoAdd">' + ic('camera') + 'Genel fotoğraf ekle</button></div>';
  if (!FOTO.list.length) return h + '<p class="help">Bu planda henüz fotoğraf yok. Bir adımın kartındaki <b>Fotoğraf ekle</b> ile o adıma bağlı fotoğraf eklenir.</p>';
  return h + '<div class="foto-g">' + FOTO.list.map(function (p) {
    var u = URL.createObjectURL(p.blob); FOTO.urls.push(u);
    return '<figure><img src="' + u + '" alt="' + (p.step ? 'Adım ' + p.step : 'Genel') + ' fotoğrafı" loading="lazy"><figcaption><span>' + (p.step ? 'Adım ' + p.step : 'Genel') + ', ' + dateStr(p.time) + ' ' + new Date(p.time).toTimeString().slice(0, 5) + '</span>' +
      '<button class="ib" data-act="fotoDel" data-id="' + esc(p.id) + '" title="Fotoğrafı sil" aria-label="Fotoğrafı sil">' + ic('trash') + '</button></figcaption></figure>';
  }).join('') + '</div>';
}
function openFotoDlg() { openModal(dlg('Yükleme fotoğrafları (' + FOTO.list.length + ')', fotoDlgHtml()), { light: true, kind: 'foto' }); }
function renderFotoDlg() {
  if (MODAL.kind !== 'foto' || $('modal').hidden || !$('dlgB')) return;
  $('dlgB').innerHTML = fotoDlgHtml();
  var t = $('dlgT'); if (t) t.textContent = 'Yükleme fotoğrafları (' + FOTO.list.length + ')';
}
