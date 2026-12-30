/* ---------- planı bağlantıyla ve karekodla gönderme ---------- */
// Plan, bağlantının # işaretinden sonrasında taşınır: sunucuya gitmez, yalnızca bağlantıyı açan görür.
//   #p=… mesajla gönderilen bağlantı (base64url) · #P=… karekodun içindeki aynı bağlantı (yalnız büyük harf ve rakam: karekod küçülür)
// İlk işaret 1 ise içerik sıkıştırılmış, 0 ise düz yazıdır. İçerik: [2, kimlik, ad, kurallar, dorse, sefer, duraklar, mallar, yerleşim].
// Dizilerin sırası değişmez, yeni alan yalnızca sona eklenir: eski bağlantı da açılır.
var SITE = 'https://gokhankayanpro-crypto.github.io/tir-yukleme-plani/', LINK_RE = /#([pP])=([01])([\w-]+)/, KAREKOD_SURUM = 32;   // 32: 145 × 145 kare; daha sıkı kareyi telefon kamerası zor okur
var B32 = '0123456789ABCDEFGHIJKLMNOPQRSTUV';
// Dorsenin alanları ve bağlantıya yazılmayan değerleri. defTruck değişse de bu liste değişmez.
var KISA_DORSE = [['L', 1360], ['W', 240], ['H', 285], ['kademe', 0], ['kademeCm', 5], ['gross', 42000], ['tare', 15000], ['trTare', 7000], ['kp', 160], ['ax', 925], ['kpMax', 11000], ['axMax', 24000], ['axOn', true], ['tol', 0], ['side', false],
  ['doorW', 0], ['doorH', 0], ['gapF', 0], ['gapR', 0], ['gapS', 0], ['gapT', 0], ['lashOn', true], ['stf', 400], ['mu', 0.3], ['name', 'Standart dorse'],
  ['tente', null], ['kapak', 60], ['baba', 340], ['cadir', 4], ['direk', 4], ['destek', 2], ['rolH', 0]];   // tente boşsa kapı ölçüsünden çıkar (fixTruck)
var KISA_SEFER = ['sefer', 'tarih', 'plaka', 'dplaka', 'surucu', 'tel', 'karne', 'muhur'];
// Blok ölçüsü malın ölçüsünden çıkar: [boy, en, yükseklik] hangi sırayla x, y, z olmuş
var KISA_YON = [[0, 1, 2], [1, 0, 2], [0, 2, 1], [2, 0, 1], [1, 2, 0], [2, 1, 0]];
function yuv(v, k) { return Math.round(v * k) / k; }
// Kısa bloktan ([mal, x, y, z, nx, ny, nz, yön]) plan kodundaki tam blok dizisi
function kisaBlok(a, it) {
  var y = KISA_YON[a[7]], p, d;
  if (!y || !it) return null;
  p = Math.max(0, num(it.pay)); d = [num(it.l) + p, num(it.w) + p, num(it.h) + p];
  var u = [yuv(d[y[0]], 1e4), yuv(d[y[1]], 1e4), yuv(d[y[2]], 1e4)];
  return [a[0], a[1], a[2], a[3], yuv(a[4] * d[y[0]], 100), yuv(a[5] * d[y[1]], 100), yuv(a[6] * d[y[2]], 100), a[4], a[5], a[6], u[0], u[1], u[2], 2 - y[2]];
}
function sutun(dizi, f) { var a = dizi.map(f); return a.every(function (v) { return !v; }) ? 0 : a; }   // hepsi boşsa tek 0
// Dökme rolikler bağlantıya yazılmaz: alıcı onları kutuların üstüne baştan yığar. Gönderen önce kendi dener; aynısı çıkmıyorsa ya da yüklenmiş rolik varsa yerleri tek tek yazılır.
// Dönen: [yığının başladığı yer] ya da null
function kisaRolik(kutu) {
  var p = ST.plan, R = p.blocks.filter(function (b) { return b.rl; }), x0 = 0, yeni;
  if (!R.length || R.some(function (b) { x0 = Math.max(x0, num(b.x0)); return p.done[b.id]; })) return null;
  function iz(b) { return JSON.stringify([b.item, b.x, b.y, b.z, b.dx, b.dy, b.dz, b.n, b.rl, num(b.x0)]); }
  try { yeni = rolikYig(kutu.length ? unpackBlocks(packBlocks(kutu), ST.model) : [], x0); } catch (e) { return null; }
  return R.map(iz).sort().join() === yeni.map(iz).sort().join() ? [x0] : null;
}
function kisaPlan() {
  var m = ST.model, p = ST.plan, si = {}, dorse = [], t = m.truck, r = tripOf(), I = m.items;
  m.stops.forEach(function (s, i) { si[s.id] = i; });
  KISA_DORSE.forEach(function (d, i) { if (t[d[0]] !== (d[0] === 'tente' ? !(num(t.doorW) > 0 || num(t.doorH) > 0) : d[1])) dorse.push(i, t[d[0]]); });
  var mallar = [
    sutun(I, function (it) { return si[it.stop] || 0; }), sutun(I, function (it) { return num(it.qty); }), sutun(I, function (it) { return Math.max(0, TPL_KIND.indexOf(it.kind)); }),
    sutun(I, function (it) { return it.code; }), sutun(I, function (it) { return it.name; }), sutun(I, function (it) { return it.firm; }),
    sutun(I, function (it) { return num(it.l); }), sutun(I, function (it) { return num(it.w); }), sutun(I, function (it) { return num(it.h); }), sutun(I, function (it) { return num(it.kg); }),
    sutun(I, function (it) { return (it.dik ? 1 : 0) | (it.yan ? 2 : 0) | (it.ters ? 4 : 0) | (it.ustYok ? 8 : 0) | (it.zemin ? 16 : 0); }),
    sutun(I, function (it) { return num(it.pay); }), sutun(I, function (it) { return Math.max(0, TPL_YON.indexOf(it.yon)); }), sutun(I, function (it) { return num(it.kat); }), sutun(I, function (it) { return num(it.ustKg); }),
    sutun(I, function (it) { return num(it.yanMax); }), sutun(I, function (it) { return Math.max(0, TPL_SHAPE.indexOf(it.shape)); }), sutun(I, function (it) { return it.note; }), sutun(I, function (it) { return it.adrUn; }), sutun(I, function (it) { return it.adrCls; }), sutun(I, function (it) { return num(it.cik); })
  ];
  while (mallar.length && !mallar[mallar.length - 1]) mallar.pop();
  var yer = 0;
  if (p.blocks.length) {
    var kisa = [], uzun = [], done = [], L = p.blocks.filter(function (b) { return !b.rl; }), rol = kisaRolik(L);
    if (!rol) L = p.blocks;
    packBlocks(L).forEach(function (a, i) {
      if (p.done[L[i].id]) done.push(i);
      for (var k = 0; k < 6 && !L[i].rl; k++) {
        var b = [a[0], a[1], a[2], a[3], a[7], a[8], a[9], k];
        if (JSON.stringify(kisaBlok(b, I[a[0]])) === JSON.stringify(a)) { kisa.push(b); return; }
      }
      uzun.push([i].concat(a));   // sıkıştırma payıyla dizilmiş, ölçüsü sonradan değişmiş ya da rolikli blok: olduğu gibi gider
    });
    yer = [p.manual ? 1 : 0, done.length ? done : 0, [0, 1, 2, 3, 4, 5, 6, 7].map(function (k) { return sutun(kisa, function (b) { return b[k]; }); }), kisa.length];
    if (uzun.length || rol) yer.push(uzun.length ? uzun : 0);
    if (rol) yer.push(rol);
  }
  return [2, m.id, m.name, (m.rules.mix ? 1 : 0) | (m.rules.heavy ? 2 : 0), dorse.length ? dorse : 0, sutun(KISA_SEFER, function (k) { return r[k]; }),
    [sutun(m.stops, function (s) { return s.name; }), sutun(m.stops, function (s) { return s.code; }), m.stops.map(function (s) { return s.c; })], mallar, yer];
}
// Kısa biçimden { m: plan, c: bloklar, man, done }. Dışarıdan gelir: her alanı fixModel ve unpackBlocks ayrıca denetler. Tanınmıyorsa null.
function kisaAc(o) {
  if (!Array.isArray(o) || o[0] !== 2 || !Array.isArray(o[6]) || !Array.isArray(o[7])) return null;
  function al(dizi, k, i) { return Array.isArray(dizi) && Array.isArray(dizi[k]) ? dizi[k][i] : 0; }
  var m = { id: bkId(o[1]) || uid('p'), name: o[2], updated: Date.now(), sample: false, rules: { mix: !!(o[3] & 1), heavy: !!(o[3] & 2) }, truck: {}, trip: {}, stops: [], items: [] }, i, n;
  KISA_DORSE.forEach(function (d) { m.truck[d[0]] = d[1]; });
  for (i = 0; Array.isArray(o[4]) && i + 1 < o[4].length; i += 2) if (KISA_DORSE[o[4][i]]) m.truck[KISA_DORSE[o[4][i]][0]] = o[4][i + 1];
  KISA_SEFER.forEach(function (k, j) { m.trip[k] = Array.isArray(o[5]) ? o[5][j] : ''; });
  n = Array.isArray(o[6][2]) ? Math.min(o[6][2].length, 200) : 0;
  for (i = 0; i < n; i++) m.stops.push({ id: 's' + i, name: al(o[6], 0, i) || '', code: al(o[6], 1, i) || '', c: o[6][2][i] });
  n = o[7].reduce(function (a, k) { return Array.isArray(k) ? Math.max(a, k.length) : a; }, 0);
  for (i = 0; i < Math.min(n, 3000); i++) {
    var f = num(al(o[7], 10, i));
    m.items.push({ id: 'i' + i, stop: 's' + num(al(o[7], 0, i)), qty: al(o[7], 1, i), kind: TPL_KIND[num(al(o[7], 2, i))], code: al(o[7], 3, i) || '', name: al(o[7], 4, i) || '', firm: al(o[7], 5, i) || '',
      l: al(o[7], 6, i), w: al(o[7], 7, i), h: al(o[7], 8, i), kg: al(o[7], 9, i), dik: !!(f & 1), yan: !!(f & 2), ters: !!(f & 4), ustYok: !!(f & 8), zemin: !!(f & 16), pay: al(o[7], 11, i),
      yon: TPL_YON[num(al(o[7], 12, i))], kat: al(o[7], 13, i), ustKg: al(o[7], 14, i), yanMax: al(o[7], 15, i), shape: TPL_SHAPE[num(al(o[7], 16, i))], note: al(o[7], 17, i) || '', adrUn: al(o[7], 18, i) || '', adrCls: al(o[7], 19, i) || '', cik: al(o[7], 20, i) });
  }
  var y = o[8], c = null;
  if (Array.isArray(y) && Array.isArray(y[2])) {
    var uz = {}, nk = Math.min(num(y[3]), 20000), k = 0, top;
    (Array.isArray(y[4]) ? y[4] : []).forEach(function (a) { if (Array.isArray(a)) uz[a[0]] = a.slice(1); });
    top = nk + Object.keys(uz).length; c = [];
    for (i = 0; i < top && c; i++) {
      var b = uz[i];
      if (!b && k < nk) { b = [0, 1, 2, 3, 4, 5, 6, 7].map(function (j) { return al(y[2], j, k); }); k++; b = kisaBlok(b, m.items[b[0]]); }
      if (b) c.push(b); else c = null;
    }
  }
  return { m: m, c: c, man: !!(Array.isArray(y) && y[0]), done: Array.isArray(y) && Array.isArray(y[1]) ? y[1] : [], rol: Array.isArray(y) && Array.isArray(y[5]) ? y[5] : null };
}
// Tarayıcının kendi sıkıştırması (Chrome 80, Safari 16.4 ve sonrası). Yoksa söz reddedilir.
function sikistir(bayt, ac) {
  return new Promise(function (tamam) {
    var T = ac ? window.DecompressionStream : window.CompressionStream;
    tamam(new Response(new Blob([bayt]).stream().pipeThrough(new T('deflate'))).arrayBuffer().then(function (b) { return new Uint8Array(b); }));
  });
}
function b64u(a) {
  var s = '';
  for (var i = 0; i < a.length; i++) s += String.fromCharCode(a[i]);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function b32(a) {
  var s = '', t = 0, k = 0;
  for (var i = 0; i < a.length; i++) { t = (t << 8) | a[i]; k += 8; while (k >= 5) { k -= 5; s += B32.charAt((t >> k) & 31); } t &= (1 << k) - 1; }
  return k ? s + B32.charAt((t << (5 - k)) & 31) : s;
}
function b32Ac(s) {
  var a = [], t = 0, k = 0;
  for (var i = 0; i < s.length; i++) { var v = B32.indexOf(s.charAt(i)); if (v < 0) break; t = (t << 5) | v; k += 5; if (k >= 8) { k -= 8; a.push((t >> k) & 255); t &= (1 << k) - 1; } }
  return new Uint8Array(a);
}
// Bağlantının açılacağı adres: sayfa bir sitede açıksa kendi adresi, dosyadan ya da Claude içinden açıldıysa yayındaki sürüm
function siteUrl() {
  try { if (!window.claude && /^https?:$/.test(location.protocol)) return location.origin + location.pathname.replace(/[^\/]*$/, ''); } catch (e) {}
  return SITE;
}
// Açık planın bağlantısı: { url, kare (karekod; plan sığmıyorsa null) }
function planLink() {
  var b = new TextEncoder().encode(JSON.stringify(kisaPlan())), u = siteUrl();
  return sikistir(b).then(function (z) { return ['1', z]; }, function () { return ['0', b]; }).then(function (r) {
    return { url: u + '#p=' + r[0] + b64u(r[1]), kare: Karekod.yap(u + '#P=', r[0] + b32(r[1]), KAREKOD_SURUM) };
  });
}
// Metnin içindeki plan bağlantısını okur (önünde ve arkasında yazı olabilir). Okunamazsa söz reddedilir.
function readLink(text) {
  function oku(t) {
    return new Promise(function (tamam) {
      var q = LINK_RE.exec(t), a;
      if (!q || q[3].length > 2e5) throw new Error('link');
      a = q[1] === 'P' ? b32Ac(q[3]) : b64Bytes(q[3].replace(/-/g, '+').replace(/_/g, '/'));
      tamam(q[2] === '1' ? sikistir(a, true) : a);
    }).then(function (b) {
      var o = kisaAc(JSON.parse(new TextDecoder().decode(b)));
      if (!o) throw new Error('biçim');
      return o;
    });
  }
  var s = String(text || '');
  return oku(s).then(null, function () { return oku(s.replace(/\s+/g, '')); });   // mesaj uygulaması bağlantıyı satırlara bölmüş olabilir
}
function openLink(text) {
  readLink(text).then(function (o) {
    function ac() {
      closeModal(); loadModel(o.m, null, o.c, o); ST.dirty = true; dirtyDot(); goTab('mallar');
      toast('Plan açıldı: ' + ST.model.name + '. Saklamak için Kaydet düğmesine basın.', 6000);
    }
    if (!unsaved()) { ac(); return; }
    confirmBox('Gelen plan açılsın mı?', '"' + (str(o.m.name, 80) || 'Plan') + '" açılmadan önce ekrandaki "' + ST.model.name + '" planı kaydedilir.', 'Kaydet ve aç', function () {
      if (doSave(true)) ac();
    });
  }, function () {
    toast(window.DecompressionStream ? 'Plan bağlantısı okunamadı; yarım kopyalanmış olabilir. Gönderenden yeniden isteyin.' : 'Bu tarayıcı plan bağlantısını açamıyor. Tarayıcıyı güncelleyin ya da gönderenden plan kodunu isteyin.', 7000);
  });
}
// Sayfa plan bağlantısıyla açıldıysa plan alınır ve bağlantı adresten silinir: sayfa yenilenince değişikliklerin üstüne yazmasın
function linkFromHash() {
  var h = '';
  try { h = location.hash; } catch (e) {}
  if (!/^#p=/i.test(h)) return;
  try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
  openLink(h);
}
var PAYLAS = null;   // açık "Planı gönder" penceresinin bağlantısı
function openShare() {
  if (!ST.model.items.length) { toast('Önce yük ekleyin.'); return; }
  if (busyNote()) return;
  var ad = ST.model.name || 'Plan';
  planLink().then(function (r) {
    var gonder = !window.claude && typeof navigator.share === 'function', foto = FOTO.list.length > 0;
    PAYLAS = { ad: ad, url: r.url };
    openModal(dlg('Planı gönder', (r.kare ? '<div class="qr-b">' + Karekod.svg(r.kare, esc(ad) + ' planının karekodu') + '<p>Karşıdaki kişi telefonunun kamerasını kareye tutup çıkan bağlantıya dokunsun. Plan açılır, bir şey kurması gerekmez.</p></div>'
      : '<p class="note">Bu planda karekoda sığmayacak kadar çok mal var. Bağlantıyla gönderin.</p>') +
      '<p class="help">Mallar, yerleşim ve sefer bilgisi bağlantının içindedir, hiçbir yere yüklenmez. Bağlantıyı alan herkes planı görebilir.' + (foto ? ' Yükleme fotoğrafları gitmez.' : '') + '</p>',
      '<button class="btn' + (gonder ? ' fit' : ' primary') + '" data-act="copyLink">' + ic('copy') + (gonder ? 'Kopyala' : 'Bağlantıyı kopyala') + '</button>' + (gonder ? '<button class="btn primary" data-act="shareLink">' + ic('upload') + 'Bağlantıyı gönder</button>' : '')), { light: true, kind: 'paylas' });
  }, function () { toast('Bağlantı hazırlanamadı.'); });
}

/* ---------- telefona ekleme ve internetsiz açılma ---------- */
var KUR = null;   // tarayıcının kurulum isteği (Android, bilgisayar)
function kuruluMu() { try { return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true; } catch (e) { return false; } }
function kurHtml() {
  var site = siteUrl(), baska = site === SITE && (window.claude || !/^https?:$/.test(location.protocol));
  if (baska) return '<p class="help">Telefona eklenebilen, internetsiz de açılan sürüm şu adreste. Kayıtlar orada ayrı durur; Yedek ile taşıyabilirsiniz.</p><div class="row"><a class="btn sm" href="' + SITE + '" target="_blank" rel="noopener">Adresi aç</a></div>';
  return '<p class="help">Program ana ekrana simge olarak gelir, tam ekran ve internetsiz açılır.' + (KUR ? '' : /iPhone|iPad|iPod/.test(navigator.userAgent) ? ' Safari\'de <b>Paylaş</b> düğmesine basıp <b>Ana Ekrana Ekle</b>\'yi seçin.' : ' Tarayıcının üç nokta menüsünden <b>Ana ekrana ekle</b>\'yi seçin.') + '</p>' +
    (KUR ? '<div class="row"><button class="btn sm primary" data-act="install">' + ic('download') + 'Telefona ekle</button></div>' : '');
}
function kurBasla() {
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); KUR = e; renderKayitlar(); });
  window.addEventListener('appinstalled', function () { KUR = null; toast('Program ana ekrana eklendi.'); renderKayitlar(); });
  if (window.claude || !('serviceWorker' in navigator) || !/^https?:$/.test(location.protocol)) return;
  var eski = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', function () {
    if (eski) toast('Programın yeni sürümü geldi.', 12000, 'Yenile', function () { location.reload(); });
    eski = true;
  });
  navigator.serviceWorker.register('sw.js').then(null, function () {});
}
