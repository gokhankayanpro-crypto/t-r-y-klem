var KINDS = { koli: { t: 'Koli', u: 'koli' }, palet: { t: 'Palet', u: 'palet' }, diger: { t: 'Diğer', u: 'adet' }, ozel: { t: 'Özel yük', u: 'adet' },
  rolik: { t: 'Rolik', u: 'rolik' }, cuval: { t: 'Çuval', u: 'çuval' }, demir: { t: 'Demir', u: 'adet' } };   // yeni tür hep SONA: şablon kodu ve bağlantı sırayla yazar
// Türün gelebileceği biçimler (ilki varsayılan). Rolik: tek tek (dökme), streçli paket ya da paletli
var SEKIL = { diger: ['kutu', 'uzun', 'silindir'], rolik: ['tek', 'paket', 'paletli'], demir: ['uzun'] };
var ST = {
  model: null,
  // idMax: bugüne kadar kullanılmış en büyük blok numarası (fotoğraf ve "yüklendi" işareti blok kimliğine bağlı; numara yeniden kullanılmaz)
  plan: { blocks: [], unplaced: [], bad: [], manual: false, stale: false, done: {}, idMax: 0, note: null },
  hist: [],
  an: null,
  // tab: açık bölüm · upTo: adım süzgeci · sel: seçili blok · focus: 3B'de öne çıkarılan mal · hidden: gizlenen duraklar · cut: bloktan ayrılacak miktar · sab: Sabitleme bölümünde dokunulan satır
  ui: { tab: 'mallar', view: '3d', upTo: 0, sel: null, focus: null, hidden: {}, move: false, editOpen: false, big: false, cut: null, fresh: null, sab: null },
  // rev: ekrandaki planın dayandığı kaydın zamanı (0: kaydı yok) · yerYok: açık plan belleğe yazılamıyor, yer dolu
  viewer: null, pal: null, flat: false, rev: 0, yerYok: false
};

function defTruck() {
  return { name: 'Standart dorse', L: 1360, W: 240, H: 285, kademe: 0, kademeCm: 5, gross: 42000, tare: 15000, trTare: 7000, kp: 160, ax: 925, kpMax: 11000, axMax: 24000, axOn: true, tol: 0, side: false,
    // arka kapı açıklığı (0 = iç ölçüyle aynı) · boş bırakılacak paylar: ön, arka, her iki yan, tavan · yük bağlama tahmini (kayış STF daN, zemin sürtünmesi)
    doorW: 0, doorH: 0, gapF: 0, gapR: 0, gapS: 0, gapT: 0, lashOn: true, stf: 400, mu: 0.3,
    // yanı çadır mı · yan kapak yüksekliği · iki baba arası · kapağın üstündeki çadır demiri sayısı · direk kalınlığı (rolik bu kadar içeride durur) · yana gelen her roliğin arkasındaki direk sayısı · rolik en çok nereye kadar (0 = tavandan 8 cm aşağı)
    tente: true, kapak: 60, baba: 340, cadir: 4, direk: 4, destek: 2, rolH: 0 };
}
// Hazır dorse tipleri: tipik iç ölçüler ve ağırlıklar. Araçtan araca değişir; kendi aracınızla karşılaştırıp düzeltin ve kaydedin.
var PRESETS = [
  ['__std', 'Standart dorse (programın varsayılanı)', {}],
  ['__tent', 'Tenteli dorse', { L: 1360, W: 248, H: 270, side: true, gross: 40000, tare: 14500, trTare: 6800 }],
  ['__mega', 'Mega dorse', { L: 1360, W: 248, H: 300, side: true, gross: 40000, tare: 14800, trTare: 7100 }],
  ['__box', 'Kapalı kasa dorse', { L: 1360, W: 248, H: 270, doorW: 248, doorH: 260, gross: 40000, tare: 15500, trTare: 7800 }],
  ['__frigo', 'Frigo dorse', { L: 1340, W: 246, H: 260, doorW: 246, doorH: 255, gapT: 10, gross: 40000, tare: 16500, trTare: 8800 }],
  ['__c40hc', '40\' HC konteyner', { L: 1203, W: 235, H: 269, doorW: 234, doorH: 258, gross: 40000, tare: 16300, trTare: 8800, axOn: false }],
  ['__c40', '40\' konteyner', { L: 1203, W: 235, H: 239, doorW: 234, doorH: 228, gross: 40000, tare: 16200, trTare: 8700, axOn: false }],
  ['__c20', '20\' konteyner', { L: 590, W: 235, H: 239, doorW: 234, doorH: 228, gross: 40000, tare: 14200, trTare: 6700, axOn: false }],
  ['__truck', 'Kamyon, tenteli (7,20 m kasa)', { L: 720, W: 245, H: 270, side: true, gross: 18000, tare: 8500, axOn: false }]
];
function presetTruck(id) {
  for (var i = 0; i < PRESETS.length; i++) if (PRESETS[i][0] === id) {
    var cur = ST.model.truck, t = defTruck(), p = PRESETS[i][2], k;
    t.stf = cur.stf; t.mu = cur.mu; t.lashOn = cur.lashOn;   // yük bağlama ayarları araçtan bağımsız: korunur
    t.direk = cur.direk; t.destek = cur.destek;
    for (k in p) t[k] = p[k];
    t.tente = !(t.doorW > 0 || t.doorH > 0);   // kapı ölçüsü yazılı olanlar kapalı kasadır
    if (id !== '__std') t.name = PRESETS[i][1];
    return t;
  }
  return null;
}
function effH(t) { return Math.max(1, num(t.H)) + Math.max(0, Math.round(num(t.kademe))) * Math.max(0, num(t.kademeCm)); }
function defItem(kind, stop) {
  var k = KINDS[kind] ? kind : 'koli';
  return {
    id: uid('i'), stop: stop, code: '', name: '', firm: '',   // malın kodu, adı ve firması: listede, 3B'de ve raporda çıkar
    kind: k, l: k === 'palet' ? 120 : 0, w: k === 'palet' ? 80 : 0, h: 0, qty: 1, kg: 0, pay: 0,
    dik: true, yan: k === 'koli', ters: k === 'koli', yon: 'auto', ustYok: k === 'ozel', zemin: k === 'diger' || k === 'ozel' || k === 'demir', kat: 0, ustKg: 0, note: '',
    yanMax: 0, shape: (SEKIL[k] || ['kutu'])[0],   // en fazla yan yana (0 = sınır yok) · şekil ya da geliş biçimi: SEKIL
    adrUn: '', adrCls: '',   // tehlikeli madde: UN numarası ve ADR sınıfı (boş = değil)
    cik: 0   // demirin ucundaki çıkıntının üstünden taşan yüksekliği, cm (üstüne konan mal için altlık kalınlığı)
  };
}
// Malın kimliği dışında kalan, şablona ve yedeğe yazılan alanları (tek liste: yeni alan eklenince hiçbir yerde unutulmasın)
var ITEM_F = ['code', 'name', 'firm', 'kind', 'l', 'w', 'h', 'kg', 'pay', 'dik', 'yan', 'ters', 'yon', 'ustYok', 'zemin', 'kat', 'ustKg', 'yanMax', 'shape', 'note', 'adrUn', 'adrCls', 'cik'];
var ITEM_LIM = { l: 1e5, w: 1e5, h: 1e5, kg: 1e9, pay: 1e4, kat: 1e3, ustKg: 1e9, yanMax: 100, cik: 100 };
// Mal alanlarını güvenli hâle getirir (plandan, şablondan, yedekten ya da koddan gelen). Eksik alanlar varsayılana döner.
function fixItemFields(it) {
  var b = defItem(it.kind, ''), q;
  if (!KINDS[it.kind]) it.kind = 'koli';
  ITEM_F.forEach(function (k) { if (it[k] === undefined || it[k] === null) it[k] = b[k]; });
  for (q in ITEM_LIM) it[q] = Math.max(0, Math.min(num(it[q]), ITEM_LIM[q]));
  it.yanMax = Math.floor(it.yanMax); it.kat = Math.floor(it.kat);
  it.code = str(it.code, 60).trim(); it.name = str(it.name, 200); it.firm = str(it.firm, 80).trim(); it.note = str(it.note, 500);
  it.yon = (it.yon === 'dik' || it.yon === 'yan') ? it.yon : 'auto';
  var sek = SEKIL[it.kind] || ['kutu'];
  it.shape = sek.indexOf(it.shape) >= 0 ? it.shape : sek[0];
  if (it.kind !== 'demir') it.cik = 0;
  if (E.dokme(it)) { it.h = it.w; it.dik = true; it.yan = it.ters = false; it.yon = 'auto'; it.yanMax = it.ustKg = 0; }   // dökme rolik: w çaptır, hep boyuna yatar
  ['dik', 'yan', 'ters', 'ustYok', 'zemin'].forEach(function (f) { it[f] = !!it[f]; });
  it.adrUn = str(it.adrUn, 8).replace(/\D/g, '').slice(0, 4); it.adrCls = ADR_CLS.indexOf(str(it.adrCls, 4)) >= 0 ? str(it.adrCls, 4) : '';
  return it;
}
function nextSlot(stops) {
  var used = {};
  stops.forEach(function (s) { used[s.c] = 1; });
  for (var i = 0; i < 8; i++) if (!used[i]) return i;
  return stops.length % 8;
}
function emptyModel() {
  return { id: uid('p'), name: 'Yeni plan', updated: Date.now(), sample: false, truck: defTruck(), rules: { mix: true, heavy: true }, stops: [], items: [], trip: fixTrip(null) };
}
// Sefer ve araç bilgisi (plana ait, raporda çıkar): alan → en çok karakter
var TRIP_F = { sefer: 30, tarih: 10, plaka: 20, dplaka: 20, surucu: 50, tel: 30, karne: 20, muhur: 60 };
function fixTrip(t) {
  var o = {}, k;
  t = (t && typeof t === 'object') ? t : {};
  for (k in TRIP_F) o[k] = str(t[k], TRIP_F[k]).trim();
  if (o.tarih && !/^\d{4}-\d{2}-\d{2}$/.test(o.tarih)) o.tarih = '';   // tarih alanı yyyy-aa-gg tutar
  return o;
}
function tripOf() { if (!ST.model.trip || typeof ST.model.trip !== 'object') ST.model.trip = fixTrip(null); return ST.model.trip; }
// Dorse kaydını eksiksiz ve güvenli hâle getirir (plandan, kayıtlı dorse tipinden, yedekten ya da koddan gelen). Fazladan alanlar (id, updated) korunur.
function fixTruck(src) {
  var t = defTruck(), o = (src && typeof src === 'object') ? src : {}, k;
  if (o.tente === undefined || o.tente === null) o.tente = !(num(o.doorW) > 0 || num(o.doorH) > 0);   // eski kayıt: kapı ölçüsü yazılıysa kapalı kasadır
  for (k in t) if (o[k] === undefined || o[k] === null) o[k] = t[k];
  // Dışarıdan gelen ya da bozuk kayıtta ekranda NaN / [object] görünmesin, saçma büyük sayılar taşmaya yol açmasın
  for (k in t) {
    if (typeof t[k] === 'number') o[k] = Math.max(0, Math.min(num(o[k]), 1e6));
    else if (typeof t[k] === 'boolean') o[k] = !!o[k];
    else o[k] = str(o[k], 80);
  }
  o.kademe = Math.min(5, Math.round(o.kademe)); o.cadir = Math.min(12, Math.round(o.cadir)); o.destek = o.destek === 1 ? 1 : 2;
  return o;
}
// Firma bilgisi bu cihazda tutulur, her raporda çıkar: { name, info (adres / telefon), logo (resim, data URL) }
var FIRM = null, LOGO = { src: '', img: null };
function firmGet() {
  if (FIRM) return FIRM;
  var f = Store.pref('firm');
  f = (f && typeof f === 'object') ? f : {};
  FIRM = { name: str(f.name, 60).trim(), info: str(f.info, 120).trim(), logo: (typeof f.logo === 'string' && /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(f.logo) && f.logo.length < 400000) ? f.logo : '',
    // ücret katsayıları: 1 ldm ve 1 m³ kaç kg sayılır (taşıyıcıya göre değişir)
    ldmKg: num(f.ldmKg) > 0 ? Math.min(num(f.ldmKg), 1e5) : 1750, m3Kg: num(f.m3Kg) > 0 ? Math.min(num(f.m3Kg), 1e4) : 333 };
  return FIRM;
}
function firmSave() { return Store.pref('firm', firmGet()); }
// Logo resmini rapora çizilmeye hazır hâlde verir (yoksa ya da açılamazsa null)
function logoImg() {
  var src = firmGet().logo;
  if (!src) return Promise.resolve(null);
  if (LOGO.src === src && LOGO.img) return Promise.resolve(LOGO.img);
  return new Promise(function (res) {
    var im = new Image();
    im.onload = function () { LOGO.src = src; LOGO.img = im; res(im); };
    im.onerror = function () { res(null); };
    im.src = src;
  });
}

