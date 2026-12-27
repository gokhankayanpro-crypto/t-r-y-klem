/* Karekod (QR, ISO/IEC 18004). Yalnızca ekranda gösterilen bağlantı için: düzeltme düzeyi L, içerik bir düz yazı ile bir büyük harf-rakam parçası.
   Büyük harf-rakam parçası (0-9 A-Z) karakter başına 5,5 bit tutar; düz yazı 8 bit. */
var Karekod = (function () {
  'use strict';
  // L düzeyinde sürüm başına: blok başına düzeltme baytı, blok sayısı
  var DUZ = [7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28, 28, 28, 30, 30, 26, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30];
  var BLOK = [1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8, 8, 9, 9, 10, 12, 12, 12, 13, 14, 15, 16, 17, 18, 19, 19, 20, 21, 22, 24, 25];
  var HARF = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:';
  function hamBit(v) {
    var r = (16 * v + 128) * v + 64, k = Math.floor(v / 7) + 2;
    if (v >= 2) { r -= (25 * k - 10) * k - 55; if (v >= 7) r -= 36; }
    return r;
  }
  function veriBayt(v) { return Math.floor(hamBit(v) / 8) - DUZ[v - 1] * BLOK[v - 1]; }
  function sayacBit(v, harf) { return harf ? (v < 10 ? 9 : v < 27 ? 11 : 13) : (v < 10 ? 8 : 16); }
  function harfBit(n) { return Math.floor(n / 2) * 11 + (n % 2) * 6; }

  // Galois alanı GF(256), 0x11D
  var US = [], LG = [];
  (function () { for (var i = 0, x = 1; i < 255; i++) { US[i] = x; LG[x] = i; x <<= 1; if (x & 256) x ^= 285; } })();
  function carp(a, b) { return a && b ? US[(LG[a] + LG[b]) % 255] : 0; }
  function uretec(n) {
    var g = [1], i, j;
    for (i = 0; i < n; i++) { g.push(0); for (j = g.length - 1; j > 0; j--) g[j] ^= carp(g[j - 1], US[i]); }
    return g.slice(1);
  }
  function duzeltme(veri, g) {
    var r = g.map(function () { return 0; });
    veri.forEach(function (b) { var f = b ^ r.shift(); r.push(0); if (f) g.forEach(function (c, i) { r[i] ^= carp(c, f); }); });
    return r;
  }

  // düz: her karakteri bir bayt olan yazı · harfli: yalnızca HARF içindeki işaretler. Sığmıyorsa null.
  function baytlar(duz, harfli, enCok) {
    var v, b = [], i, top, n = harfli.length;
    for (v = 1; v <= enCok; v++) if ((duz.length ? 4 + sayacBit(v) + duz.length * 8 : 0) + (n ? 4 + sayacBit(v, 1) + harfBit(n) : 0) <= veriBayt(v) * 8) break;
    if (v > enCok) return null;
    function yaz(d, k) { for (var j = k - 1; j >= 0; j--) b.push((d >> j) & 1); }
    if (duz.length) { yaz(4, 4); yaz(duz.length, sayacBit(v)); for (i = 0; i < duz.length; i++) yaz(duz.charCodeAt(i) & 255, 8); }
    if (n) {
      yaz(2, 4); yaz(n, sayacBit(v, 1));
      for (i = 0; i + 1 < n; i += 2) yaz(HARF.indexOf(harfli.charAt(i)) * 45 + HARF.indexOf(harfli.charAt(i + 1)), 11);
      if (n % 2) yaz(HARF.indexOf(harfli.charAt(n - 1)), 6);
    }
    top = veriBayt(v) * 8;
    yaz(0, Math.min(4, top - b.length)); while (b.length % 8) b.push(0);
    var o = [];
    for (i = 0; i < b.length; i += 8) o.push(b.slice(i, i + 8).reduce(function (a, x) { return a * 2 + x; }, 0));
    for (i = 0; o.length < top / 8; i++) o.push(i % 2 ? 17 : 236);
    return { v: v, veri: o };
  }
  // Bloklara böler, her birine düzeltme baytı ekler, sırayla karıştırır
  function karistir(v, veri) {
    var nb = BLOK[v - 1], nd = DUZ[v - 1], ham = Math.floor(hamBit(v) / 8), kisa = Math.floor(ham / nb) - nd, uzun = ham % nb, g = uretec(nd), bl = [], i, j, k = 0, o = [];
    for (i = 0; i < nb; i++) { var d = veri.slice(k, k += kisa + (i >= nb - uzun ? 1 : 0)); bl.push([d, duzeltme(d, g)]); }
    for (j = 0; j <= kisa; j++) for (i = 0; i < nb; i++) if (j < bl[i][0].length) o.push(bl[i][0][j]);
    for (j = 0; j < nd; j++) for (i = 0; i < nb; i++) o.push(bl[i][1][j]);
    return o;
  }
  function hizalar(v) {
    if (v === 1) return [];
    var n = Math.floor(v / 7) + 2, adim = v === 32 ? 26 : Math.ceil((v * 4 + 4) / (n * 2 - 2)) * 2, r = [6], p;
    for (p = v * 4 + 10; r.length < n; p -= adim) r.splice(1, 0, p);
    return r;
  }
  function maske(k, x, y) {
    return (k === 0 ? (x + y) % 2 : k === 1 ? y % 2 : k === 2 ? x % 3 : k === 3 ? (x + y) % 3 : k === 4 ? (Math.floor(x / 3) + Math.floor(y / 2)) % 2 :
      k === 5 ? x * y % 2 + x * y % 3 : k === 6 ? (x * y % 2 + x * y % 3) % 2 : ((x + y) % 2 + x * y % 3) % 2) === 0;
  }
  function ceza(m, n) {
    var p = 0, koyu = 0, x, y, d;
    for (d = 0; d < 2; d++) for (y = 0; y < n; y++) {
      var renk = -1, say = 0, iz = 0;
      for (x = 0; x < n; x++) {
        var c = d ? m[x * n + y] : m[y * n + x];
        if (c === renk) { say++; if (say === 5) p += 3; else if (say > 5) p++; } else { renk = c; say = 1; }
        iz = ((iz << 1) | c) & 2047;
        if (x >= 10 && (iz === 1488 || iz === 93)) p += 40;   // bulma karesine benzeyen dizi: 10111010000 · 00001011101
        if (!d) { koyu += c; if (x && y) { var q = m[y * n + x - 1] + m[(y - 1) * n + x] + m[(y - 1) * n + x - 1] + c; if (q === 0 || q === 4) p += 3; } }
      }
    }
    return p + Math.floor(Math.abs(koyu * 20 - n * n * 10) / (n * n)) * 10;
  }
  // Dönen: { n: kenardaki kare sayısı, m: 0/1 dizisi (satır satır), v: sürüm }. Yazı enCok sürümüne sığmıyorsa null.
  function yap(duz, harfli, enCok) {
    var q = baytlar(duz || '', harfli || '', enCok || 40);
    if (!q) return null;
    var v = q.v, n = v * 4 + 17, m = [], s = [], i, j, x, y, h = hizalar(v);
    for (i = 0; i < n * n; i++) { m[i] = 0; s[i] = 0; }
    function koy(a, b, c) { m[b * n + a] = c ? 1 : 0; s[b * n + a] = 1; }
    for (i = 0; i < n; i++) { koy(6, i, i % 2 === 0); koy(i, 6, i % 2 === 0); }
    [[3, 3], [n - 4, 3], [3, n - 4]].forEach(function (k) {
      for (y = -4; y <= 4; y++) for (x = -4; x <= 4; x++) {
        var d = Math.max(Math.abs(x), Math.abs(y)), a = k[0] + x, b = k[1] + y;
        if (a >= 0 && a < n && b >= 0 && b < n) koy(a, b, d !== 2 && d !== 4);
      }
    });
    h.forEach(function (a, ia) {
      h.forEach(function (b, ib) {
        if ((!ia && !ib) || (!ia && ib === h.length - 1) || (ia === h.length - 1 && !ib)) return;
        for (y = -2; y <= 2; y++) for (x = -2; x <= 2; x++) koy(a + x, b + y, Math.max(Math.abs(x), Math.abs(y)) !== 1);
      });
    });
    function bicim(k) {
      var d = 8 | k, r = d, b, t;   // L düzeyi: 01
      for (t = 0; t < 10; t++) r = (r << 1) ^ ((r >> 9) * 1335);
      b = ((d << 10) | r) ^ 21522;
      function bit(t2) { return (b >> t2) & 1; }
      for (t = 0; t <= 5; t++) koy(8, t, bit(t));
      koy(8, 7, bit(6)); koy(8, 8, bit(7)); koy(7, 8, bit(8));
      for (t = 9; t < 15; t++) koy(14 - t, 8, bit(t));
      for (t = 0; t < 8; t++) koy(n - 1 - t, 8, bit(t));
      for (t = 8; t < 15; t++) koy(8, n - 15 + t, bit(t));
      koy(8, n - 8, 1);
    }
    bicim(0);
    if (v >= 7) {
      var r = v;
      for (i = 0; i < 12; i++) r = (r << 1) ^ ((r >> 11) * 7973);
      r = (v << 12) | r;
      for (i = 0; i < 18; i++) { x = n - 11 + i % 3; y = Math.floor(i / 3); koy(x, y, (r >> i) & 1); koy(y, x, (r >> i) & 1); }
    }
    var kod = karistir(v, q.veri), t = 0;
    for (i = n - 1; i >= 1; i -= 2) {
      if (i === 6) i = 5;
      for (j = 0; j < n; j++) for (x = 0; x < 2; x++) {
        var a = i - x, b = ((i + 1) & 2) === 0 ? n - 1 - j : j;
        if (!s[b * n + a] && t < kod.length * 8) { m[b * n + a] = (kod[t >> 3] >> (7 - (t & 7))) & 1; t++; }
      }
    }
    function uygula(k) { for (y = 0; y < n; y++) for (x = 0; x < n; x++) if (!s[y * n + x] && maske(k, x, y)) m[y * n + x] ^= 1; }
    var en = -1, az = Infinity;
    for (i = 0; i < 8; i++) { uygula(i); bicim(i); var c = ceza(m, n); if (c < az) { az = c; en = i; } uygula(i); }
    uygula(en); bicim(en);
    return { n: n, m: m, v: v };
  }
  // Çizim: her zaman beyaz zemin üstüne siyah, çevresinde 4 karelik boşluk
  function svg(q, etiket) {
    var d = '', x, y, k, B = q.n + 8;
    for (y = 0; y < q.n; y++) for (x = 0; x < q.n; x += k) {
      for (k = 1; x + k < q.n && q.m[y * q.n + x + k] === q.m[y * q.n + x]; k++);
      if (q.m[y * q.n + x]) d += 'M' + (x + 4) + ' ' + (y + 4) + 'h' + k + 'v1h-' + k + 'z';
    }
    return '<svg class="qr" viewBox="0 0 ' + B + ' ' + B + '" role="img" aria-label="' + etiket + '" shape-rendering="crispEdges"><path fill="#fff" d="M0 0h' + B + 'v' + B + 'H0z"/><path fill="#000" d="' + d + '"/></svg>';
  }
  return { yap: yap, svg: svg };
})();
