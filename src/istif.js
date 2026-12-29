/* Dökme rolik (kumaş topu) istifi ve yük sabitleme hesabı. Birim cm ve kg; eksenler motor.js ile aynı (x kabinden kapıya, y soldan sağa, z zeminden yukarı).
   Rolik dorse boyunca yatar. Kalınlar önce, inceler sonra dizilir; her rolik bulabildiği en alçak SAĞLAM yere oturur:
   düz bir yüzeye, iki roliğin arasına ya da bir rolikle yandaki direğin (kapağın, duvarın) arasına.
   Yerleşim yalnızca dört işlem ve karekökle hesaplanır: aynı yük her cihazda aynı dizilir. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.TirIstif = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var PAY = 0.03, DEG = 0.06, YAN = 0.05, ENAZ = 5;   // yuvarlamadan gelen iç içe geçme payı · değiyor sayılan aralık · yandan tutmuş sayılmak için gereken en az eğim (yaklaşık 3 derece) · dayanak sayılan en kısa temas boyu

  function kes(a0, a1, b0, b1) { return Math.min(a1, b1) - Math.max(a0, b0); }
  function r2(v) { return Math.round(v * 100) / 100; }
  function sayi(a, b) { return a - b; }

  /* ---------- dayanak ---------- */
  // Bir yandaki dayanaklar roliğin iki yarısını da tutuyor mu? ar: [[başı, sonu], …] dayanağın boyuna aralıkları
  function boyuTutar(ar, xa, xb) {
    if (!ar.length) return false;
    var ilk = Infinity, son = -Infinity, uc = -Infinity, top = 0, B = xb - xa;
    ar.sort(function (p, q) { return p[0] - q[0]; });
    for (var i = 0; i < ar.length; i++) {
      var a = ar[i][0], b = ar[i][1];
      if (b <= a) continue;
      ilk = Math.min(ilk, a); son = Math.max(son, b);
      if (b > uc) { top += b - Math.max(a, uc); uc = b; }
    }
    return ilk <= xa + 0.3 * B && son >= xb - 0.3 * B && top >= 0.45 * B;
  }
  /* c: { x0, x1, y, z, r, id } roliği yerinde durur mu? C: yakınındaki rolikler, K: kutular. Hem soldan hem sağdan tutulmalı, alttan taşınmalı.
     Dönen: null (durmaz) ya da kendi cinsinden kaçıncı katta olduğu. */
  function tutunur(c, C, K, yL, yR) {
    if (c.z - c.r < DEG) return 1;
    var sol = [], sag = [], kalk = 0, kat = 1, ayak = Math.min(3, c.r / 3), orta = [], i, a, b;
    function ustunde(k, y, l) {   // k kutusunun üst yüzü roliğin altında, y hizasında: dayandığı boylar l'ye eklenir
      if (!k.ust || Math.abs(c.z - c.r - k.z - k.dz) >= DEG || y < k.y - PAY || y > k.y + k.dy + PAY || b - a < ENAZ) return;
      if (l === orta) { orta.push([a, b]); return; }
      orta.forEach(function (o) { var p = Math.max(a, o[0]), q = Math.min(b, o[1]); if (q > p) l.push([p, q]); });
    }
    for (i = 0; i < K.length; i++) { a = Math.max(c.x0, K[i].x); b = Math.min(c.x1, K[i].x + K[i].dx); ustunde(K[i], c.y, orta); }
    if (orta.length) kalk = 1;   // ortası düz bir yüzeye basıyor
    for (i = 0; i < K.length; i++) {
      var k = K[i];
      a = Math.max(c.x0, k.x); b = Math.min(c.x1, k.x + k.dx);
      if (b - a < ENAZ) continue;
      if (kalk) { ustunde(k, c.y - ayak, sol); ustunde(k, c.y + ayak, sag); }
      if (k.yan && c.z > k.z && c.z < k.z + k.dz - 1) {   // kutunun yan yüzüne yaslanıyor
        if (Math.abs(c.y - c.r - k.y - k.dy) < DEG) sol.push([a, b]);
        if (Math.abs(c.y + c.r - k.y) < DEG) sag.push([a, b]);
      }
    }
    for (i = 0; i < C.length; i++) {
      var q = C[i], dy = c.y - q.y, dz = c.z - q.z, s = q.r + c.r, d2 = dy * dy + dz * dz;
      if (dz <= 0 || d2 > (s + DEG) * (s + DEG)) continue;
      a = Math.max(c.x0, q.x0); b = Math.min(c.x1, q.x1);
      if (b - a <= 0.5) continue;
      var d = Math.sqrt(d2), ny = dy / d, nz = dz / d;
      if (nz < 0.12) continue;
      if (q.ustYok && q.id !== c.id && nz > 0.3) return null;   // kendi cinsini kat sınırı belirler
      if (q.id === c.id) kat = Math.max(kat, q.kat + 1);
      if (b - a < ENAZ) continue;
      if (ny > YAN) sol.push([a, b]); else if (ny < -YAN) sag.push([a, b]);   // tam tepesindeyse iki yana da yuvarlanabilir: yan dayanak sayılmaz
      kalk = Math.max(kalk, nz);
    }
    if (kalk < 0.12) return null;
    if (Math.abs(c.y - c.r - yL) < DEG) sol.push([c.x0, c.x1]);
    if (Math.abs(c.y + c.r - yR) < DEG) sag.push([c.x0, c.x1]);
    return boyuTutar(sol, c.x0, c.x1) && boyuTutar(sag, c.x0, c.x1) ? kat : null;
  }

  /* ---------- indirme sırası ---------- */
  // q, p'den sonra inecek. p'nin neresini kapatıyor: 8 üstünü · 4 kapı tarafını · 1 solunu · 2 sağını · 0 hiçbirini. p, q: { x0,x1,y0,y1,z0,z1, y,z (ortası), r (kutuda 0) }
  function engel(p, q) {
    if (kes(p.x0, p.x1, q.x0, q.x1) > (p.r || q.r ? 0.5 : 0.001)) {
      if (kes(p.y0, p.y1, q.y0, q.y1) > 0.5 && q.z > p.z && (p.r && q.r ? Math.abs(p.y - q.y) < p.r + q.r - 0.5 : p.r ? q.z0 > p.z : q.r ? q.z > p.z1 : q.z0 > p.z1 - 0.05)) return 8;
      return kes(p.z0, p.z1, q.z0, q.z1) > 0.5 ? (q.y < p.y ? 1 : 2) : 0;
    }
    if (q.x0 < p.x1 - 0.5) return 0;
    if (p.r && q.r) { var s = p.r + q.r - 0.5; return (p.y - q.y) * (p.y - q.y) + (p.z - q.z) * (p.z - q.z) < s * s ? 4 : 0; }
    if (!p.r && !q.r) return kes(p.y0, p.y1, q.y0, q.y1) > 0.05 && kes(p.z0, p.z1, q.z0, q.z1) > 0.05 ? 4 : 0;
    var c = p.r ? p : q, k = p.r ? q : p, y = Math.max(k.y0, Math.min(c.y, k.y1)) - c.y, z = Math.max(k.z0, Math.min(c.z, k.z1)) - c.z;
    return y * y + z * z < (c.r - 0.5) * (c.r - 0.5) ? 4 : 0;
  }
  // p çıkamaz mı: üstü kapalı ya da ulaşılacağı her yön (kapı tarafı; yanlar açılıyorsa sol ve sağ da) kapalı. f: engel() sonuçlarının toplamı
  function cikamaz(f, side) { return !!(f & 8) || (side ? (f & 7) === 7 : !!(f & 4)); }
  function parca(q) { return { x0: q.x0, x1: q.x1, y0: q.y - q.r, y1: q.y + q.r, z0: q.z - q.r, z1: q.z + q.r, y: q.y, z: q.z, r: q.r }; }
  function kutuParca(b) { return { x0: b.x, x1: b.x + b.dx, y0: b.y, y1: b.y + b.dy, z0: b.z, z1: b.z + b.dz, y: b.y + b.dy / 2, z: b.z + b.dz / 2, r: 0 }; }

  /* ---------- tek deneme: rolikleri dorsenin ilk X santimine diz ---------- */
  /* o: { L, x0, zMax, yL, yR, order, side, kutu:[{x,y,z,dx,dy,dz,ust,yan,order,done,ustKg,kg,nx,ny,nz}], rolik:[önceden duran rolikler],
          tur:[{id,D,B,kg,adet,zemin,ustYok,kat}] }  (tur sırasıyla dizilir)
     kutu.ust: üstüne rolik konabilir · kutu.yan: yan yüzüne rolik yaslanabilir */
  // o.az: rolikten sonra yüklenecek kutu yalnızca engeldir, yanı ve ucu rolik için yer önermez. Böylece kutular rolikten sonra dizilmişken de aynı yığın çıkar.
  function sonraKutu(o, b) { return o.az && b.order < o.order; }
  function dene(o, X) {
    var R = o.rolik.slice(), yeni = [], kalan = {}, kalanN = 0, kalanV = 0, sonraki = Infinity, xs = [], enR = 5, t, r, K, E, UK, i;
    o.tur.forEach(function (q) { enR = Math.max(enR, q.D / 2); });
    R.forEach(function (q) { enR = Math.max(enR, q.r); });
    var g = 2 * enR, NZ = Math.ceil(o.zMax / g) + 2;
    function bas(x) {   // roliğin başlayabileceği yer
      x = r2(Math.max(x, o.x0));
      for (var a = 0; a < xs.length; a++) if (Math.abs(xs[a] - x) < 0.02) return;
      xs.push(x); xs.sort(sayi);
    }
    bas(o.x0);
    o.kutu.forEach(function (b) { if (!sonraKutu(o, b)) { bas(b.x + b.dx); if (b.ust) bas(b.x); } });
    R.forEach(function (q) { bas(q.x1); });
    // Üstüne binecek ağırlığı sınırlı kutular: her parçanın üstünde biriken rolik ağırlığı
    UK = o.kutu.filter(function (b) { return b.ustKg > 0 && b.ust; }).map(function (b) {
      var y = []; for (var a = 0; a < b.nx * b.ny; a++) y.push(b.yuk ? b.yuk[a] || 0 : 0);
      return { b: b, y: y, sinir: b.ustKg - (b.nz - 1) * b.kg };
    });
    R.forEach(function (q) { agirlik(q, q.kg || 0, true); });
    // Yanları açılan dorsede mal yandan da iner: bir roliğin ya da daha önce inecek bir malın bütün yönleri sonra inecek malla kapanmamalı
    var gec = [], erken = [];
    if (o.side) o.kutu.map(function (b) { return [b.order, kutuParca(b)]; }).concat(R.map(function (q) { return [q.order, parca(q)]; })).forEach(function (a) {
      if (a[0] > o.order) gec.push(a[1]); else if (a[0] < o.order) erken.push(a[1]);
    });
    erken.forEach(function (p) {
      p.f = 0;
      o.kutu.forEach(function (b) { if (b.order >= o.order) p.f |= engel(p, kutuParca(b)); }); R.forEach(function (q) { if (q.order >= o.order) p.f |= engel(p, parca(q)); });
    });
    function yolAcik(c) {
      if (!gec.length && !erken.length) return true;
      var p = parca(c), f = 0, a;
      for (a = 0; a < gec.length; a++) { f |= engel(p, gec[a]); if (cikamaz(f, true)) return false; }
      for (a = 0; a < erken.length; a++) if (!cikamaz(erken[a].f, true) && cikamaz(erken[a].f | engel(erken[a], p), true)) return false;
      return true;
    }
    // q roliği kutuların taşıyacağından ağır mı? yaz: ağırlığı işle
    function agirlik(q, kg, yaz) {
      if (!(kg > 0)) return true;
      for (var a = 0; a < UK.length; a++) {
        var b = UK[a].b, cx = b.dx / b.nx, cy = b.dy / b.ny;
        if (q.z < b.z + b.dz || kes(q.x0, q.x1, b.x, b.x + b.dx) <= 0 || kes(q.y - q.r, q.y + q.r, b.y, b.y + b.dy) <= 0) continue;
        for (var m = 0; m < b.nx; m++) for (var n = 0; n < b.ny; n++) {
          var ox = kes(q.x0, q.x1, b.x + m * cx, b.x + (m + 1) * cx), oy = kes(q.y - q.r, q.y + q.r, b.y + n * cy, b.y + (n + 1) * cy);
          if (ox <= 0 || oy <= 0) continue;
          var w = kg * ox * oy / ((q.x1 - q.x0) * 2 * q.r);
          if (yaz) UK[a].y[m * b.ny + n] += w; else if (UK[a].y[m * b.ny + n] + w > UK[a].sinir + 1e-9) return false;
        }
      }
      return true;
    }
    // Bu türün giremeyeceği yerler. Kutunun altı ve (üstüne rolik konmuyorsa) üstü kapalıdır; durak sırası için kabin ya da kapı tarafı da kapanır.
    function yasaklar() {
      var out = [];
      o.kutu.forEach(function (b) {
        var once = b.order < o.order, x1 = b.x + b.dx, y1 = b.y + b.dy, z1 = b.z + b.dz;
        out.push([b.x, x1, b.y, y1, 0, b.ust && !t.zemin && !once ? z1 : 1e9]);
        if (o.side) return;
        if (b.order > o.order || b.done) out.push([-1, b.x, b.y, y1, b.z, z1]);
        if (once) out.push([x1, 1e9, b.y, y1, b.z, z1]);
      });
      return out;
    }
    /* Bir başlangıç yeri için dorsenin kesiti: o boya denk gelen rolikler (ızgarada), kutular ve denenecek yerler (en alçak olan başta) */
    function kesit(xa) {
      var xb = xa + t.B, k = { x: xa, xb: xb, ag: [], ad: [], en: null, hazir: false };
      k.E = E.filter(function (e) { return kes(xa, xb, e[0], e[1]) > 0.05; });
      k.K = o.kutu.filter(function (b) { return kes(xa, xb, b.x, b.x + b.dx) > 0.5; });
      k.yuz = [0]; k.dik = [o.yL + r, o.yR - r];
      k.K.forEach(function (b) {
        var h = b.z + b.dz;
        if (b.ust && !t.zemin && b.order >= o.order && k.yuz.indexOf(h) < 0) k.yuz.push(h);
        if (!sonraKutu(o, b)) k.dik.push(b.y - r, b.y + b.dy + r);
      });
      k.arka = o.side ? [] : R.filter(function (q) { return (q.order > o.order || q.done) && q.x0 >= xb - 0.5; });
      k.on = R.filter(function (q) { return q.order < o.order && (kes(xa, xb, q.x0, q.x1) > 0.5 || (!o.side && q.x1 <= xa + 0.5)); });
      k.ustte = R.filter(function (q) { return q.order > o.order && kes(xa, xb, q.x0, q.x1) > 0.5; });
      k.yuz.forEach(function (h) { k.dik.forEach(function (y) { aday(k, y, h + r); }); });
      R.forEach(function (q) { if (kes(xa, xb, q.x0, q.x1) > 0.05) daire(k, q); });
      return k;
    }
    function hucre(k, y, z) { var c = Math.floor((y - o.yL) / g) * NZ + Math.floor(z / g); return k.ag[c] || (k.ag[c] = []); }
    function yakin(k, y, z, n, f) {
      var a = Math.floor((y - o.yL) / g), b = Math.floor(z / g), p, q, c, m;
      for (p = Math.max(0, a - n); p <= a + n; p++) for (q = Math.max(0, b - n); q <= b + n && q < NZ; q++) {
        c = k.ag[p * NZ + q];
        if (c) for (m = 0; m < c.length; m++) if (f(c[m]) === false) return false;
      }
      return true;
    }
    // Kesite yeni bir rolik girer: ona değen bütün yerler denenecekler arasına eklenir
    function daire(k, c) {
      var s = c.r + r, d;
      yakin(k, c.y, c.z, 2, function (q) {
        var ra = c.r + r, rb = q.r + r, dy = q.y - c.y, dz = q.z - c.z, d2 = dy * dy + dz * dz;
        if (d2 > (ra + rb) * (ra + rb) || d2 < 0.25) return;
        var u = Math.sqrt(d2), a = (ra * ra - rb * rb + d2) / (2 * u), h2 = ra * ra - a * a;
        if (h2 < 0) return;
        var h = Math.sqrt(h2), my = c.y + dy * a / u, mz = c.z + dz * a / u;
        aday(k, my - dz * h / u, mz + dy * h / u); aday(k, my + dz * h / u, mz - dy * h / u);
      });
      k.dik.forEach(function (y) { d = s * s - (y - c.y) * (y - c.y); if (d > 0) aday(k, y, c.z + Math.sqrt(d)); });
      k.yuz.forEach(function (h) { d = s * s - (h + r - c.z) * (h + r - c.z); if (d > 0) { d = Math.sqrt(d); aday(k, c.y + d, h + r); aday(k, c.y - d, h + r); } });
      hucre(k, c.y, c.z).push(c);
      k.hazir = false;
    }
    // Denenecek yerler ikili yığında durur: önce alçak olan (2 cm'lik basamaklarla), eşitse soldaki
    function kucuk(a, b) { return a.m - b.m || a.y - b.y || a.z - b.z; }
    function aday(k, y, z) {
      if (y - r < o.yL - PAY || y + r > o.yR + PAY || z - r < -PAY || z + r > o.zMax + PAY) return;
      y = r2(y); z = r2(z);
      var a = k.ad, n = a.length, c = { m: Math.round((z - r) / 2), y: y, z: z }, p;
      while (n > 0) { p = (n - 1) >> 1; if (kucuk(a[p], c) <= 0) break; a[n] = a[p]; n = p; }
      a[n] = c;
    }
    function at(a) {
      var c = a.pop(), n = 0, m;
      if (!a.length) return;
      for (;;) {
        m = 2 * n + 1;
        if (m >= a.length) break;
        if (m + 1 < a.length && kucuk(a[m + 1], a[m]) < 0) m++;
        if (kucuk(a[m], c) >= 0) break;
        a[n] = a[m]; n = m;
      }
      a[n] = c;
    }
    function olur(k, c) {
      var y = c.y, z = c.z, a, q, s, C = [], e, qy, qz;
      if (!yakin(k, y, z, 1, function (p) {
        var u = p.r + r, d2 = (p.y - y) * (p.y - y) + (p.z - z) * (p.z - z);
        if (d2 < (u - PAY) * (u - PAY)) return false;
        if (d2 < (u + DEG) * (u + DEG)) C.push(p);
      })) return false;
      for (a = 0; a < k.E.length; a++) {
        e = k.E[a]; qy = Math.max(e[2], Math.min(y, e[3])); qz = Math.max(e[4], Math.min(z, e[5]));
        if ((qy - y) * (qy - y) + (qz - z) * (qz - z) < (r - PAY) * (r - PAY)) return false;
      }
      for (a = 0; a < k.arka.length; a++) { q = k.arka[a]; s = q.r + r - 0.5; if ((q.y - y) * (q.y - y) + (q.z - z) * (q.z - z) < s * s) return false; }
      for (a = 0; a < k.on.length; a++) {   // daha önce inecek roliğin üstüne ve kapı tarafına konmaz
        q = k.on[a]; s = q.r + r - 0.5;
        if (kes(k.x, k.xb, q.x0, q.x1) > 0.5 ? z > q.z && Math.abs(q.y - y) < s : (q.y - y) * (q.y - y) + (q.z - z) * (q.z - z) < s * s) return false;
      }
      for (a = 0; a < k.ustte.length; a++) { q = k.ustte[a]; if (q.z > z && Math.abs(q.y - y) < q.r + r - 0.5) return false; }   // sonra inecek roliğin altına girmez
      if (t.ustYok || t.kat > 0) for (a = 0; a < C.length; a++) {   // üstüne mal konmayan (ya da kat sınırı olan) rolik, duran bir roliğin altındaki boşluğa sokulmaz
        q = C[a]; if (q.z > z && kes(k.x, k.xb, q.x0, q.x1) > 0.5 && (q.z - z) > 0.12 * (q.r + r) && (q.id === t.id ? t.kat > 0 : t.ustYok)) return false;
      }
      c.x0 = k.x; c.x1 = r2(k.xb); c.r = r; c.id = t.id;
      c.kat = tutunur(c, C, k.K, o.yL, o.yR);
      return !!c.kat && !(t.kat > 0 && c.kat > t.kat) && agirlik(c, t.kg, false) && yolAcik(c);
    }
    for (var ti = 0; ti < o.tur.length; ti++) {
      t = o.tur[ti]; r = t.D / 2; K = []; E = yasaklar();
      for (var n = 0; n < t.adet; n++) {
        var en = null, ek = null;
        for (i = 0; i < xs.length; i++) {
          var k = null, j;
          if (xs[i] + t.B > X + 0.01) { if (xs[i] + t.B <= o.L + 0.01) sonraki = Math.min(sonraki, xs[i] + t.B); continue; }
          for (j = 0; j < K.length; j++) if (K[j].x === xs[i]) { k = K[j]; break; }
          if (!k) { k = kesit(xs[i]); K.push(k); }
          if (!k.hazir) { while (k.ad.length && !olur(k, k.ad[0])) at(k.ad); k.en = k.ad[0] || null; k.hazir = true; }
          if (k.en && (!en || k.en.m < en.m)) { en = k.en; ek = k; }
        }
        if (!en) { kalan[t.id] = t.adet - n; kalanN += t.adet - n; kalanV += (t.adet - n) * t.B * t.D * t.D; break; }
        if ((UK.length && !agirlik(en, t.kg, false)) || (erken.length && !yolAcik(en))) { ek.hazir = false; n--; continue; }   // başka boydaki bir rolik kutunun payını bitirmiş ya da son açık yönü kapatmış
        var q = { x0: en.x0, x1: en.x1, y: en.y, z: en.z, r: r, id: t.id, kat: en.kat, kg: t.kg, order: o.order, ustYok: t.ustYok };
        agirlik(q, t.kg, true); R.push(q); yeni.push(q); bas(q.x1);
        erken.forEach(function (p) { p.f |= engel(p, parca(q)); });
        for (i = 0; i < K.length; i++) if (kes(K[i].x, K[i].xb, q.x0, q.x1) > 0.05) daire(K[i], q);
      }
    }
    var son = 0;
    yeni.forEach(function (p) { son = Math.max(son, p.x1); });
    return { R: yeni, kalan: kalan, kalanN: kalanN, kalanV: kalanV * Math.PI / 4, sonraki: sonraki, son: son };
  }

  /* Rolikleri olabildiğince kısa boya sığdırır: boy, hepsi sığana kadar uzatılır; sığınca bir daha kısaltılmaya çalışılır. */
  function yigin(o) {
    var V = 0, enB = 0, alan = Math.max(1, (o.yR - o.yL) * o.zMax), X, x, bos = 0, en = null, d, n, once = -1;
    if (!o.tur.length) return { R: [], kalan: {}, kalanN: 0, son: 0 };
    o.tur.forEach(function (t) { V += t.adet * t.B * t.D * t.D * Math.PI / 4; enB = Math.max(enB, t.B); });
    // Alt sınır: boş kesit alanı 10 cm'lik dilimlerle toplanır; yuvarlak malın en sık istifi hacmin %92'sini geçmez
    for (x = o.x0; x < o.L && bos * 0.92 < V; x += 10) {
      var a = alan;
      o.kutu.forEach(function (b) { if (b.x < x + 5 && b.x + b.dx > x + 5 && !sonraKutu(o, b)) a -= b.dy * Math.max(0, (b.ust ? Math.min(o.zMax, b.z + b.dz) : o.zMax) - b.z); });
      o.rolik.forEach(function (q) { if (q.x0 < x + 5 && q.x1 > x + 5) a -= Math.PI * q.r * q.r; });
      bos += Math.max(0, a) * 10;
    }
    X = Math.min(o.L, Math.max(o.x0 + enB, x));
    for (n = 0; n < 60; n++) {
      d = dene(o, X);
      if (!en || d.kalanN < en.kalanN || (d.kalanN === en.kalanN && d.son < en.son - 0.5)) en = d;
      if (!d.kalanN || X >= o.L - 0.01) break;
      once = X; X = Math.min(o.L, Math.max(isFinite(d.sonraki) ? d.sonraki : o.L, X + 0.8 * d.kalanV / alan));
    }
    for (n = 0; n < 4 && !en.kalanN && en.son - 1 > once && en.son - 1 > o.x0; n++) {
      d = dene(o, en.son - 0.5);
      if (d.kalanN || d.son > en.son - 0.4) break;
      en = d;
    }
    return en;
  }

  /* ---------- yükleme sırası ---------- */
  /* K: kutular kendi sırasıyla [{x,y,z,dx,dy,dz,order}] · U: rolik kümeleri, yerleşme sırasıyla [{id, x0, x1, r, order, P:[[y,z],…]}] · birlestir: aynı maldan aynı boydaki rolikler tek adım olsun · onceki (isteğe bağlı): tıra yüklenmiş kutular
     Kural: önce dayandıkları; bir durağın kutuları, sonra rolikleri; kabin tarafından başlanır. Kapı tarafındaki bir kutu yolunu kapatacaksa rolik ondan önce konur.
     Yerleşme sırasında sonradan gelen ince rolik, üstündeki kalın rolikten sonra da konabilir: aradaki deliğe kapı tarafından sokulur. Hem üstü hem kapı tarafı kapanacak rolik öne alınır.
     Dönen: [{ k: kutu no } | { u: [küme no, …] }, …] */
  function sirala(K, U, birlestir, onceki) {
    var n = U.length, alt = [], ust = [], bekle = [], kutuSon = [], kutuOnce = [], kondu = [], out = [], N = [], ort = [], kap = [], kapK = [], hal = [], i, j, a, b;
    // N: bütün rolikler tek tek · ort[i], kap[i]: i kümesi yüklenince üstü · kapı tarafı kapanan rolikler · kapK[w]: w kutusunun kapı tarafını kapattıkları · hal: 1 üstü, 2 kapı tarafı kapandı
    for (i = 0; i < n; i++) {
      alt.push([]); ust.push([]); bekle.push(0); kutuSon.push(-1); kutuOnce.push(K.length); kondu.push(false); ort.push([]); kap.push([]); U[i].z0 = Infinity; U[i].p0 = N.length;
      for (j = 0; j < U[i].P.length; j++) { U[i].z0 = Math.min(U[i].z0, U[i].P[j][1] - U[i].r); N.push(i); hal.push(0); }
    }
    K.forEach(function () { kapK.push([]); });
    for (i = 0; i < n; i++) for (j = i + 1; j < n; j++) {
      a = U[i]; b = U[j];
      var ox = kes(a.x0, a.x1, b.x0, b.x1) > 0.5, s = a.r + b.r, tasir = false, s1 = (s + DEG) * (s + DEG), s2 = (s - 0.5) * (s - 0.5), m, w;
      for (m = 0; m < a.P.length; m++) for (w = 0; w < b.P.length; w++) {
        var dz = b.P[w][1] - a.P[m][1], dy = b.P[w][0] - a.P[m][0];
        if (dy > s || dy < -s) continue;
        if (ox) {
          if (dz > 0.5 && dy * dy + dz * dz < s1) tasir = true;   // a, b'yi alttan taşıyor
          if (Math.abs(dy) < s - 0.5) { if (dz > 0) ort[j].push(a.p0 + m); else ort[i].push(b.p0 + w); }
        } else if (dy * dy + dz * dz < s2) {   // önünde boyu kadar boşluk kalıyorsa oradan indirilip itilebilir: kapanmış sayılmaz
          if (a.x0 < b.x0) { if (b.x0 - a.x1 < a.x1 - a.x0) kap[j].push(a.p0 + m); } else if (a.x0 - b.x1 < b.x1 - b.x0) kap[i].push(b.p0 + w);
        }
      }
      if (tasir) { ust[i].push(j); alt[j].push(i); bekle[j]++; }
    }
    // Kendisinden sonra gelmesi gereken kutu tıra yüklenmişse o rolik gecikmiştir: ilk fırsatta yüklenir
    function gec(u) { return (onceki || []).some(function (k) { return k.order < u.order || (k.x >= u.x1 - 0.5 && u.P.some(function (p) { return kutuUzak(k, p) < u.r - 0.5; })); }); }
    function kutuUzak(k, p) { var y = Math.max(k.y, Math.min(p[0], k.y + k.dy)) - p[0], z = Math.max(k.z, Math.min(p[1], k.z + k.dz)) - p[1]; return Math.sqrt(y * y + z * z); }
    U.forEach(function (u, m) {
      if (gec(u)) kutuOnce[m] = 0;
      K.forEach(function (k, w) {
        var ox = kes(u.x0, u.x1, k.x, k.x + k.dx) > 0.5;
        if (k.order < u.order) kutuOnce[m] = Math.min(kutuOnce[m], w);   // önce inecek kutu, sonra inecek roliklerden sonra yüklenir (o roliği taşımıyorsa)
        u.P.forEach(function (p, no) {
          var d = kutuUzak(k, p);
          if (!ox && d < u.r - 0.5 && k.x >= u.x1 - 0.5) { if (k.x - u.x1 < u.x1 - u.x0) kapK[w].push(u.p0 + no); kutuOnce[m] = Math.min(kutuOnce[m], w); }
          else if ((k.order >= u.order || (ox && p[1] > k.z + k.dz)) && (ox ? d < u.r + DEG : d < u.r - 0.5 && k.x + k.dx <= u.x0 + 0.5)) kutuSon[m] = Math.max(kutuSon[m], w);
        });
      });
    });
    function kapat(l, bit) { for (var c = 0; c < l.length; c++) hal[l[c]] |= bit; }
    // l kümelerinden, yüklenince dışarıda kalan bir roliğin hem üstünü hem kapı tarafını kapatmayanlar (altındaki ayıklanan da ayıklanır)
    function acik(l) {
      var ek = {}, bizde = {}, out = [], c, d, e, v, yeni, sorun;
      for (c = 0; c < l.length; c++) bizde[l[c]] = 1;
      for (c = 0; c < l.length; c++) {
        sorun = alt[l[c]].some(function (m) { return bizde[m] === 2; }); yeni = {};
        for (d = 0; d < 2 && !sorun; d++) for (v = d ? kap[l[c]] : ort[l[c]], e = 0; e < v.length && !sorun; e++) {
          if (kondu[N[v[e]]] || bizde[N[v[e]]] === 1) continue;
          yeni[v[e]] = (yeni[v[e]] || ek[v[e]] || hal[v[e]]) | (d ? 2 : 1);
          sorun = yeni[v[e]] === 3 && hal[v[e]] !== 3;
        }
        if (sorun) bizde[l[c]] = 2; else { out.push(l[c]); for (e in yeni) ek[e] = yeni[e]; }
      }
      return out;
    }
    // Aynı maldan, aynı yerden başlayan rolikler bir takımdır (birlestir yoksa her küme tek başına)
    var takim = [], no = [];
    for (i = 0; i < n; i++) {
      for (j = 0; birlestir && j < takim.length; j++) if (U[takim[j][0]].id === U[i].id && Math.abs(U[takim[j][0]].x0 - U[i].x0) < 0.02) break;
      if (!birlestir || j === takim.length) { takim.push([]); j = takim.length - 1; }
      takim[j].push(i); no.push(j);
    }
    function hazir(t, S) {   // takımdan şimdi yüklenebilecekler (altındakiler yüklü ya da aynı adımda geliyor). tam: takımın kalanının hepsi
      var l = [], kal = 0, say = {}, q = [], m, w, k;
      for (w = 0; w < takim[t].length; w++) { m = takim[t][w]; if (kondu[m] || !S[m]) continue; kal++; say[m] = bekle[m]; if (!bekle[m]) q.push(m); }
      while (q.length) {
        m = q.shift(); l.push(m);
        for (w = 0; w < ust[m].length; w++) { k = ust[m][w]; if (no[k] === t && say[k] !== undefined && --say[k] === 0) q.push(k); }
      }
      return l.length ? { l: l, tam: l.length === kal } : null;
    }
    // Bölümdekiler konunca hem üstü hem kapı tarafı kapanacak rolik bölümde değilse, dayanakları hazır olduğunda o da bölüme alınır. Dönen: yeni gelen oldu mu
    function gomulen(l, S, w) {
      var bit = {}, oldu = false;
      l.forEach(function (m) {
        ort[m].forEach(function (v) { bit[v] = (bit[v] || hal[v]) | 1; });
        kap[m].forEach(function (v) { bit[v] = (bit[v] || hal[v]) | 2; });
      });
      Object.keys(bit).forEach(function (v) {
        var g = N[v], al = [], i;
        if (bit[v] !== 3 || hal[v] === 3 || kondu[g] || S[g]) return;
        for (al.push(g), i = 0; i < al.length; i++) {
          if (kutuSon[al[i]] >= w) return;
          alt[al[i]].forEach(function (m) { if (!kondu[m] && !S[m] && al.indexOf(m) < 0) al.push(m); });
        }
        al.forEach(function (m) { S[m] = true; }); oldu = true;
      });
      return oldu;
    }
    // S içindeki kümeleri kabinden kapıya, bölüm bölüm yükler; en içteki bitmeden kapı tarafındakine geçilmez. O bölümde bütünüyle konabilen takım öne alınır: adım sayısı az kalır.
    // birlestir yoksa verilen sıra korunur.
    function koy(S, sira) {
      for (;;) {
        var en = null, t, h, m, x, z, c, ic = Infinity;
        for (m = 0; m < n && birlestir; m++) if (S[m] && !kondu[m]) ic = Math.min(ic, U[m].x1);
        for (t = 0; t < takim.length; t++) {
          h = hazir(t, S);
          if (!h) continue;
          x = U[h.l[0]].x0; z = Infinity; c = birlestir ? acik(h.l) : h.l; m = c.length;
          if (m && m < h.l.length) { h.l = c; h.tam = false; }
          h.kap = m ? 0 : 1;
          for (m = 0; m < h.l.length; m++) z = Math.min(z, U[h.l[m]].z0);
          h.k = birlestir ? [h.kap, x < ic - 0.5 ? -1 : x, h.tam ? 0 : 1, x, Math.round(z / 2), U[h.l[0]].P[0][0]] : [t];
          for (c = 0, m = 0; en && m < h.k.length && !c; m++) c = h.k[m] - en.k[m];
          if (!en || c < 0) en = h;
          if (!birlestir) break;
        }
        if (!en) return;
        if (en.kap && gomulen(en.l, S, sira)) continue;
        en.l.forEach(function (m) { kondu[m] = true; kapat(ort[m], 1); kapat(kap[m], 2); ust[m].forEach(function (w) { bekle[w]--; }); });
        out.push({ u: en.l });
      }
    }
    K.forEach(function (k, w) {
      var S = [], q = [], m;
      for (m = 0; m < n; m++) if (!kondu[m] && kutuOnce[m] <= w && kutuSon[m] < w) { S[m] = true; q.push(m); }
      for (m = birlestir ? 0 : S.length - 1; m-- > 0;) if (!kondu[m] && !S[m] && kutuSon[m] < w) { S[m] = true; q.push(m); }   // verilen sıra korunur: öndekiler geride bırakılmaz
      while (q.length) alt[q.pop()].forEach(function (m2) { if (!kondu[m2] && !S[m2]) { S[m2] = true; q.push(m2); } });   // altındakiler de birlikte
      for (m = 0; m < n; m++) if (S[m] && kutuSon[m] >= w) { S[m] = false; }   // dayandığı kutu daha gelmedi
      if (S.length) koy(S, w);
      out.push({ k: w }); kapat(kapK[w], 2);
    });
    var hep = []; for (i = 0; i < n; i++) hep.push(true);
    koy(hep, K.length);
    for (i = 0; i < n; i++) if (!kondu[i]) out.push({ u: [i] });
    return out;
  }

  /* ---------- sabitleme ---------- */
  var TAKOZ = 20, CUBUK = 5;   // takozun kenarı · ştanganın kalınlığı

  // Yana dayanan, kapağın üstünde kalan rolikler: direk ya da baba tutmazsa demirlerin arasından çadıra yaslanır
  function yanda(R, T, yan) { return R.filter(function (q) { return q.z > T.kapak - 1 && (yan ? T.yR - q.y - q.r < 3 : q.y - q.r - T.yL < 3); }); }
  // Rolik, boyu içindeki dikmelere (direk, baba) yeterince dayanıyor mu: en az "destek" tane ve ortası ilkiyle sonuncusunun arasında. Kısa roliğe (90 cm'den kısa) biri yeter.
  function dayali(q, dik, destek) {
    var B = q.x1 - q.x0, m = (q.x0 + q.x1) / 2, v = dik.filter(function (x) { return x > q.x0 + 0.04 * B && x < q.x1 - 0.04 * B; });
    if (B < 90 || destek < 2) return v.length > 0 && Math.min.apply(null, v.map(function (x) { return Math.abs(x - m); })) < 0.36 * B;
    return v.length >= destek && v[0] < m && v[v.length - 1] > m;
  }
  /* Direk yerleri: her baba arasına eşit aralıkla, iki yana karşılıklı. Sayı, yana dayanan her rolik yeterince dikmeye denk gelene kadar artar; hiçbir roliğe değmeyen direk konmaz. */
  function direkler(yan, T) {
    var i, n, k, x0 = Infinity, x1 = 0, bos = [], ic = T.baba.slice(1, -1), v = [];
    if (!yan.length) return v;
    yan.forEach(function (q) { x0 = Math.min(x0, q.x0); x1 = Math.max(x1, q.x1); });
    for (i = 0; i + 1 < T.baba.length; i++) if (kes(x0, x1, T.baba[i], T.baba[i + 1]) > 1) bos.push([T.baba[i], T.baba[i + 1]]);
    for (n = 1; n <= 12; n++) {
      v = [];
      for (i = 0; i < bos.length; i++) for (k = 1; k <= n; k++) { var x = Math.round((bos[i][0] + (bos[i][1] - bos[i][0]) * k / (n + 1)) * 10) / 10; if (x > x0 && x < x1) v.push(x); }
      if (yeter(v)) break;
    }
    function yeter(l) { var dik = l.concat(ic).sort(sayi); return yan.every(function (q) { return dayali(q, dik, T.destek); }); }
    return v.filter(function (p) { return yan.some(function (q) { var B = q.x1 - q.x0; return p > q.x0 + 0.04 * B && p < q.x1 - 0.04 * B; }); });
  }
  // Üstü açık her roliğin orta bölümünden bir gırgır geçer. En az sayıda kayışla hepsi tutulur; dolu: denk gelmemesi gereken yerler (direk, baba)
  function girgirlar(R, dolu) {
    var ist = [], G = [];
    R.forEach(function (q) {
      var B = q.x1 - q.x0;
      for (var i = 0; i < R.length; i++) { var p = R[i]; if (p.z > q.z && Math.abs(p.y - q.y) < p.r + q.r * 0.5 && kes(p.x0, p.x1, q.x0, q.x1) > 0.4 * B) return; }
      ist.push({ a: q.x0 + 0.18 * B, b: q.x1 - 0.18 * B, a2: q.x0 + 0.105 * B, b2: q.x1 - 0.105 * B, m: (q.x0 + q.x1) / 2 });
    });
    function yer(d) {   // ortak bölümün içinde, tuttuğu roliklerin ortalarına en yakın boş yer. Kısa rolikte direklerin arası darsa roliğin ucuna biraz daha yaklaşılır
      var m = Math.max(d.a, Math.min(d.b, d.t / d.n)), en = { x: Math.round((d.a + d.b) * 5) / 10, c: Infinity, uz: 0 };
      function bak(a, b) {
        for (var x = Math.ceil(a); x <= b; x++) {
          var uz = Infinity; dolu.forEach(function (v) { uz = Math.min(uz, Math.abs(v - x)); });
          var c = Math.abs(x - m) + (uz < 10 ? 5000 - 300 * uz : 0);   // direğe 10 cm'den yakınsa önce ondan uzaklaşmaya bakılır
          if (c < en.c) en = { x: x, c: c, uz: uz };
        }
      }
      bak(d.a, d.b);
      if (en.uz < 8) bak(d.a2, d.b2);
      return en;
    }
    ist.sort(function (p, q) { return p.b - q.b || p.a - q.a; });
    ist.forEach(function (s) {   // önce biten bölümün sonundan geçen kayış, orayı içine alan bütün bölümleri tutar
      var d = G[G.length - 1], b = d && { a: Math.max(d.a, s.a), b: d.b, a2: Math.max(d.a2, s.a2), b2: Math.min(d.b2, s.b2), t: d.t + s.m, n: d.n + 1 };
      if (d && b.a <= b.b && yer(b).uz >= 8) G[G.length - 1] = b; else G.push({ a: s.a, b: s.b, a2: s.a2, b2: s.b2, t: s.m, n: 1 });
    });
    return G.map(function (d) { return yer(d).x; }).filter(function (x, i, l) { return l.indexOf(x) === i; });   // iki bölüm aynı yeri seçtiyse tek kayış ikisini de tutar
  }
  // Verilen boyda kayışın geçtiği hat: bir yandaki kancadan yükün üstünden öbür yandaki kancaya
  function kayisHatti(x, R, K, W) {
    var p = [[0.6, 2], [W - 0.6, 2]], h = [], i;
    R.forEach(function (q) { if (x > q.x0 && x < q.x1) for (i = 0; i <= 24; i++) p.push([q.y + q.r * Math.cos(i / 24 * Math.PI), q.z + q.r * Math.sin(i / 24 * Math.PI)]); });
    K.forEach(function (b) { if (x > b.x && x < b.x + b.dx) p.push([b.y, b.z + b.dz], [b.y + b.dy, b.z + b.dz]); });
    p.sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; });
    p.forEach(function (q) {
      while (h.length > 1) { var a = h[h.length - 2], b = h[h.length - 1]; if ((b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0]) >= 0) h.pop(); else break; }
      h.push(q);
    });
    return h.map(function (q) { return [r2(q[0]), r2(q[1])]; });
  }
  /* Demirin üstüne konan malın altı: taşan kenarın altına takoz, demirin ucunda çıkıntı varsa gövdeyle palet arasına altlık. */
  function takozlar(K, R) {
    var out = [], dem = K.filter(function (b) { return b.demir; });
    if (!dem.length) return out;
    K.forEach(function (p) {
      if (p.demir || p.z < 1) return;
      var w = p.dx / p.nx, d = p.dy / p.ny;
      for (var i = 0; i < p.nx; i++) for (var j = 0; j < p.ny; j++) {
        var px = p.x + i * w, py = p.y + j * d, alt = dem.filter(function (q) { return Math.abs(q.z + q.dz - p.z) < DEG && kes(q.x, q.x + q.dx, px, px + w) > 1 && kes(q.y, q.y + q.dy, py, py + d) > 1; });
        if (!alt.length) continue;
        var y0 = Infinity, y1 = -Infinity, cik = 0, boy = Math.min(TAKOZ, w / 3), pay = Math.min(10, (w - 2 * boy) / 3);
        alt.forEach(function (q) { y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y + q.dy); cik = Math.max(cik, q.cik || 0); });
        function takoz(x, y, en) {   // altta başka mal varsa takoz onun üstünden başlar
          var z = 0;
          K.forEach(function (b) { if (b.z + b.dz < p.z + DEG && kes(b.x, b.x + b.dx, x, x + boy) > 0.05 && kes(b.y, b.y + b.dy, y, y + en) > 0.05) z = Math.max(z, b.z + b.dz); });
          var dolu = R.some(function (q) { var dy = Math.max(y, Math.min(q.y, y + en)) - q.y, dz = Math.max(z, Math.min(q.z, p.z)) - q.z; return kes(q.x0, q.x1, x, x + boy) > 0.05 && dy * dy + dz * dz < (q.r - DEG) * (q.r - DEG); });
          if (p.z - z > 1 && !dolu) out.push({ tur: 'takoz', x: r2(x), y: r2(y), z: r2(z), dx: r2(boy), dy: r2(en), dz: r2(p.z - z), kutu: p });
        }
        [px + pay, px + w - pay - boy].forEach(function (x) {
          if (py + d - y1 > 10) { var e = Math.min(TAKOZ, py + d - y1 - 1); takoz(x, py + d - e - Math.min(2, py + d - y1 - e), e); }
          if (y0 - py > 10) { var f = Math.min(TAKOZ, y0 - py - 1); takoz(x, py + Math.min(2, y0 - py - f), f); }
          if (cik > 0) { var a0 = Math.max(py, y0), a1 = Math.min(py + d, y1); out.push({ tur: 'altlik', x: r2(x), y: r2(a0 + 1), z: r2(p.z - cik), dx: r2(Math.min(10, boy)), dy: r2(a1 - a0 - 2), dz: r2(cik), kutu: p }); }
        });
      }
    });
    return out;
  }

  /* Bütün sabitleme listesi. T: { L, W, H, tente, kapak, baba:[…], cadir:[…], direk, destek, yL, yR } · K: kutular (step'leriyle) · R: rolikler (step'leriyle)
     once: bu adımdan önce · sonra: bu adımdan sonra yapılır.
     direk: { x, yan (0 sol, 1 sağ), z0, z1, once } · girgir: { x, yer ('rolik'|'demir'), hat, sonra } · stanga: { x, z, yon, kim (mal), sonra, once (varsa: o adımdan önce takılır) } · takoz: { tur, x,y,z,dx,dy,dz, once } */
  function sabitle(T, K, R) {
    var out = { direk: [], girgir: [], stanga: [], takoz: [] }, dem = K.filter(function (b) { return b.demir && b.z < 0.05; }), i;
    function enCok(l, f) { var m = 0; l.forEach(function (q) { m = Math.max(m, f(q)); }); return m; }
    function adim(q) { return q.step; }

    takozlar(K, R).forEach(function (t) { t.once = t.kutu.step; delete t.kutu; out.takoz.push(t); });

    // Gırgır: demirin üstünden, üstüne mal konmadan önce
    var bolum = [];
    dem.slice().sort(function (a, b) { return a.x - b.x; }).forEach(function (b) {
      var s = bolum[bolum.length - 1];
      if (s && b.x < s.x1 - 1) { s.x1 = Math.max(s.x1, b.x + b.dx); s.l.push(b); } else bolum.push({ x0: b.x, x1: b.x + b.dx, l: [b] });
    });
    bolum.forEach(function (s) {
      var uz = s.x1 - s.x0, n = Math.max(2, Math.round(uz / 400)), ustte = K.filter(function (b) { return !b.demir && b.z > 1 && kes(b.x, b.x + b.dx, s.x0, s.x1) > 1; });
      var kat = K.filter(function (b) { return b.demir && kes(b.x, b.x + b.dx, s.x0, s.x1) > 1; });
      for (i = 0; i < n; i++) {
        // takozlardan 4 cm açıkta kalan en yakın yer; araları daha darsa kayışın en rahat sığdığı aralık
        var m = Math.round(s.x0 + uz * (i + 0.5) / n), x = m, bos = -Infinity;
        for (var a = 0; a < 80 && bos < 4; a++) [m - a, m + a].forEach(function (v) {
          var u = 4;
          if (bos >= 4 || v <= s.x0 + 10 || v >= s.x1 - 10) return;
          out.takoz.forEach(function (t) { u = Math.min(u, Math.max(t.x - v, v - t.x - t.dx)); });
          if (u > bos) { bos = u; x = v; }
        });
        out.girgir.push({ x: x, yer: 'demir', hat: kayisHatti(x, [], kat, T.W), sonra: enCok(kat, adim), once: ustte.length ? Math.min.apply(null, ustte.map(adim)) : 0 });
      }
    });

    /* Ştanga: önü ya da arkası boş kalan malın devrilebilecek yüzüne, üst yarısına denk gelen çadır demiri hizasında. Yanındaki mal onun üçte ikisi kadar yüksekse o yüz
       zaten tutulmuştur; kabin duvarına ya da kapıya dayalı yüze gerek yoktur. */
    function komsu(x, yon, y0, y1) {   // y0-y1 arasındaki yüzün önündeki 20 cm'de duran mal, yüzün en az %40'ını hangi yüksekliğe kadar tutuyor
      var l = [], top = 0;
      function bak(a, b, c, d, z) { var o = kes(c, d, y0, y1); if (o > 2 && (yon > 0 ? a < x + 20 && b > x + 1 : b > x - 20 && a < x - 1)) l.push([z, o]); }
      K.forEach(function (b) { bak(b.x, b.x + b.dx, b.y, b.y + b.dy, b.z + b.dz); });
      R.forEach(function (q) { bak(q.x0, q.x1, q.y - q.r, q.y + q.r, q.z + q.r); });
      l.sort(function (a, b) { return b[0] - a[0]; });
      for (var a = 0; a < l.length; a++) { top += l[a][1]; if (top >= 0.4 * (y1 - y0)) return l[a][0]; }
      return 0;
    }
    function bosMu(x, yon) { return yon > 0 ? T.L - x >= 8 : x >= 8; }
    function gecer(x, z) {   // ştanga duvardan duvara uzanır: o hizada başka mal olmamalı
      var e = CUBUK / 2 - 0.05;
      return x > e && x < T.L - e && K.every(function (b) { return kes(x - e, x + e, b.x, b.x + b.dx) <= 0 || kes(z - e, z + e, b.z, b.z + b.dz) <= 0; }) &&
        R.every(function (q) { return kes(x - e, x + e, q.x0, q.x1) <= 0 || Math.abs(q.z - z) >= q.r + e; });
    }
    function yer(x, z0, z1, istek) {   // [z0, z1] arasında ştanganın bağlanacağı yükseklik: tenteli araçta çadır demiri hizası, yukarıdaki yeğdir
      if (z1 <= z0) return null;
      var u = !T.tente || !T.cadir.length ? [istek, z1, z0].map(function (z) { return Math.round(Math.max(z0, Math.min(z1, z))); }) : T.cadir.filter(function (z) { return z > z0 && z < z1; }).reverse();
      u = u.filter(function (z) { return gecer(x, z); });
      return u.length ? u[0] : null;
    }
    function stanga(x, z, yon, kim, sonra) {
      for (var a = 0; a < out.stanga.length; a++) { var s = out.stanga[a]; if (Math.abs(s.x - x) < 8 && Math.abs(s.z - z) < 8) { s.sonra = Math.max(s.sonra, sonra); return; } }
      out.stanga.push({ x: Math.round(x * 10) / 10, z: z, yon: yon, kim: kim, sonra: sonra });
    }
    K.forEach(function (b) {
      var ust = b.z + b.dz;
      if (b.demir || ust < 100) return;
      [[b.x + b.dx, 1], [b.x, -1]].forEach(function (f) {
        if (!bosMu(f[0], f[1])) return;
        var kom = komsu(f[0], f[1], b.y, b.y + b.dy), x = f[0] + f[1] * (CUBUK / 2 + 0.1);
        if (kom - b.z >= (ust - b.z) * 2 / 3) return;
        var z = yer(x, Math.max(kom + 5, b.z + 3), ust - 8, b.z + (ust - b.z) * 0.7);
        if (z !== null) stanga(x, z, f[1], b.item, b.step);
      });
    });
    // Rolik yığınının açık ucu: ortasına bir ştanga; yığın 1,50 metreden yüksekse altına ve üstüne birer
    if (R.length) [1, -1].forEach(function (yon) {
      var x = yon > 0 ? enCok(R, function (q) { return q.x1; }) : -enCok(R, function (q) { return 1e5 - q.x0; }) + 1e5;
      if (!bosMu(x, yon)) return;
      var kom = komsu(x, yon, 0, T.W), uc = R.filter(function (q) { return Math.abs((yon > 0 ? q.x1 : q.x0) - x) < 100; });
      function degen(z) { return uc.filter(function (q) { return Math.abs(q.z - z) < q.r + CUBUK / 2; }); }
      var alt = Infinity, ust = 0; uc.forEach(function (q) { alt = Math.min(alt, q.z - q.r); ust = Math.max(ust, q.z + q.r); });
      alt = Math.max(kom, alt);
      var h = ust - alt, adaylar = T.tente && T.cadir.length ? T.cadir : (h > 150 ? [Math.round(alt + h * 0.35), Math.round(alt + h * 0.75)] : [Math.round(alt + h * 0.55)]);
      adaylar = adaylar.filter(function (z) { return z > kom + 5 && z < ust && degen(z).length; });
      if (!adaylar.length || h < 25) return;
      var sec = h > 150 ? [adaylar[0], adaylar[Math.min(2, adaylar.length - 1)]] : [adaylar.reduce(function (m, z) { return Math.abs(z - alt - h * 0.55) < Math.abs(m - alt - h * 0.55) ? z : m; })];
      sec.forEach(function (z, a) {
        if (a && z === sec[0]) return;
        var d = degen(z), xx = yon > 0 ? -Infinity : Infinity;
        d.forEach(function (q) { xx = yon > 0 ? Math.max(xx, q.x1) : Math.min(xx, q.x0); });
        xx += yon * (CUBUK / 2 + 0.1);
        if (gecer(xx, z)) stanga(xx, z, yon, d[0].id, enCok(uc, adim));
      });
    });

    /* Direk: yalnızca tenteli araçta (kapalı kasanın duvarı roliği zaten tutar). Ştangayla aynı yere gelmesin diye gerekirse birkaç santim kaydırılır. */
    var yan = T.tente && T.direk > 0 ? [yanda(R, T, 0), yanda(R, T, 1)] : [[], []], hepYan = yan[0].concat(yan[1]), dx = direkler(hepYan, T), ic = T.baba.slice(1, -1);
    function yeter(l) { var dik = l.concat(ic).sort(sayi); return hepYan.every(function (q) { return dayali(q, dik, T.destek); }); }
    function uzak(v) { return out.stanga.every(function (s) { return Math.abs(s.x - v) > 9; }); }
    function yanKutu(b, s) { return s ? b.y + b.dy > T.yR + 0.05 : b.y < T.yL - 0.05; }
    function ucta(v) { return K.some(function (b) { var o = kes(v - 5, v + 5, b.x, b.x + b.dx); return o > 0.05 && o < 9.95 && (yanKutu(b, 0) || yanKutu(b, 1)); }); }   // yana dayalı bir malın ucuna biniyor
    var tamam = yeter(dx);
    for (i = dx.length - 1; i >= 0; i--) {
      if (uzak(dx[i]) && !ucta(dx[i])) continue;
      var x0 = dx[i], bul = null, iki = [], ikinci = uzak(x0) ? x0 : null;
      for (var a = 1; a < 30 && !bul; a++) for (var s = -1; s <= 1 && !bul; s += 2) {
        var v = Math.round((x0 + s * a) * 10) / 10, l = dx.slice();
        if (v < 8 || v > T.L - 8 || !uzak(v)) continue;
        if (!iki.length || (iki.length < 2 && (iki[0] - x0) * s < 0)) iki.push(v);
        l[i] = v; if (!tamam || yeter(l)) { if (!ucta(v)) bul = v; else if (ikinci === null) ikinci = v; }
      }
      bul = bul || ikinci;
      if (bul) dx[i] = bul; else Array.prototype.splice.apply(dx, [i, 1].concat(iki));   // kaydırınca bir rolik açıkta kalıyorsa ştanganın iki yanına birer direk
    }
    dx = dx.filter(function (x) { return hepYan.some(function (p) { return x > p.x0 && x < p.x1; }); }).sort(sayi);
    dx.forEach(function (x) {
      for (var s = 0; s < 2; s++) {
        var q = yan[s].filter(function (p) { var B = p.x1 - p.x0; return x > p.x0 + 0.04 * B && x < p.x1 - 0.04 * B; });
        if (!q.length) continue;
        var alt = 0, ust = enCok(q, function (p) { return p.z; }), z1 = null;
        K.forEach(function (b) { if (kes(x - 5, x + 5, b.x, b.x + b.dx) > 0.05 && yanKutu(b, s)) alt = Math.max(alt, b.z + b.dz); });   // yan dolu: direk o malın üstünden başlar
        T.cadir.forEach(function (z) { if (z1 === null && z > ust + 5 && z + 6 - alt >= 40) z1 = z + 6; });   // en üstteki roliği geçen ilk çadır demirine kadar
        z1 = Math.min(T.H, z1 === null ? T.H - 4 : z1);
        if (z1 - alt < 8 || z1 <= ust) continue;
        out.direk.push({ x: x, yan: s, z0: r2(alt), z1: r2(z1), once: Math.min.apply(null, q.map(adim)) });
      }
    });
    out.eksik = [0, 1].some(function (s) {   // yana dayanan bir rolik yeterince dikmeye denk gelmiyor
      return yan[s].some(function (q) { return !dayali(q, ic.concat(out.direk.filter(function (d) { return d.yan === s && q.z > d.z0 && q.z < d.z1; }).map(function (d) { return d.x; })).sort(sayi), T.destek); });
    });

    // Gırgır: roliğin üstünden, o boydaki rolikler bitince
    girgirlar(R, dx.concat(T.baba)).forEach(function (x) {
      var g = R.filter(function (q) { return x > q.x0 && x < q.x1; }), k = K.filter(function (b) { return x > b.x && x < b.x + b.dx; });
      out.girgir.push({ x: x, yer: 'rolik', hat: kayisHatti(x, g, k, T.W), sonra: enCok(g, adim) });
    });
    // Kabin tarafındaki ştanga, dayanacak mal konmadan önce takılır: mal konunca oraya ulaşılmaz. Önündeki yere sonradan mal girecekse beklenir, iş bitince takılır.
    out.stanga.forEach(function (s) {
      if (s.yon > 0) return;
      var ilk = Infinity, on = 0;
      K.forEach(function (b) { if (b.x < s.x - 0.5) on = Math.max(on, b.step); else if (b.x < s.x + 100 && b.z < s.z && b.z + b.dz > s.z) ilk = Math.min(ilk, b.step); });   // altından öne uzanan mal da önündedir
      R.forEach(function (q) { if (q.x0 < s.x - 0.5) on = Math.max(on, adim(q)); else if (q.x0 < s.x + 100 && Math.abs(q.z - s.z) < q.r + CUBUK) ilk = Math.min(ilk, adim(q)); });
      if (ilk < Infinity && on < ilk) s.once = ilk;
    });
    out.girgir.sort(function (a, b) { return a.x - b.x; }); out.stanga.sort(function (a, b) { return a.x - b.x || a.z - b.z; });
    return out;
  }

  return { yigin: yigin, tutunur: tutunur, sirala: sirala, sabitle: sabitle, engel: engel, cikamaz: cikamaz, parca: parca, kutuParca: kutuParca, kes: kes, DEG: DEG };
});
