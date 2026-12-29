/* ---------- kayıtlı mallar ---------- */
// Kodu yazılan her mal ölçüleriyle birlikte kaydedilir ("templates" kayıtları); aynı kod sonra yazılınca ya da okutulunca ölçüler oradan gelir.
var BOOK = null, BQ = '';
function normCode(s) { return str(s, 200).replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().toUpperCase(); }
// Kodun kayıtlı ölçüleri: önce kayıtlı mallar, yoksa açık plandaki aynı kodlu mal
function findByCode(code) {
  var k = normCode(code), list, i;
  if (!k) return null;
  list = Store.list('templates');
  for (i = 0; i < list.length; i++) if (normCode(list[i].code) === k) return list[i];
  list = ST.model.items;
  for (i = 0; i < list.length; i++) if (normCode(list[i].code) === k && sizeOk(list[i])) return list[i];
  return null;
}
// Çok satırlı içe aktarmada kayıtlar bir kez taranır: { kod: mal }
function codeIndex() {
  var by = Object.create(null);
  function add(t, ok) { var k = normCode(t.code); if (k && ok && !by[k]) by[k] = t; }
  Store.list('templates').forEach(function (t) { add(t, true); });
  ST.model.items.forEach(function (t) { add(t, sizeOk(t)); });
  return by;
}
// Kayıtlar içinde aynı malı bulur: kod varsa koda göre; yoksa (ya da henüz kodu olmayan kayıtta) ad + firma + tür + ölçüye göre.
// Kayıtlar bir kez taranıp sıralanır: çok kayıt birlikte alınırken her mal için liste baştan okunmaz.
function tplIndex(list) {
  var kod = Object.create(null), ad = Object.create(null);
  function ak(t) { return [fold(t.name), t.kind, num(t.l), num(t.w), num(t.h)].join('|'); }
  list.forEach(function (t) { var k = normCode(t.code), a = ak(t); if (k && !kod[k]) kod[k] = t; (ad[a] = ad[a] || []).push(t); });
  return {
    find: function (d) {
      var k = normCode(d.code);
      if (k && kod[k]) return kod[k];
      return (ad[ak(d)] || []).filter(function (t) { return (!k || !normCode(t.code)) && (!t.firm || !d.firm || fold(t.firm) === fold(d.firm)); })[0] || null;
    },
    // rec: yeni ya da değişen kayıt · old: yerine geçtiği kayıt (yoksa null). En son yazılan önce bulunur, listede de öyledir.
    put: function (rec, old) {
      var k = normCode(rec.code), a = ak(rec);
      if (old) { ad[ak(old)].splice(ad[ak(old)].indexOf(old), 1); if (kod[normCode(old.code)] === old) delete kod[normCode(old.code)]; }
      if (k) kod[k] = rec;
      (ad[a] = ad[a] || []).unshift(rec);
    }
  };
}
// Malın kayda yazılacak hâli. old: aynı malın eski kaydı (yoksa null). Dönen: kayıt ya da null (eskisiyle aynı, yazmaya gerek yok)
function tplRec(d, old) {
  var rec = { id: old ? old.id : uid('t'), updated: Date.now() }, ch = !old;
  ITEM_F.forEach(function (k) { rec[k] = d[k]; });
  fixItemFields(rec); rec.name = rec.name.trim();
  if (old) {
    if (!rec.code && normCode(old.code)) rec.code = str(old.code, 60).trim();   // kodsuz kayıt, aynı malın kayıtlı kodunu silmesin
    if (!rec.firm && old.firm) rec.firm = str(old.firm, 80);
    var was = {};
    ITEM_F.forEach(function (k) { was[k] = old[k]; });
    fixItemFields(was);
    ITEM_F.forEach(function (k) { if (was[k] !== rec[k]) ch = true; });
  }
  return ch ? rec : null;
}
// Malı kaydeder. Dönen: 'new' (yeni kayıt) | 'upd' (güncellendi) | '' (değişiklik yok, yazılmadı)
function tplSave(d) {
  var old = tplIndex(Store.list('templates')).find(d), rec = tplRec(d, old);
  if (!rec) return '';
  Store.put('templates', rec);
  return old ? 'upd' : 'new';
}
// Excel'den gelen kodlu mallar: kayıtlar bir kez taranır, hepsi birlikte yazılır. Dönen: yazılan kayıt sayısı
function tplSaveMany(list) {
  var by = {}, recs = [];
  if (!list.length) return 0;
  Store.list('templates').forEach(function (t) { var k = normCode(t.code); if (k && !by[k]) by[k] = t; });
  list.forEach(function (d, i) { var rec = tplRec(d, by[normCode(d.code)] || null); if (rec) { if (!by[normCode(d.code)]) rec.id += i; recs.push(rec); } });
  if (recs.length) Store.putMany('templates', recs);
  return recs.length;
}
// Kodu olan mal kaydedilince ölçüleri o kod için saklanır
function rememberCode(d) { return normCode(d.code) && sizeOk(d) ? tplSave(d) : ''; }
function tplToItem(t, stopId) {
  var it = defItem(t.kind, stopId);
  ITEM_F.forEach(function (k) { if (k !== 'kind' && t[k] !== undefined && t[k] !== null) it[k] = t[k]; });
  fixItemFields(it);
  it.qty = 1;
  return it;
}
// Açık mal penceresini kayıtlı malla doldurur: durak, adet ve malın kimliği değişmez
function itemFill(t) {
  var d = IT.d, n = tplToItem(t, d.stop);
  ITEM_F.forEach(function (k) { if (k !== 'code' || n.code) d[k] = n[k]; });
  IT.touched = true;
}
function tplSpec(t) { return [KINDS[t.kind] ? turAdi(t) + ' ' + sizeText(t) : sizeText(t)].concat(num(t.kg) > 0 ? [n1(num(t.kg)) + ' kg'] : []).join(', '); }
function bookListHtml() {
  var list = Store.list('templates'), words = fold(BQ).split(/\s+/).filter(Boolean);
  if (!list.length) return '<div class="empty-st"><b>Henüz kayıtlı mal yok</b><p>Bir mala kod yazıp eklediğinizde ölçüleriyle birlikte buraya kaydedilir. Kodsuz malı da eklerken "Kayıtlı mallara ekle" ile kaydedebilirsiniz.</p></div>';
  var hit = words.length ? list.filter(function (t) { var s = fold([t.name, t.code, t.firm, t.note].filter(Boolean).join(' ')); return words.every(function (w) { return s.indexOf(w) >= 0; }); }) : list;
  if (!hit.length) return '<p class="help">"' + esc(BQ) + '" ile eşleşen mal yok.</p>';
  return '<ul class="lst goodsl">' + hit.slice(0, 60).map(function (t) {
    var ids = itemIds(t);
    return '<li><button class="pk" data-act="useTpl" data-id="' + esc(t.id) + '"><span class="t1">' + esc(itemName(t)) + '</span>' + (ids.length ? '<span class="t2"><b>' + ids.map(esc).join(', ') + '</b></span>' : '') + '<span class="t2">' + esc(tplSpec(t)) + '</span></button>' +
      '<div class="acts"><button class="ib" data-act="delRec" data-col="templates" data-id="' + esc(t.id) + '" title="Kayıttan sil" aria-label="Kayıttan sil">' + ic('trash') + '</button></div></li>';
  }).join('') + '</ul>' + (hit.length > 60 ? '<p class="help">' + (hit.length - 60) + ' mal daha var; aramayı daraltın.</p>' : '');
}
// it: yarım kalan mal penceresi (oradan açıldıysa); vazgeçince ona dönülür, seçince o doldurulur
function openBook(stopId, it) {
  var n = Store.list('templates').length;
  openModal(dlg('Kayıtlı mallar', (n ? '<p class="help">Eklemek istediğiniz mala dokunun; ölçüleri dolu gelir, siz adedini yazarsınız.</p>' : '') +
    (n > 6 ? '<div class="fld"><label for="bSearch" class="sr">Kayıtlı mallarda ara</label><input class="in" id="bSearch" type="search" value="' + esc(BQ) + '" placeholder="Ara: ad, kod, firma" autocomplete="off"></div>' : '') +
    '<div id="bList">' + bookListHtml() + '</div><div class="row">' + (n ? '<button class="btn sm" data-act="copyTpls">' + ic('copy') + 'Listeyi başka telefona gönder</button>' : '') + '<button class="btn sm" data-act="pasteCode">' + ic('download') + 'Gelen kodu yapıştır</button></div>'), { light: true, kind: 'book' });
  BOOK = { stop: stopId || '', it: it || null };
}

/* Kayıtlı malları (kod, ad, firma, ölçü, ağırlık, istif seçenekleri) tek metin olarak başka cihaza taşır.
   Kod mesajla gönderilir, karşı tarafta yapıştırılır. Satırdaki alanların sırası değişmez, yeni alan yalnızca sona eklenir: eski sürümün kodu da okunur. */
function packCode(pre, o) {
  var bytes = new TextEncoder().encode(JSON.stringify(o)), bin = '';
  for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return pre + btoa(bin);
}
function unpackCode(pre, text) {
  var s = String(text || '').replace(/\s+/g, ''), i = s.indexOf(pre);
  if (i < 0) return null;
  try {
    var bin = atob(s.slice(i + pre.length).replace(/[^A-Za-z0-9+/=]/g, '')), a = new Uint8Array(bin.length);
    for (var k = 0; k < bin.length; k++) a[k] = bin.charCodeAt(k);
    return JSON.parse(new TextDecoder().decode(a));
  } catch (e) { return null; }
}
var TPL_KIND = ['koli', 'palet', 'diger', 'ozel', 'rolik', 'cuval', 'demir'], TPL_YON = ['auto', 'dik', 'yan'], TPL_SHAPE = ['kutu', 'uzun', 'silindir', 'tek', 'paket', 'paletli'];   // yeni ad hep SONA
function tplCode() {
  var rows = Store.list('templates').filter(sizeOk).map(function (t) {
    return [str(t.name, 200).trim(), Math.max(0, TPL_KIND.indexOf(t.kind)), num(t.l), num(t.w), num(t.h), num(t.kg), num(t.pay),
      (t.dik !== false ? 1 : 0) | (t.yan ? 2 : 0) | (t.ters ? 4 : 0) | (t.ustYok ? 8 : 0) | (t.zemin ? 16 : 0),
      Math.max(0, TPL_YON.indexOf(t.yon)), num(t.kat), num(t.ustKg), str(t.note, 500).trim(), str(t.code, 60).trim(),
      Math.max(0, TPL_SHAPE.indexOf(t.shape)), Math.max(0, Math.floor(num(t.yanMax))), str(t.firm, 80).trim(), str(t.adrUn, 4), str(t.adrCls, 4), num(t.cik)];
  });
  return { n: rows.length, code: packCode('TIRK1.', { v: 1, t: rows }) };
}
// Gelen kod dışarıdan gelir: her alan sınırlanır, ölçüsü olmayan satır atılır. Kod okunamazsa null.
function readTplCode(text) {
  var o = unpackCode('TIRK1.', text), out = [];
  if (!o || typeof o !== 'object' || !Array.isArray(o.t)) return null;
  o.t.slice(0, 2000).forEach(function (r) {
    if (!Array.isArray(r)) return;
    var f = Math.floor(Math.max(0, Math.min(num(r[7]), 31))), d = fixItemFields({
      name: str(r[0], 200).trim(), kind: TPL_KIND[num(r[1])] || 'koli', l: r[2], w: r[3], h: r[4], kg: r[5], pay: r[6],
      dik: !!(f & 1), yan: !!(f & 2), ters: !!(f & 4), ustYok: !!(f & 8), zemin: !!(f & 16), yon: TPL_YON[num(r[8])] || 'auto',
      kat: r[9], ustKg: r[10], note: str(r[11], 500).trim(), code: r[12], shape: TPL_SHAPE[num(r[13])] || 'kutu', yanMax: r[14], firm: r[15], adrUn: r[16], adrCls: r[17], cik: r[18]
    });
    if (!d.dik && !d.yan && !d.ters) d.dik = true;
    if (sizeOk(d)) out.push(d);
  });
  return out;
}
// Gelen kayıtları bu cihazdakilerle birleştirir; hepsi tek seferde yazılır. dry: yalnızca sayar. Dönen: { neu, upd, same }
function tplImport(list, dry) {
  var r = { neu: 0, upd: 0, same: 0 }, hep = tplIndex(Store.list('templates')), yaz = {};
  list.forEach(function (d, i) {
    var old = hep.find(d), rec = tplRec(d, old);
    if (!rec) { r.same++; return; }
    if (old) r.upd++; else { r.neu++; rec.id += i; }
    hep.put(rec, old); yaz[rec.id] = rec;
  });
  if (!dry && (r.neu || r.upd)) Store.putMany('templates', Object.keys(yaz).map(function (k) { return yaz[k]; }));
  return r;
}
