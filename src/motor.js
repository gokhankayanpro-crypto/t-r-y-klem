/* Tır yükleme motoru. Birim: cm ve kg.
   Eksenler: x = kabin (0) → kapı (L), y = sol duvar (0) → sağ duvar (W), z = zemin (0) → tavan (H).
   Yük "blok" olarak dizilir: aynı maldan, aynı duruşta nx sıra × ny yan yana × nz kat.
   Dökme rolik (kumaş topu) kutu değildir: yığını istif.js hesaplar, bloğunda her roliğin yeri (rl) ayrıca yazar. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./istif.js'));
  else root.TirEngine = factory(root.TirIstif);
})(typeof self !== 'undefined' ? self : this, function (I) {
  'use strict';
  var EPS = 1e-6, TOL = 1e-3, TASMA = 80;   // TASMA: demirin üstündeki palet, yanındaki en çok bu genişlikte (cm) boşluğa taşabilir

  function num(v, d) { v = Number(v); return isFinite(v) ? v : (d === undefined ? 0 : d); }
  function nowMs() { return (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now(); }

  // Malın dizilişteki türü: paletli rolik palet gibi, çuval koli gibi, demir "diğer" gibi dizilir
  function dokme(raw) { return raw.kind === 'rolik' && raw.shape !== 'paletli'; }
  function kindOf(raw) {
    if (raw.kind === 'palet' || raw.kind === 'diger' || raw.kind === 'ozel') return raw.kind;
    return raw.kind === 'demir' ? 'diger' : raw.kind === 'rolik' ? (dokme(raw) ? 'rolik' : 'palet') : 'koli';
  }

  /* ---------- duruşlar ---------- */
  // dik: yükseklik yukarı · yan: en ya da boy yukarı · ters: baş aşağı (ölçü olarak dik ile aynı)
  // yon (palet atışı): 'dik' = uzun kenar dorse boyunca, 'yan' = uzun kenar dorse enine
  function orientsOf(raw) {
    var p = Math.max(0, num(raw.pay));
    var A = num(raw.l) + p, B = num(raw.w) + p, C = num(raw.h) + p;
    var dik = raw.dik !== false, yan = !!raw.yan, ters = !!raw.ters, vs = [];
    if (dik || ters || !yan) vs.push(['h', C, A, B]);
    if (yan) { vs.push(['w', B, A, C]); vs.push(['l', A, B, C]); }
    var out = [], seen = {};
    for (var i = 0; i < vs.length; i++) {
      var v = vs[i], pairs = [[v[2], v[3]], [v[3], v[2]]];
      for (var j = 0; j < 2; j++) {
        var dx = pairs[j][0], dy = pairs[j][1], dz = v[1];
        if (raw.yon === 'dik' && dx < dy - EPS) continue;
        if (raw.yon === 'yan' && dy < dx - EPS) continue;
        var key = dx.toFixed(3) + '|' + dy.toFixed(3) + '|' + dz.toFixed(3);
        if (seen[key]) continue;
        seen[key] = 1;
        out.push({ dx: dx, dy: dy, dz: dz, v: v[0] });
      }
    }
    return out;
  }

  /* ---------- arka kapı ---------- */
  // Yandan yüklenmeyen araçta mal arka kapıdan girmeli. Palet, özel yük ve "diğer" kapıdan dizileceği duruşla geçer (forklift çeviremez);
  // koli elde taşınır: en küçük iki ölçüsü kapıya sığıyorsa içeride her duruşta dizilebilir. Kapı ölçüsü 0 ise sınır yok.
  function doorOf(truck) {
    if (!truck || truck.side) return null;
    var w = num(truck.doorW), h = num(truck.doorH);
    if (!(w > 0) && !(h > 0)) return null;
    return { w: w > 0 ? w : Infinity, h: h > 0 ? h : Infinity };
  }
  function passDoor(a, b, door) { return (a <= door.w + TOL && b <= door.h + TOL) || (b <= door.w + TOL && a <= door.h + TOL); }
  function doorOrients(raw, kind, os, door) {
    if (!door) return os;
    if (kind === 'koli') {
      var p = Math.max(0, num(raw.pay)), d = [num(raw.l) + p, num(raw.w) + p, num(raw.h) + p].sort(function (x, y) { return x - y; });
      return passDoor(d[0], d[1], door) ? os : [];
    }
    return os.filter(function (o) { return o.dy <= door.w + TOL && o.dz <= door.h + TOL; });
  }

  function prep(input) {
    var stops = input.stops || [], ord = {}, i, door = doorOf(input.truck);
    for (i = 0; i < stops.length; i++) ord[stops[i].id] = i + 1;
    var items = [], bad = [], rolik = [];
    (input.items || []).forEach(function (raw, idx) {
      var qty = Math.floor(num(raw.qty)), l = num(raw.l), w = num(raw.w), h = num(raw.h);
      if (!(l > 0 && w > 0 && h > 0) || qty < 1) { bad.push(raw.id); return; }
      var p = Math.max(0, num(raw.pay)), kind = kindOf(raw);
      if (kind === 'rolik') {   // l: boy, w: çap
        rolik.push({ id: raw.id, idx: idx, order: ord[raw.stop] || (stops.length + 1), qty: qty, kg: Math.max(0, num(raw.kg)), D: w + p, B: l + p, zemin: !!raw.zemin, ustYok: !!raw.ustYok,
          kat: Math.floor(num(raw.kat)) > 0 ? Math.floor(num(raw.kat)) : (raw.ustYok ? 1 : 0), pv: (l + p) * (w + p) * (w + p) * Math.PI / 4, girer: !door || passDoor(w + p, w + p, door) });
        return;
      }
      items.push({
        id: raw.id, idx: idx, stop: raw.stop, order: ord[raw.stop] || (stops.length + 1),
        kind: kind, demir: raw.kind === 'demir', cik: Math.max(0, num(raw.cik)), cuval: raw.kind === 'cuval', sq: kind === 'koli', ustKg: Math.max(0, num(raw.ustKg)),
        qty: qty, kg: Math.max(0, num(raw.kg)), ustYok: !!raw.ustYok, zemin: !!raw.zemin,
        // "Üstüne mal konmaz": kat sayısı yazılmadıysa mal tek kat dizilir (kendi cinsi de üstüne konmaz); yazıldıysa kendi cinsinden en çok o kadar kat olur.
        kat: Math.floor(num(raw.kat)) > 0 ? Math.floor(num(raw.kat)) : (raw.ustYok ? 1 : 0), yanMax: Math.max(0, Math.floor(num(raw.yanMax))), pv: (l + p) * (w + p) * (h + p),
        orients: doorOrients(raw, kind, orientsOf(raw), door)   // kapıdan girmeyen duruşlar çıkar; hiçbiri girmiyorsa mal sığmayanlara düşer
      });
    });
    return { items: items, rolik: rolik, bad: bad };
  }

  function rankOf(it) { return it.ustYok ? 3 : (it.kind === 'diger' || it.kind === 'ozel' || it.zemin) ? 0 : it.kind === 'palet' ? 1 : 2; }

  /* Bir mal, verilen tabanın (alttaki bloklar) üstüne konabilir mi? Dönen değer: konabilecek en fazla kat (0 = konamaz). */
  function restLimit(it, z, sup, rules) {
    var lim = it.kat > 0 ? it.kat : 1e9;
    if (z < TOL) return lim;
    var below = 0;
    for (var i = 0; i < sup.length; i++) {
      var b = sup[i], bi = b.item;
      var same = bi.id === it.id;
      if (it.zemin && !same) return 0;   // başka malın üstüne konmaz; kendi cinsinin üstüne (kat sınırı kadar) konabilir
      if (bi.ustYok && !same) return 0;
      if (it.kind !== 'koli' && bi.kind === 'koli') return 0;
      if (it.kind !== 'koli' && !bi.demir && it.kg > 0 && bi.kg > 0 && it.kg > bi.kg + EPS) return 0;   // demir taşır: üstündeki palet tek demirden ağır olabilir
      if (rules.heavy && it.kind === 'koli' && bi.kind === 'koli' && it.kg > 0 && bi.kg > 0 && it.kg > 2 * bi.kg + EPS) return 0;
      if (same) below = Math.max(below, b.cumKat || b.nz);
    }
    return Math.max(0, lim - below);
  }

  /* ---------- sıra tipleri ve blok seçimi ---------- */
  // cfg.tol: koliler için sıkıştırma payı (cm) · cfg.capS: alttaki malların kaldırabileceği kalan basınç (kg/cm²)
  // Sıkıştırma payı bir sıranın tamamı için (duvardan duvara) verilir. Boşluk dorsenin o yöndeki ölçüsünden kısaysa pay, boşluğun oranı kadar kullanılır;
  // böylece yan yana gelen boşluklar payı ayrı ayrı harcayıp toplamda aşamaz.
  function sqAllow(t, ext, whole) { return t > 0 ? t * Math.min(1, ext / (whole || ext)) : 0; }
  // Aynı maldan, bu boşluğun bulunduğu boyda ve katta zaten yan yana duran parça sayısı
  function acrossUsed(blocks, id, S, o) {
    var used = 0;
    for (var i = 0; i < blocks.length; i++) {
      var b = blocks[i];
      if (b.item.id !== id) continue;
      if (b.x + b.dx <= S.x + TOL || b.x >= S.x + o.dx - TOL) continue;
      if (b.z + b.dz <= S.z + TOL || b.z >= S.z + o.dz - TOL) continue;
      used += b.ny;
    }
    return used;
  }
  function rowTypes(it, X, Y, Z, lim, cfg) {
    var rows = [], t = it.sq ? cfg.tol : 0;
    var tx = sqAllow(t, X, cfg.L), ty = sqAllow(t, Y, cfg.W), tz = sqAllow(t, Z, cfg.H);
    var own = (it.ustKg > 0 && it.kg > 0) ? Math.floor(it.ustKg / it.kg + 1e-9) + 1 : 1e9;
    for (var i = 0; i < it.orients.length; i++) {
      var o = it.orients[i];
      var my = Math.floor((Y + ty + TOL) / o.dy), mz = Math.floor((Z + tz + TOL) / o.dz), mx = Math.floor((X + tx + TOL) / o.dx);
      if (it.yanMax > 0) my = Math.min(my, it.yanMax - (cfg.blocks && cfg.S ? acrossUsed(cfg.blocks, it.id, cfg.S, o) : 0));   // "en fazla yan yana": uzun mallar arka arkaya dizilsin
      // Demirin üstünde, kenarı demirden taşan boşluk: palet en az yarısıyla demire basmalı (taşan kenarı takoz taşır), koli taşmaz
      if (cfg.S && cfg.S.kenar !== undefined) my = Math.min(my, Math.floor((cfg.S.kenar - cfg.S.y + TOL) / o.dy + (it.kind === 'koli' ? 0 : 0.5)));
      if (my < 1 || mz < 1 || mx < 1) continue;
      mz = Math.min(mz, lim, own);
      // Sıkışınca parçanın tabanı küçülür, altındakine binen basınç artar: kontrol küçülmüş tabanla yapılır.
      var ey = my * o.dy > Y + TOL ? Y / my : o.dy, ex = mx * o.dx > X + TOL ? X / mx : o.dx;
      if (cfg.capS < 1e17 && it.kg > 0) mz = Math.min(mz, Math.floor(cfg.capS * ex * ey / it.kg + 1e-9));
      if (it.demir) {   // demir yere yayılır: yığının yerden yüksekliği genişliğini geçmez
        var alt = cfg.S && cfg.S.z > TOL ? cfg.S.z : 0;
        mz = Math.min(mz, Math.max(alt ? 0 : 1, Math.floor((my * o.dy - alt + TOL) / o.dz)));
      }
      if (mz < 1) continue;
      var ez = mz * o.dz > Z + TOL ? Z / mz : o.dz;
      rows.push({ o: o, my: my, mz: mz, mx: mx, per: my * mz, fill: (my * ey * mz * ez) / (Y * Z) });
    }
    return rows;
  }

  // n adet malı en kısa boyda yerleştiren sıra karışımı (tam sıralar; son sıra eksik kalabilir).
  function dpPick(rows, n, X) {
    var K = rows.length, m, k;
    var f = new Float64Array(n + 1), cnt = new Int32Array(n + 1), ch = new Int16Array(n + 1);
    for (m = 1; m <= n; m++) {
      var bd = Infinity, bc = 0, bk = -1;
      for (k = 0; k < K; k++) {
        var pm = m - rows[k].per; if (pm < 0) pm = 0;
        var d = f[pm] + rows[k].o.dx, c = cnt[pm] + 1;
        if (d < bd - TOL || (d < bd + TOL && (c < bc || (c === bc && bk >= 0 && rows[k].per > rows[bk].per)))) { bd = d; bc = c; bk = k; }
      }
      f[m] = bd; cnt[m] = bc; ch[m] = bk;
    }
    m = n;
    while (m > 0 && f[m] > X + TOL) m--;
    if (m === 0) return null;
    var full = new Int32Array(K), mm = m, part = -1;
    while (mm > 0) {
      k = ch[mm];
      if (mm >= rows[k].per) { full[k]++; mm -= rows[k].per; } else { part = k; mm = 0; }
    }
    var best = -1;
    for (k = 0; k < K; k++) if (full[k] > 0 && (best < 0 || full[k] * rows[k].per > full[best] * rows[best].per)) best = k;
    if (best < 0) return part >= 0 ? { row: rows[part], partial: true } : null;
    return { row: rows[best], nx: Math.min(full[best], rows[best].mx) };
  }

  function partialShape(r, n, mode, demir) {
    var ny, nz;
    if (demir) {   // demir önce yan yana dizilir; bir denemede de üstü düz kalsın diye eşit katlara bölünür
      nz = Math.min(r.mz, Math.ceil(n / r.my)); ny = Math.min(r.my, Math.floor(n / nz));
      if (mode !== 'columns' || nz * r.o.dz > ny * r.o.dy + TOL) { ny = Math.min(r.my, n); nz = Math.min(r.mz, Math.floor(n / ny)); }
    }
    else if (mode === 'columns') { nz = Math.min(r.mz, n); ny = Math.min(r.my, Math.floor(n / nz)); }
    else { ny = Math.min(r.my, n); nz = Math.min(r.mz, Math.floor(n / ny)); }
    return { ny: ny, nz: nz };
  }

  function itemCand(it, S, win, lim, st, cfg) {
    var n = it.left, X = win.dx, Y = win.dy, Z = win.dz, tx = it.sq ? sqAllow(cfg.tol, X, cfg.L) : 0;
    var rows = rowTypes(it, X, Y, Z, lim, cfg);
    if (!rows.length) return null;
    var i, r, pick = null;
    var fullRows = rows.filter(function (q) { return q.per <= n; });
    if (fullRows.length) {
      if (st.intra === 'dp' && n <= 20000) {
        var d = dpPick(rows, n, X + tx);
        if (d && d.partial) { var ps = partialShape(d.row, n, st.partial, it.demir); pick = { row: d.row, nx: 1, ny: ps.ny, nz: ps.nz }; }
        else if (d) pick = { row: d.row, nx: d.nx, ny: d.row.my, nz: d.row.mz };
      }
      if (!pick) {
        var best = null, bv = null;
        for (i = 0; i < fullRows.length; i++) {
          r = fullRows[i];
          var nx = Math.min(r.mx, Math.floor(n / r.per));
          var key = st.intra === 'fill'
            ? [r.fill, nx * r.per, -nx * r.o.dx]
            : [nx * r.per, -nx * r.o.dx, r.fill];
          if (!best || lexGt(key, bv)) { best = { row: r, nx: nx, ny: r.my, nz: r.mz }; bv = key; }
        }
        pick = best;
      }
    } else {
      var bp = null, bk = null;
      for (i = 0; i < rows.length; i++) {
        r = rows[i];
        var sh = partialShape(r, n, st.partial, it.demir);
        var cnt = sh.ny * sh.nz;
        var k2 = [cnt, -r.o.dx, -(sh.nz * r.o.dz)];
        if (!bp || lexGt(k2, bk)) { bp = { row: r, nx: 1, ny: sh.ny, nz: sh.nz }; bk = k2; }
      }
      pick = bp;
    }
    if (!pick) return null;
    var o = pick.row.o, count = pick.nx * pick.ny * pick.nz;
    // sıkıştırma: sayı × ölçü boşluğu aşıyorsa parçalar boşluğa tam oturacak kadar sıkışmış sayılır
    var e = {
      dx: pick.nx * o.dx > X + TOL ? X / pick.nx : o.dx,
      dy: pick.ny * o.dy > Y + TOL ? Y / pick.ny : o.dy,
      dz: pick.nz * o.dz > Z + TOL ? Z / pick.nz : o.dz
    };
    return {
      it: it, o: o, e: e, nx: pick.nx, ny: pick.ny, nz: pick.nz, count: count,
      vol: count * it.pv, fill: (pick.ny * e.dy * pick.nz * e.dz) / (Y * Z), rank: rankOf(it)
    };
  }

  function lexGt(a, b) {
    for (var i = 0; i < a.length; i++) {
      if (a[i] > b[i] + EPS) return true;
      if (a[i] < b[i] - EPS) return false;
    }
    return false;
  }

  function candBetter(a, b, st) {
    var al = a.rank === 3, bl = b.rank === 3;
    if (al !== bl) return !al;
    if (st.inter === 'class') {
      if (a.rank !== b.rank) return a.rank < b.rank;
      return lexGt([a.vol, a.fill], [b.vol, b.fill]);
    }
    if (st.inter === 'fill') return lexGt([Math.round(a.fill * 50), a.vol], [Math.round(b.fill * 50), b.vol]);
    if (st.inter === 'piece') return lexGt([a.it.pv, a.vol], [b.it.pv, b.vol]);
    return lexGt([a.vol, a.fill, -a.rank], [b.vol, b.fill, -b.rank]);
  }

  /* ---------- indirme sırası: bu boşluğa konan mal, sonra inecek mallarca kapatılmasın ---------- */
  // Arkadan (kapıdan) ulaşılabilen bölüm
  function rearWindow(S, prev) {
    var y1 = S.y + S.dy, z1 = S.z + S.dz;
    for (var i = 0; i < prev.length; i++) {
      var q = prev[i];
      if (q.x + q.dx <= S.x + TOL) continue;
      if (q.y >= y1 - TOL || q.y + q.dy <= S.y + TOL) continue;
      if (q.z >= z1 - TOL || q.z + q.dz <= S.z + TOL) continue;
      var canTop = q.z > S.z + TOL, canSide = q.y > S.y + TOL;
      if (!canTop && !canSide) return null;
      if (canTop && canSide) {
        if ((y1 - S.y) * (q.z - S.z) >= (q.y - S.y) * (z1 - S.z)) z1 = q.z; else y1 = q.y;
      } else if (canTop) z1 = q.z; else y1 = q.y;
    }
    return { dx: S.dx, dy: y1 - S.y, dz: z1 - S.z };
  }
  // Yandan (sol ya da sağ duvardan) ulaşılabilen bölüm
  function sideWindow(S, prev, left) {
    var x1 = S.x + S.dx, z1 = S.z + S.dz;
    for (var i = 0; i < prev.length; i++) {
      var q = prev[i];
      if (left ? (q.y + q.dy > S.y + TOL) : (q.y < S.y + S.dy - TOL)) continue;
      if (q.x >= x1 - TOL || q.x + q.dx <= S.x + TOL) continue;
      if (q.z >= z1 - TOL || q.z + q.dz <= S.z + TOL) continue;
      var canTop = q.z > S.z + TOL, canFront = q.x > S.x + TOL;
      if (!canTop && !canFront) return null;
      if (canTop && canFront) {
        if ((x1 - S.x) * (q.z - S.z) >= (q.x - S.x) * (z1 - S.z)) z1 = q.z; else x1 = q.x;
      } else if (canTop) z1 = q.z; else x1 = q.x;
    }
    return { dx: x1 - S.x, dy: S.dy, dz: z1 - S.z };
  }
  function windowsOf(S, prev, minX, side) {
    if (S.x < minX - TOL) return [];
    var out = [], r = rearWindow(S, prev);
    if (r) out.push(r);
    if (side && (!r || r.dy < S.dy - TOL || r.dz < S.dz - TOL)) {
      var a = sideWindow(S, prev, true), b = sideWindow(S, prev, false);
      if (a) out.push(a);
      if (b && !(a && Math.abs(a.dx - b.dx) < TOL && Math.abs(a.dz - b.dz) < TOL)) out.push(b);
    }
    return out;
  }

  function overlapXY(a, b) {
    var ox = Math.min(a.x + a.dx, b.x + b.dx) - Math.max(a.x, b.x);
    var oy = Math.min(a.y + a.dy, b.y + b.dy) - Math.max(a.y, b.y);
    return (ox > TOL && oy > TOL) ? ox * oy : 0;
  }

  function mergeSpaces(spaces) {
    var merged = true;
    while (merged) {
      merged = false;
      outer:
      for (var i = 0; i < spaces.length; i++) {
        for (var j = i + 1; j < spaces.length; j++) {
          var a = spaces[i], b = spaces[j], m = null;
          if (a.kenar !== b.kenar) continue;
          if (Math.abs(a.z - b.z) > TOL || Math.abs(a.dz - b.dz) > TOL) continue;   // üstünde mal asılı duran boşluk daha alçaktır, öbürüyle birleşmez
          if (Math.abs(a.x - b.x) < TOL && Math.abs(a.dx - b.dx) < TOL) {
            if (Math.abs(a.y + a.dy - b.y) < TOL) m = { x: a.x, y: a.y, z: a.z, dx: a.dx, dy: a.dy + b.dy, dz: a.dz };
            else if (Math.abs(b.y + b.dy - a.y) < TOL) m = { x: a.x, y: b.y, z: a.z, dx: a.dx, dy: a.dy + b.dy, dz: a.dz };
          }
          if (!m && Math.abs(a.y - b.y) < TOL && Math.abs(a.dy - b.dy) < TOL) {
            if (Math.abs(a.x + a.dx - b.x) < TOL) m = { x: a.x, y: a.y, z: a.z, dx: a.dx + b.dx, dy: a.dy, dz: a.dz };
            else if (Math.abs(b.x + b.dx - a.x) < TOL) m = { x: b.x, y: a.y, z: a.z, dx: a.dx + b.dx, dy: a.dy, dz: a.dz };
          }
          if (m) {
            m.sup = a.sup.slice();
            if (a.kenar !== undefined) m.kenar = a.kenar;
            for (var k = 0; k < b.sup.length; k++) if (m.sup.indexOf(b.sup[k]) < 0) m.sup.push(b.sup[k]);
            spaces.splice(j, 1); spaces.splice(i, 1); spaces.push(m);
            merged = true;
            break outer;
          }
        }
      }
    }
    return spaces;
  }

  function supUnder(sup, r) {
    var out = [];
    for (var i = 0; i < sup.length; i++) if (overlapXY(sup[i], r)) out.push(sup[i]);
    return out;
  }

  // Bir bloğun üst yüzüne daha ne kadar basınç binebilir (kg/cm²)? Kendi dayanımı ile altındakilerin dayanımından, arada kalan ağırlık düşülür.
  // blk.over: bu blok, altındakilerin kaldıracağından ağır.
  function topCap(blk) {
    var it = blk.item, area = blk.e.dx * blk.e.dy, press = it.kg > 0 ? blk.nz * it.kg / area : 0, below = Infinity;
    if (blk.z > TOL) for (var i = 0; i < blk.supB.length; i++) below = Math.min(below, blk.supB[i].cap);
    blk.over = press > below * 1.002 + 1e-9 ? 1 : 0;
    return Math.min(it.ustKg > 0 ? Math.max(0, it.ustKg - (blk.nz - 1) * it.kg) / area : Infinity, Math.max(0, below - press));
  }

  /* ---------- tek deneme ---------- */
  // reserve: { durak sırası: bu duraktan sonra dizilecek mallar için arkada boş bırakılacak boy (cm) }
  // ctx (isteğe bağlı): { locked: yerinde kalacak bloklar, pool: { mal: dizilecek adet }, done: { blok kimliği: 1 } = tıra yüklenmiş olanlar }. Yoksa tüm mallar boş dorseye dizilir.
  function runOnce(truck, base, st, rules, reserve, ctx) {
    var L = truck.L, W = truck.W, H = truck.H;
    var items = base.map(function (b) { var c = {}; for (var k in b) c[k] = b[k]; c.left = (ctx && ctx.pool) ? (ctx.pool[b.id] || 0) : b.qty; return c; });
    var minDim = Infinity;
    items.forEach(function (it) { if (!(it.left > 0)) return; it.orients.forEach(function (o) { minDim = Math.min(minDim, o.dx, o.dy, o.dz); }); });
    if (!isFinite(minDim)) minDim = 1;
    if (truck.tol > 0 && items.some(function (it) { return it.left > 0 && it.sq; })) minDim = Math.max(0.5, minDim - truck.tol);
    var cfgTol = truck.tol || 0;
    var orders = [];
    items.forEach(function (it) { if (it.left > 0 && orders.indexOf(it.order) < 0) orders.push(it.order); });
    orders.sort(function (a, b) { return b - a; });

    var spaces, blocks = [], seq = 0;
    if (ctx && ctx.locked && ctx.locked.length) {
      blocks = engineBlocks(ctx.locked, items); seq = blocks.length;
      spaces = blocks.some(function (b) { return b.item.demir; }) ? carveDemir(L, W, H, blocks) : carve(L, W, H, blocks);
    } else spaces = [{ x: 0, y: 0, z: 0, dx: L, dy: W, dz: H, sup: [] }];

    for (var gi = 0; gi < orders.length; gi++) {
      var gItems = items.filter(function (it) { return it.order === orders[gi]; });
      var prev = blocks.filter(function (b) { return b.order > orders[gi]; });   // sonra inecek (daha derindeki) duraklar
      var shade = ctx ? blocks.filter(function (b) { return b.lk && b.order < orders[gi]; }) : [];   // daha önce inecek kilitli mallar
      var loaded = (ctx && ctx.done && !rules.side) ? blocks.filter(function (b) { return b.lk && ctx.done[b.bid]; }) : [];   // tıra gerçekten yüklenmiş mallar
      var minX = 0;
      if (!rules.mix) for (var p = 0; p < prev.length; p++) minX = Math.max(minX, prev[p].x + prev[p].dx);
      var maxX = L - (reserve ? (reserve[orders[gi]] || 0) : 0);
      spaces.forEach(function (s) { s.tried = false; s.win = undefined; });
      for (;;) {
        if (!gItems.some(function (it) { return it.left > 0; })) break;
        spaces.sort(function (a, b) { return (a.x - b.x) || (a.z - b.z) || (a.y - b.y); });
        var placed = false;
        for (var si = 0; si < spaces.length; si++) {
          var S = spaces[si];
          if (S.tried) continue;
          if (S.win === undefined) {
            var ws = windowsOf(S, prev, minX, rules.side), limX = maxX - S.x;
            if (shade.length) ws = clipShade(ws, S, shade, L, H, rules.side);
            if (loaded.length) ws = clipLoaded(ws, S, loaded);
            for (var wq = 0; wq < ws.length; wq++) if (ws[wq].dx > limX) ws[wq].dx = limX;
            S.win = ws.filter(function (w) { return w.dx >= minDim - TOL && w.dy >= minDim - TOL && w.dz >= minDim - TOL; });
          }
          var wins = S.win;
          if (!wins.length) { S.tried = true; continue; }
          var best = null, cands = st.rnd ? [] : null, capS = Infinity, ci;
          if (S.z > TOL) for (ci = 0; ci < S.sup.length; ci++) capS = Math.min(capS, S.sup[ci].cap);
          var cfg = { tol: cfgTol, capS: capS, L: L, W: W, H: H, blocks: blocks, S: S };
          for (var ii = 0; ii < gItems.length; ii++) {
            var it = gItems[ii];
            if (it.left < 1) continue;
            var lim = restLimit(it, S.z, S.sup, rules);
            if (lim < 1) continue;
            var c = null;
            for (var wi = 0; wi < wins.length; wi++) {
              var cw = itemCand(it, S, wins[wi], lim, st, cfg);
              if (cw && (!c || candBetter(cw, c, st))) c = cw;
            }
            if (!c) continue;
            if (cands) cands.push(c);
            if (!best || candBetter(c, best, st)) best = c;
          }
          if (!best) { S.tried = true; continue; }
          if (cands && cands.length > 1 && st.rnd() < 0.35) {
            // rastgele deneme: en iyi adayın yerine bazen sıradaki adaylardan biri
            cands.sort(function (a, b) { return candBetter(a, b, st) ? -1 : candBetter(b, a, st) ? 1 : 0; });
            var pi = 1; while (pi < cands.length - 1 && st.rnd() < 0.4) pi++;
            best = cands[pi];
          }
          // yerleştir
          var o = best.o, e = best.e, bx = best.nx * e.dx, by = best.ny * e.dy, bz = best.nz * e.dz;
          var below = 0;
          for (var q = 0; q < S.sup.length; q++) if (S.sup[q].item.id === best.it.id) below = Math.max(below, S.sup[q].cumKat || 0);
          var blk = {
            seq: seq++, item: best.it, order: best.it.order, o: o, e: e,
            nx: best.nx, ny: best.ny, nz: best.nz, x: S.x, y: S.y, z: S.z, dx: bx, dy: by, dz: bz,
            cumKat: (S.z > TOL ? below : 0) + best.nz, supB: S.z > TOL ? S.sup.slice() : [], cap: Infinity
          };
          blk.cap = topCap(blk);
          blocks.push(blk);
          best.it.left -= best.count;
          spaces.splice(si, 1);
          var res = [];
          // Demirin yanında dar boşluk kaldıysa üstüne konacak palet oraya taşabilir; taşan kenarın altına takoz konacağından o boşluğa mal girmez
          var tas = best.it.demir && S.z < TOL && !best.it.ustYok && S.dy - by > TOL && S.dy - by < TASMA && items.some(function (q) { return q.left > 0 && q.kind !== 'koli' && !q.zemin; }) ? S.dy - by : 0;
          if (!best.it.ustYok && S.dz - bz >= minDim - TOL) res.push({ x: S.x, y: S.y, z: S.z + bz, dx: bx, dy: by + tas, dz: S.dz - bz, sup: [blk] });
          if (tas && res.length) res[0].kenar = S.y + by;
          if (!tas && S.dy - by >= minDim - TOL) res.push({ x: S.x, y: S.y + by, z: S.z, dx: bx, dy: S.dy - by, dz: S.dz, sup: null });
          if (S.dx - bx >= minDim - TOL) res.push({ x: S.x + bx, y: S.y, z: S.z, dx: S.dx - bx, dy: S.dy, dz: S.dz, sup: null });
          for (var ri = 0; ri < res.length; ri++) {
            if (res[ri].sup === null) { res[ri].sup = supUnder(S.sup, res[ri]); if (S.kenar !== undefined) res[ri].kenar = S.kenar; }
            spaces.push(res[ri]);
          }
          mergeSpaces(spaces);
          placed = true;
          break;
        }
        if (!placed) break;
      }
    }

    mergeBlocks(blocks);
    if (ctx) blocks = blocks.filter(function (b) { return !b.lk; });   // yalnızca yeni dizilenler
    var vol = 0, cnt = 0, usedLen = 0, mz = 0, mw = 0, gv = orders.map(function () { return 0; });
    blocks.forEach(function (b) {
      var c = b.nx * b.ny * b.nz;
      cnt += c; vol += c * b.item.pv; usedLen = Math.max(usedLen, b.x + b.dx);
      gv[orders.indexOf(b.order)] += c * b.item.pv;
      mz += c * (b.item.kg || 1) * (b.z + b.dz / 2); mw += c * (b.item.kg || 1);
    });
    var leftN = 0, hardLeft = 0;
    items.forEach(function (it) { leftN += it.left; if (rankOf(it) <= 1) hardLeft += it.left * it.pv; });
    return { blocks: blocks, nb: blocks.length, items: items, vol: vol, cnt: cnt, leftN: leftN, hardLeft: hardLeft, gv: gv, usedLen: usedLen, cgz: mw ? mz / mw : 0, st: st, tv: 0.012 * L * W * H };
  }

  /* Hangi plan daha iyi?
     1) Belirgin biçimde daha çok hacim yükleyen (fark dorse hacminin %1,2'sinden büyükse).
     2) Yakınsa: palet ve zemin malını dışarıda bırakmayan; sonra en son inecek durağın malını daha çok yükleyen.
     3) Daha kısa ve daha sade olan: puan = kullanılan boy (cm) + blok sayısı × SIMPLE. Az bloklu plan daha kolay yüklenir.
     4) Eşitse ağırlık merkezi alçak olan. */
  var SIMPLE = 7;
  function runBetter(a, b, tol) {
    if (Math.abs(a.vol - b.vol) > a.tv) return a.vol > b.vol;
    if (Math.abs(a.hardLeft - b.hardLeft) > 1) return a.hardLeft < b.hardLeft;
    for (var i = 0; i < a.gv.length; i++) if (Math.abs(a.gv[i] - b.gv[i]) > 1) return a.gv[i] > b.gv[i];
    if (a.leftN !== b.leftN) return a.leftN < b.leftN;
    var sa = a.usedLen + SIMPLE * a.nb, sb = b.usedLen + SIMPLE * b.nb;
    if (Math.abs(sa - sb) > tol) return sa < sb;
    if (tol > 5) return false;
    return a.cgz < b.cgz - 0.5;
  }

  // Aynı maldan, aynı duruşta, yan yana / üst üste / arka arkaya tam oturan blokları tek blok yapar.
  function mergeBlocks(blocks) {
    var again = true;
    function eq(a, b) { return Math.abs(a - b) < 0.01; }
    while (again) {
      again = false;
      outer:
      for (var i = 0; i < blocks.length; i++) {
        for (var j = 0; j < blocks.length; j++) {
          if (i === j) continue;
          var a = blocks[i], b = blocks[j];
          if (a.lk || b.lk) continue;
          if (a.item.id !== b.item.id || !eq(a.o.dx, b.o.dx) || !eq(a.o.dy, b.o.dy) || !eq(a.o.dz, b.o.dz)) continue;
          if (!eq(a.e.dx, b.e.dx) || !eq(a.e.dy, b.e.dy) || !eq(a.e.dz, b.e.dz)) continue;
          var ax = eq(a.x + a.dx, b.x) && eq(a.y, b.y) && eq(a.dy, b.dy) && eq(a.z, b.z) && eq(a.dz, b.dz);
          var ay = eq(a.y + a.dy, b.y) && eq(a.x, b.x) && eq(a.dx, b.dx) && eq(a.z, b.z) && eq(a.dz, b.dz);
          var az = eq(a.z + a.dz, b.z) && eq(a.x, b.x) && eq(a.dx, b.dx) && eq(a.y, b.y) && eq(a.dy, b.dy);
          if (!ax && !ay && !az) continue;
          if (ax) { a.nx += b.nx; a.dx += b.dx; } else if (ay) { a.ny += b.ny; a.dy += b.dy; } else { a.nz += b.nz; a.dz += b.dz; }
          blocks.splice(j, 1);
          again = true;
          break outer;
        }
      }
    }
    return blocks;
  }

  function mulberry(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  var STRATS = (function () {
    var out = [];
    ['dp', 'count', 'fill'].forEach(function (intra) {
      ['class', 'volume', 'fill', 'piece'].forEach(function (inter) {
        ['layers', 'columns'].forEach(function (partial) { out.push({ intra: intra, inter: inter, partial: partial }); });
      });
    });
    return out;
  })();

  function cloneB(b) { var c = {}; for (var k in b) c[k] = b[k]; return c; }
  // Yükleme sırası: bir blok, altındakilerden ve kabin tarafında önünü kapatacağı bloklardan sonra gelir.
  // Not: blokların .step alanını yerinde değiştirir. Çağıran, gerçek planın bloklarını değil kopyalarını vermeli.
  // loaded (isteğe bağlı): { blok kimliği: 1 } tıra yüklenmiş bloklar; sıranın başında kalırlar.
  function stepSort(blocks, loaded) {
    if (!rolikVar(blocks)) return kutuSirala(blocks, loaded);
    var out = [], one = {}, bak = [], rb = blocks.filter(function (b) { return b.rl; }), oncekiler = [];
    if (!rb.every(function (b) { return b.step > 0; })) blocks.forEach(function (b, i) { b.step = i + 1; });   // bağlantıyla gelen yerleşimde adım yazmaz, bloklar sıralıdır
    // Yüklenmişler öne gelir. İşaret sırayla konmadıysa altlarında (roliğin yanında da) yüklenmemiş mal kalmış olabilir: o da onlarla birlikte öne alınır, yoksa dayanağı üstünden sonra yazılırdı.
    function dayanak(b) { return supportOf(b, blocks).sup.concat(b.rl ? blocks.filter(function (o) { return !o.rl && !(o.step > b.step) && yukluRolik([o], rolikleri([b])); }) : []); }
    blocks.forEach(function (b) { if (loaded && loaded[b.id]) { one[b.id] = true; bak.push(b); } });
    while (bak.length) dayanak(bak.pop()).forEach(function (q) { if (!one[q.id]) { one[q.id] = true; bak.push(q); } });
    [true, false].forEach(function (yk) {   // kalanlar sıralanırken yüklenmiş kutular da hesaba katılır: sırayla yüklenirken kalan adımların sırası değişmez
      var l = blocks.filter(function (b) { return !!one[b.id] === yk; }), R = l.filter(function (b) { return b.rl; }), K;
      R.sort(function (a, b) { return a.step - b.step; });   // yığının kendi içindeki sırası korunur
      K = kutuSirala(kutular(l));
      I.sirala(K, R.map(kume), false, oncekiler).forEach(function (a) { if (a.u) a.u.forEach(function (i) { out.push(R[i]); }); else out.push(K[a.k]); });
      oncekiler = K;
    });
    out.forEach(function (b, i) { blocks[i] = b; b.step = i + 1; });
    return blocks;
  }
  function kutuSirala(blocks, loaded) {
    var n = blocks.length, i, j;
    var key = function (a, b) {
      return (Math.round(a.x * 10) - Math.round(b.x * 10)) || (Math.round(a.z * 10) - Math.round(b.z * 10)) || (a.y - b.y);
    };
    blocks.sort(key);
    var need = [], deps = [];
    for (i = 0; i < n; i++) { need.push(0); deps.push([]); }
    for (i = 0; i < n; i++) {
      var b = blocks[i];
      for (j = 0; j < n; j++) {
        if (i === j) continue;
        var q = blocks[j];
        var under = Math.abs(b.z - (q.z + q.dz)) < 0.05 && overlapXY(b, q) > 0;
        var ahead = q.x + q.dx <= b.x + TOL && b.y < q.y + q.dy - TOL && q.y < b.y + b.dy - TOL && b.z < q.z + q.dz - TOL && q.z < b.z + b.dz - TOL;
        if (under || ahead) { need[i]++; deps[j].push(i); }
      }
    }
    var out = [], done = [];
    for (i = 0; i < n; i++) done.push(false);
    for (var c = 0; c < n; c++) {
      var pick = -1;
      if (loaded) for (i = 0; i < n; i++) if (!done[i] && need[i] === 0 && loaded[blocks[i].id]) { pick = i; break; }
      if (pick < 0) for (i = 0; i < n; i++) if (!done[i] && need[i] === 0) { pick = i; break; }
      if (pick < 0) for (i = 0; i < n; i++) if (!done[i]) { pick = i; break; }
      done[pick] = true; out.push(blocks[pick]);
      for (j = 0; j < deps[pick].length; j++) need[deps[pick][j]]--;
    }
    for (i = 0; i < n; i++) { blocks[i] = out[i]; blocks[i].step = i + 1; }
    return blocks;
  }

  /* ---------- dökme rolik (kumaş topu) ---------- */
  /* Rolik bloğu: aynı maldan, aynı yerden başlayan ve tek adımda atılan rolikler. Kutu blokları gibi x, y, z, dx, dy, dz (dış ölçü) taşır; ny: adet, ux: boy, uy = uz: çap,
     rl: [y, z, y, z, …] her roliğin ortası, bloğun köşesine göre · x0: yığının başladığı yer (yük boyuna kaydırıldıysa).
     Yığın her zaman kutulardan hesaplanır: kutular değişince yigin() onu baştan kurar; yalnızca tıra yüklenmiş rolikler yerinde kalır. */
  function rolikVar(blocks) { for (var i = 0; i < blocks.length; i++) if (blocks[i].rl) return true; return false; }
  function kutular(blocks) { return blocks.filter(function (b) { return !b.rl; }); }
  // Rolik bloklarını tek tek roliklere açar. yk: tıra yüklenmiş
  function rolikleri(blocks, done) {
    var out = [];
    blocks.forEach(function (b) {
      if (b.rl) for (var i = 0; i + 1 < b.rl.length; i += 2) out.push({ x0: b.x, x1: r2(b.x + b.dx), y: r2(b.y + b.rl[i]), z: r2(b.z + b.rl[i + 1]), r: b.uy / 2, id: b.item, order: b.order, step: b.step, blok: b.id, kat: 1, yk: !!(done && done[b.id]) });
    });
    return out;
  }
  function kume(b) { return { id: b.item, order: b.order, x0: b.x, x1: r2(b.x + b.dx), r: b.uy / 2, P: rolikleri([b]).map(function (q) { return [q.y, q.z]; }) }; }
  // Yığının sınırları: iki yanda direk payı, üstte rolikleri elle atma payı
  function rolikAyar(model) {
    var t = model.truck || {}, W = num(t.W), H = num(t.H), pay = t.tente && num(t.direk) > 0 ? Math.max(0, num(t.direk) - num(t.offY)) : 0, en = num(t.rolH);
    if (W - 2 * pay < 10) pay = 0;
    return { L: num(t.L), W: W, H: H, pay: pay, yL: pay, yR: W - pay, zMax: Math.max(1, Math.min(H, en > 0 ? en : H - 8)), side: !!t.side, mix: !model.rules || model.rules.mix !== false };
  }
  // Rolik yığınının yeri, kutu dizen hesaba engel olarak: durak durak, boyuna dilimler (her dilim o boydaki roliklerin dış ölçüsü, altıyla birlikte)
  function dilimle(R) {
    var gr = {}, out = [];
    R.forEach(function (q) { var k = q.order + (q.yk ? '|1' : '|0'); (gr[k] || (gr[k] = [])).push(q); });
    Object.keys(gr).forEach(function (k) {
      var l = gr[k], xs = [], son = null, i;
      l.forEach(function (q) { if (xs.indexOf(q.x0) < 0) xs.push(q.x0); if (xs.indexOf(q.x1) < 0) xs.push(q.x1); });
      xs.sort(function (a, b) { return a - b; });
      for (i = 0; i + 1 < xs.length; i++) {
        var a = xs[i], b = xs[i + 1], m = (a + b) / 2, y0 = Infinity, y1 = 0, z1 = 0;
        if (b - a < 0.02) continue;
        l.forEach(function (q) { if (q.x0 < m && q.x1 > m) { y0 = Math.min(y0, q.y - q.r); y1 = Math.max(y1, q.y + q.r); z1 = Math.max(z1, q.z + q.r); } });
        if (!isFinite(y0)) { son = null; continue; }
        y0 = Math.max(0, y0);
        if (son && Math.abs(son.y - y0) < 0.5 && Math.abs(son.dy - y1 + y0) < 0.5 && Math.abs(son.dz - z1) < 0.5) { son.dx = son.ux = b - son.x; continue; }
        son = { id: 'r' + (out.length + 1), item: '', order: l[0].order, x: a, y: y0, z: 0, dx: b - a, dy: y1 - y0, dz: z1, nx: 1, ny: 1, nz: 1, ux: b - a, uy: y1 - y0, uz: z1, n: 1, rk: 1, yk: l[0].yk };
        out.push(son);
      }
    });
    return out;
  }
  function parcaRolik(b, q, bosluk) {   // rolik kutuya giriyor mu (bosluk < 0) ya da değiyor mu (bosluk > 0)
    if (Math.min(q.x1, b.x + b.dx) - Math.max(q.x0, b.x) < 0.05) return false;
    var y = Math.max(b.y, Math.min(q.y, b.y + b.dy)) - q.y, z = Math.max(b.z, Math.min(q.z, b.z + b.dz)) - q.z, s = q.r + bosluk;
    return y * y + z * z < s * s;
  }
  // Bloğun üst katındaki parçalardan birine binen en büyük ağırlık (kg). im: mal bilgisi · R (isteğe bağlı): dökme rolikler; ağırlıkları boylarına eşit yayılmış sayılır
  // her (isteğe bağlı dizi): her parçaya binen ağırlık sırayla yazılır
  function ustYuk(bb, blocks, im, R, her) {
    var ups = blocks.filter(function (k) { return k.id !== bb.id && !k.rl && k.z >= bb.z + bb.dz - TOL && num((im[k.item] || {}).kg) > 0 && overlapXY(k, bb) > 0; }), top = 0, cx = bb.dx / bb.nx, cy = bb.dy / bb.ny;
    var ur = R ? R.filter(function (q) { return q.z > bb.z + bb.dz && num((im[q.id] || {}).kg) > 0 && I.kes(q.x0, q.x1, bb.x, bb.x + bb.dx) > 0 && I.kes(q.y - q.r, q.y + q.r, bb.y, bb.y + bb.dy) > 0; }) : [];
    if (ups.length || ur.length) for (var ci = 0; ci < bb.nx; ci++) for (var cj = 0; cj < bb.ny; cj++) {
      var cell = { x: bb.x + ci * cx, y: bb.y + cj * cy, dx: cx, dy: cy }, sum = 0, ck;
      for (ck = 0; ck < ups.length; ck++) { var u = ups[ck]; sum += overlapXY(cell, u) * u.nz * num(im[u.item].kg) / (u.ux * u.uy); }
      for (ck = 0; ck < ur.length; ck++) { var q = ur[ck], ox = I.kes(q.x0, q.x1, cell.x, cell.x + cx), oy = I.kes(q.y - q.r, q.y + q.r, cell.y, cell.y + cy); if (ox > 0 && oy > 0) sum += ox * oy * im[q.id].kg / ((q.x1 - q.x0) * 2 * q.r); }
      if (sum > top) top = sum;
      if (her) her.push(sum);
    }
    return top;
  }
  // Kutuların istif hesabına verilen hâli. ust: üstüne rolik konabilir (koliye konmaz, ezilir; çuvala konur)
  function istifKutu(kutu, im, done) {
    return kutu.map(function (b) {
      var it = im[b.item] || { ustYok: true }, lim = num(it.ustKg), yuk = [];
      if (lim > 0) ustYuk(b, kutu, im, null, yuk);
      return { x: b.x, y: b.y, z: b.z, dx: b.dx, dy: b.dy, dz: b.dz, nx: b.nx, ny: b.ny, nz: b.nz, order: b.order, done: !!(done && done[b.id]), ust: !it.ustYok && (it.kind !== 'koli' || !!it.cuval), yan: true,
        ustKg: lim, kg: num(it.kg), yuk: yuk, kutu: b };
    });
  }
  // Verilen durakların roliklerini sırayla yığar. R: yerinde duran rolikler, yeniler ona eklenir · adet: { mal: yığılacak adet } · Dönen: { yeni, dis: { mal: sığmayan } }
  function yiginla(P, pp, kutu, R, duraklar, adet, x0, done) {
    var im = {}, dis = {}, yeni = [];
    pp.items.forEach(function (it) { im[it.id] = it; });
    var K = istifKutu(kutu, im, done);
    duraklar.forEach(function (o) {
      var tur = pp.rolik.filter(function (t) { if (t.order !== o || !(adet[t.id] > 0)) return false; if (!t.girer) dis[t.id] = adet[t.id]; return t.girer; }), bas = x0;
      if (!tur.length) return;
      tur.sort(function (a, b) { return (a.ustYok ? 1 : 0) - (b.ustYok ? 1 : 0) || b.D - a.D || b.B - a.B || a.idx - b.idx; });   // kalınlar önce; üstüne mal konmayanlar en üste
      if (!P.mix) { K.forEach(function (b) { if (b.order > o) bas = Math.max(bas, b.x + b.dx); }); R.forEach(function (q) { if (q.order > o) bas = Math.max(bas, q.x1); }); }
      K.forEach(function (b) { b.yan = b.order >= o; });   // önce inecek kutu rolikten sonra yüklenir: ona yaslanılmaz
      var ayar = { L: P.L, x0: bas, zMax: P.zMax, yL: P.yL, yR: P.yR, order: o, side: P.side, kutu: K, rolik: R, az: K.some(function (b) { return b.order < o; }), tur: tur.map(function (t) { return { id: t.id, D: t.D, B: t.B, kg: t.kg, adet: adet[t.id], zemin: t.zemin, ustYok: t.ustYok, kat: t.kat }; }) };
      var s = I.yigin(ayar), s2;
      if (ayar.az && s.kalanN) { ayar.az = false; s2 = I.yigin(ayar); if (s2.kalanV < s.kalanV - 1) s = s2; }
      s.R.forEach(function (q) { q.order = o; R.push(q); yeni.push(q); });
      for (var k in s.kalan) dis[k] = s.kalan[k];
    });
    return { yeni: yeni, dis: dis };
  }
  function rolikDurak(pp, adet) {   // roliği olan duraklar, sonra inecek olan başta
    var out = [];
    pp.rolik.forEach(function (t) { if (adet[t.id] > 0 && out.indexOf(t.order) < 0) out.push(t.order); });
    return out.sort(function (a, b) { return b - a; });
  }
  /* Kutular ve dökme rolikler birlikte dizilecekse: sonra inecek duraktan başlanır; bir durağa kadarki kutular boş yere dizilir, sonra o durağın rolikleri yığılır.
     Böylece önce inecek kutu, sonra inecek roliğin yerini almaz. cur: yerinde kalan kutular · havuz: { mal: dizilecek kutu } · R: yerinde kalan rolikler · ilk: boş dorseye ilk dizmeyi yapan işlev
     Dönen: { blocks: yeni kutular, left, idMax }. Aradaki yığınlar yalnızca yer tutar; kutular bitince rolikler baştan yığılır (yigin) ve aynı yere gelir. */
  function asamali(model, pp, P, cur, havuz, done, idBase, R, x0, adet, ilk) {
    var yeni = [], left = {}, ust = Infinity, id = Math.max(num(idBase), maxId(cur)), RR = R.slice(), ds = rolikDurak(pp, adet);
    ds.concat([-1]).some(function (alt) {
      var pl = {}, simdi = false, daha = false, f, k;
      pp.items.forEach(function (it) { if (!(havuz[it.id] > 0) || it.order >= ust) return; if (it.order >= alt) { pl[it.id] = havuz[it.id]; simdi = true; } else daha = true; });
      ust = alt;
      if (simdi) {
        f = ilk && !cur.length && !yeni.length && !RR.length ? ilk(pl) : fill(model, cur.concat(yeni, dilimle(RR)), pl, done, id);
        id += f.blocks.length; yeni = yeni.concat(f.blocks);
        for (k in f.left) left[k] = f.left[k];
      }
      if (!daha) return true;
      yiginla(P, pp, cur.concat(yeni), RR, [alt], adet, x0, done);
      return false;
    });
    return { blocks: yeni, left: left, idMax: id };
  }
  function rolikBlok(l, id, x0) {
    var y0 = Infinity, y1 = -Infinity, z0 = Infinity, z1 = -Infinity, q = l[0];
    l.sort(function (a, b) { return a.z - b.z || a.y - b.y; });
    l.forEach(function (p) { y0 = Math.min(y0, p.y - p.r); y1 = Math.max(y1, p.y + p.r); z0 = Math.min(z0, p.z - p.r); z1 = Math.max(z1, p.z + p.r); });
    var b = { id: id, item: q.id, order: q.order, x: r2(q.x0), y: r2(y0), z: r2(z0), dx: r2(q.x1 - q.x0), dy: r2(y1 - y0), dz: r2(z1 - z0), nx: 1, ny: l.length, nz: 1, ux: r4(q.x1 - q.x0), uy: r4(2 * q.r), uz: r4(2 * q.r), v: 'h', n: l.length, rl: [] };
    l.forEach(function (p) { b.rl.push(r2(p.y - b.y), r2(p.z - b.z)); });
    if (x0 > 0) b.x0 = x0;
    return b;
  }
  // Yeni rolikleri yükleme sırasına göre bloklara böler. eski: numarası yeniden kullanılacak rolik blokları (aynı mal, aynı yer)
  function rolikBlokla(kutu, yeni, eski, idBase, done, x0) {
    var K = kutuSirala(kutu.filter(function (b) { return !(done && done[b.id]); }).map(cloneB)), out = [], id = idBase;
    I.sirala(K, yeni.map(function (q) { return { id: q.id, order: q.order, x0: q.x0, x1: q.x1, r: q.r, P: [[q.y, q.z]] }; }), true).forEach(function (a) {
      if (!a.u) return;
      out.push(rolikBlok(a.u.map(function (i) { return yeni[i]; }), '', x0));
      out[out.length - 1].step = 1e6 + out.length;   // yığın sırası; gerçek adım numarasını stepSort verir
    });
    [function (b, e) { return e.y === b.y && e.z === b.z && e.n === b.n && e.rl.join() === b.rl.join(); }, function () { return true; }].forEach(function (ayni) {   // önce yeri hiç değişmeyen blok kendi numarasını alır
      out.forEach(function (b) {
        for (var i = 0; i < eski.length && !b.id; i++) if (eski[i].item === b.item && Math.abs(eski[i].x - b.x) < 0.5 && ayni(b, eski[i])) b.id = eski.splice(i, 1)[0].id;
      });
    });
    out.forEach(function (b) { if (!b.id) b.id = 'b' + (++id); });
    return { blocks: out, idMax: id };
  }
  // Tıra yüklenmiş rolik blokları ve onları taşıyanlar yerinde kalır. Malı değişen, dayanağı kalmayan ya da yerine kutu gelen çıkar ("yüklendi" işareti de düşer).
  function sabitRolik(pp, P, blocks, done) {
    var by = {}, im = {}, bl = blocks.filter(function (b) { return b.rl; }), kutu = kutular(blocks), tut = [], deg = true;
    pp.rolik.forEach(function (t) { by[t.id] = t; }); pp.items.forEach(function (it) { im[it.id] = it; });
    function uyar(b) {
      var t = by[b.item];
      return !!t && t.girer && Math.abs(b.ux - t.B) < 0.02 && Math.abs(b.uy - t.D) < 0.02 && b.x > -0.05 && b.y > -0.05 && b.x + b.dx <= P.L + 0.05 && b.y + b.dy <= P.W + 0.05 && b.z + b.dz <= P.H + 0.05 &&
        !rolikleri([b]).some(function (q) { return kutu.some(function (k) { return parcaRolik(k, q, -0.05); }); });
    }
    if (!done) return [];
    bl.forEach(function (b) { if (done[b.id] && uyar(b)) tut.push(b); });
    while (deg) {
      deg = false;
      bl.forEach(function (b) {
        if (tut.indexOf(b) >= 0 || !uyar(b)) return;
        var A = rolikleri([b]);   // sonradan aradaki deliğe sokulan rolik taşımaz: adımı daha sonradır
        if (rolikleri(tut).some(function (q) { return !(b.step > q.step) && q.z - q.r > I.DEG && A.some(function (p) { var dy = q.y - p.y, dz = q.z - p.z, s = q.r + p.r + I.DEG; return dz > 0.5 && dy * dy + dz * dz < s * s && Math.min(p.x1, q.x1) - Math.max(p.x0, q.x0) > 0.5; }); })) { tut.push(b); done[b.id] = 1; deg = true; }   // yüklenmiş roliği taşıyan da yüklenmiştir
      });
    }
    pp.rolik.forEach(function (t) {   // adet azaldıysa en son yüklenen çıkar
      var own = tut.filter(function (b) { return b.item === t.id; }).sort(function (a, b) { return (done[a.id] ? 1 : 0) - (done[b.id] ? 1 : 0) || (b.step || 0) - (a.step || 0); }), s = -t.qty;
      own.forEach(function (b) { s += b.n; });
      while (s > 0 && own.length) { var c = own.shift(); s -= c.n; tut.splice(tut.indexOf(c), 1); }
    });
    for (deg = true; deg;) {
      deg = false;
      var bos = rolikBosta(P, tut, kutu, im);
      if (bos.length) { tut = tut.filter(function (b) { return !bos.some(function (q) { return q.blok === b.id; }); }); deg = true; }
    }
    bl.forEach(function (b) { if (done[b.id] && tut.indexOf(b) < 0) delete done[b.id]; });
    return tut;
  }
  // Yerinde kalan bloklardaki rolikler, yığın hesabına girecek bilgileriyle (kendi cinsinden kaçıncı kat, ağırlık, üstüne mal konur mu)
  function duranlar(pp, tut, done) {
    var by = {}, R = rolikleri(tut, done);
    pp.rolik.forEach(function (t) { by[t.id] = t; });
    R.sort(function (a, b) { return a.z - b.z; });
    R.forEach(function (c, i) {
      var t = by[c.id] || {};
      c.done = c.yk; c.kg = num(t.kg); c.ustYok = !!t.ustYok;
      for (var j = 0; j < i; j++) {
        var q = R[j], dy = c.y - q.y, dz = c.z - q.z, s = q.r + c.r + I.DEG;
        if (q.id === c.id && dy * dy + dz * dz < s * s && dz > 0.12 * s && I.kes(q.x0, q.x1, c.x0, c.x1) > 0.5) c.kat = Math.max(c.kat, q.kat + 1);
      }
    });
    return R;
  }
  // Yerinde duramayan (dayanağı olmayan) rolikler
  function rolikBosta(P, bl, kutu, im) {
    var R = rolikleri(bl), K = istifKutu(kutu, im);
    R.sort(function (a, b) { return a.z - b.z; });
    return R.filter(function (c) {
      var C = R.filter(function (q) { var s = q.r + c.r + I.DEG; return q !== c && q.z < c.z && Math.abs(q.y - c.y) < s && c.z - q.z < s && Math.min(q.x1, c.x1) - Math.max(q.x0, c.x0) > 0.5; });
      var k = I.tutunur(c, C, K, P.yL, P.yR) || I.tutunur(c, C, K, 0, P.W);   // yüklenmiş rolik, direk ayarı sonradan değiştiyse duvara dayalı sayılır
      if (k) c.kat = k;
      return !k;
    });
  }
  /* Dökme rolikleri, yerinde duran kutuların üstüne ve çevresine baştan yığar; kutulara dokunmaz. Aynı kutular için sonuç hep aynıdır.
     done: { blok kimliği: 1 } yüklenmiş olanlar (yerinde kalamayan rolik bloğunun işareti silinir) · bas: yığının başlayacağı yer (rolik bloğu verilmeyen çağrıda).
     Dönen: { blocks: hepsi, unplaced: [sığmayan rolikler], idMax } */
  function yigin(model, blocks, done, idBase, bas) {
    var pp = prep(model), P = rolikAyar(model), kutu = kutular(blocks).map(cloneB), eski = blocks.filter(function (b) { return b.rl; }), id = Math.max(maxId(blocks), num(idBase)), adet = {}, x0 = Math.max(0, num(bas)), un = [], all;
    eski.forEach(function (b) { x0 = Math.max(x0, num(b.x0)); });
    var tut = sabitRolik(pp, P, blocks, done).map(cloneB), R = duranlar(pp, tut, done);
    pp.rolik.forEach(function (t) { adet[t.id] = t.qty; });
    tut.forEach(function (b) { adet[b.item] -= b.n; });
    var ds = rolikDurak(pp, adet), y = yiginla(P, pp, kutu, x0 ? R.slice() : R, ds, adet, x0, done), y2;
    function disari(d) { var v = 0; pp.rolik.forEach(function (t) { v += num(d[t.id]) * t.pv; }); return v; }
    if (x0 && disari(y.dis) > 0) { y2 = yiginla(P, pp, kutu, R, ds, adet, 0, done); if (disari(y2.dis) < disari(y.dis) - 1) { y = y2; x0 = 0; } }   // boyuna kaydırılmış yükte yer yetmedi: kabin tarafındaki boşluk da kullanılır
    var b = rolikBlokla(kutu, y.yeni, eski.filter(function (e) { return !tut.some(function (t) { return t.id === e.id; }); }), id, done, x0);
    all = kutu.concat(tut, b.blocks);
    stepSort(all, done);
    pp.rolik.forEach(function (t) { if (y.dis[t.id] > 0) un.push({ item: t.id, qty: y.dis[t.id] }); });
    return { blocks: all, unplaced: un, idMax: b.idMax };
  }
  // Boş dorseye kutular ve rolikler birlikte
  function planRolikli(input, truck, rules, pp, opts) {
    var P = rolikAyar(input), adet = {}, havuz = {}, pv = {}, en = null, tried = 0, flips = 0;
    pp.rolik.forEach(function (t) { adet[t.id] = t.qty; pv[t.id] = t.pv; }); pp.items.forEach(function (it) { havuz[it.id] = it.qty; pv[it.id] = it.pv; });
    function disHacim(l) { var v = 0; for (var k in l) v += l[k] * pv[k]; return v; }
    // İki yanda direk payı bırakılarak da dizilir: palet yana dayanmazsa direk yanından zemine kadar iner. Boyu uzatmıyorsa o seçilir.
    (pp.items.length && P.pay > 0 ? [P.pay, 0] : [0]).forEach(function (pay) {
      var tr = cloneB(truck), m = input, Pd = P, son, uz = 0;
      if (pay) { tr.W = truck.W - 2 * pay; m = { truck: cloneB(input.truck), stops: input.stops, items: input.items, rules: input.rules }; m.truck.W = tr.W; Pd = cloneB(P); Pd.W = tr.W; Pd.yL -= pay; Pd.yR -= pay; }
      var a = asamali(m, pp, Pd, [], havuz, null, 0, [], 0, adet, function (pl) {
        var r = kutuPlan(tr, rules, pp.items.filter(function (it) { return pl[it.id] > 0; }), opts);
        tried += r.tried; flips = r.flips;
        r.blocks.forEach(function (b, i) { b.id = 'b' + (i + 1); });
        return r;
      });
      if (pay) a.blocks.forEach(function (b) { b.y = r2(b.y + pay); });
      son = yigin(input, a.blocks, null, 0);
      var left = cloneB(a.left);
      son.unplaced.forEach(function (u) { left[u.item] = u.qty; });
      son.blocks.forEach(function (b) { uz = Math.max(uz, b.x + b.dx); });
      var s = { blocks: son.blocks, left: left, dis: disHacim(left), puan: uz + SIMPLE * a.blocks.length };
      if (!en || (Math.abs(s.dis - en.dis) > 1 ? s.dis < en.dis : s.puan < en.puan - 5)) en = s;
    });
    return { blocks: en.blocks, left: en.left, tried: tried, flips: flips, st: null };
  }

  /* ---------- yerinde kalan (kilitli) bloklar: etraflarındaki boş yere dizme ---------- */
  // Elle taşınan ya da sabitlenen bloklara dokunulmaz; geri kalan mal onların etrafındaki boş yere dizilir.
  function boxHit(a, b) {
    return a.x < b.x + b.dx - TOL && b.x < a.x + a.dx - TOL && a.y < b.y + b.dy - TOL && b.y < a.y + a.dy - TOL && a.z < b.z + b.dz - TOL && b.z < a.z + a.dz - TOL;
  }
  // Dorsenin boş hacminden kilitli blokları çıkarır; ayrık dikdörtgen boş yerler döner (z>0 olanların altında hep bir blok vardır: sup)
  function carve(L, W, H, locked) {
    var spaces = [{ x: 0, y: 0, z: 0, dx: L, dy: W, dz: H, sup: [] }];
    locked.slice().sort(function (p, q) { return p.z - q.z; }).forEach(function (B) { spaces = carveOne(spaces, B); });
    return mergeSpaces(spaces);
  }
  function carveOne(spaces, B) {
    var out = [];
    spaces.forEach(function (S) {
      if (!boxHit(S, B)) { out.push(S); return; }
      var sx1 = S.x + S.dx, sy1 = S.y + S.dy, sz1 = S.z + S.dz;
      var x0 = Math.max(S.x, B.x), x1 = Math.min(sx1, B.x + B.dx), y0 = Math.max(S.y, B.y), y1 = Math.min(sy1, B.y + B.dy), z0 = Math.max(S.z, B.z), z1 = Math.min(sz1, B.z + B.dz);
      var add = function (ax, bx, ay, by, az, bz, top) {
        if (bx - ax < TOL || by - ay < TOL || bz - az < TOL) return;
        var q = { x: ax, y: ay, z: az, dx: bx - ax, dy: by - ay, dz: bz - az, sup: null };
        q.sup = top ? [B] : (az > TOL ? supUnder(S.sup, q) : []);
        out.push(q);
      };
      add(S.x, x0, S.y, sy1, S.z, sz1);     // kabin tarafı
      add(x1, sx1, S.y, sy1, S.z, sz1);     // kapı tarafı
      add(x0, x1, S.y, y0, S.z, sz1);       // sol
      add(x0, x1, y1, sy1, S.z, sz1);       // sağ
      add(x0, x1, y0, y1, S.z, z0);         // altı
      add(x0, x1, y0, y1, z1, sz1, true);   // üstü
    });
    return out;
  }
  // Kilitliler arasında demir varsa: demirden taşan paletin altı takoz yeridir, mal girmez. Demirin üstü boşsa ve yanında duvara kadar dar bir boşluk varsa üstüne konacak palet oraya taşabilir.
  function carveDemir(L, W, H, blocks) {
    var alt = [];
    blocks.forEach(function (b) { if (b.z > TOL && !b.item.demir && b.supB.some(function (q) { return q.item.demir; })) alt.push({ x: b.x, y: b.y, z: 0, dx: b.dx, dy: b.dy, dz: b.z, item: b.item }); });
    var spaces = carve(L, W, H, blocks.concat(alt)), genis = [];
    blocks.forEach(function (B) {
      var kenar = B.y + B.dy, bos = W - kenar;
      if (!B.item.demir || B.item.ustYok || B.z > TOL || bos <= TOL || bos >= TASMA) return;
      spaces.forEach(function (S) {
        if (S.kenar !== undefined || S.sup.indexOf(B) < 0 || Math.abs(S.z - B.dz) > 0.05 || Math.abs(S.y + S.dy - kenar) > 0.05 || S.x < B.x - TOL || S.x + S.dx > B.x + B.dx + TOL) return;
        var R = { x: S.x, y: kenar, z: 0, dx: S.dx, dy: bos, dz: H, item: B.item };
        if (!blocks.some(function (b) { return boxHit(R, b); })) genis.push({ S: S, R: R, kenar: kenar });
      });
    });
    genis.forEach(function (g) { spaces = carveOne(spaces.filter(function (s) { return s !== g.S; }), g.R); });
    genis.forEach(function (g) { g.S.dy += g.R.dy; g.S.kenar = g.kenar; spaces.push(g.S); });
    return spaces;
  }
  // Çıktı biçimindeki blokları motorun iç biçimine çevirir (her denemede yeniden: basınç payları denemeye özgüdür)
  function engineBlocks(locked, items) {
    var byId = {}, out = [], j;
    items.forEach(function (it) { byId[it.id] = it; });
    locked.slice().sort(function (p, q) { return (p.z - q.z) || (p.x - q.x) || (p.y - q.y); }).forEach(function (b, n) {
      var it = byId[b.item] || { id: b.item, kind: 'diger', kg: 0, ustKg: 0, ustYok: true, zemin: true, kat: 0, yanMax: 0, order: b.rk ? b.order : 1e6, pv: 0, orients: [] };   // rk: rolik yığınının yeri
      var blk = {
        seq: n, item: it, order: it.order, o: { dx: b.ox || b.ux, dy: b.oy || b.uy, dz: b.oz || b.uz, v: b.v || 'h' }, e: { dx: b.ux, dy: b.uy, dz: b.uz },
        nx: b.nx, ny: b.ny, nz: b.nz, x: b.x, y: b.y, z: b.z, dx: b.dx, dy: b.dy, dz: b.dz, cumKat: b.nz, supB: [], cap: Infinity, lk: 1, bid: b.id
      };
      if (b.z > TOL) for (j = 0; j < out.length; j++) if (restsOn(blk, out[j])) {
        blk.supB.push(out[j]);
        if (out[j].item.id === it.id) blk.cumKat = Math.max(blk.cumKat, out[j].cumKat + b.nz);
      }
      blk.cap = topCap(blk);
      out.push(blk);
    });
    return out;
  }
  // Pencereyi (S'nin köşesinden başlayan kutu), yasak kutuyla kesişmeyecek kadar kısaltır. Köşe yasak kutunun içindeyse null.
  function cutBox(w, S, x0, x1, y0, y1, z0, z1) {
    if (!(S.x < x1 - TOL && x0 < S.x + w.dx - TOL && S.y < y1 - TOL && y0 < S.y + w.dy - TOL && S.z < z1 - TOL && z0 < S.z + w.dz - TOL)) return w;
    if (S.x >= x0 - TOL && S.y >= y0 - TOL && S.z >= z0 - TOL) return null;
    var best = null, v = -1, c;
    if (S.x < x0 - TOL) { c = { dx: x0 - S.x, dy: w.dy, dz: w.dz }; v = c.dx * c.dy * c.dz; best = c; }
    if (S.y < y0 - TOL) { c = { dx: w.dx, dy: y0 - S.y, dz: w.dz }; if (c.dx * c.dy * c.dz > v) { v = c.dx * c.dy * c.dz; best = c; } }
    if (S.z < z0 - TOL) { c = { dx: w.dx, dy: w.dy, dz: z0 - S.z }; if (c.dx * c.dy * c.dz > v) { v = c.dx * c.dy * c.dz; best = c; } }
    return best;
  }
  // Daha önce inecek kilitli bir malın arkasına (kapıdan ulaşımı keser) ya da üstüne, sonra inecek mal konmasın
  // Yanlar açıksa arkası kapanan mala yandan ulaşılır: yalnızca üstü korunur.
  function clipShade(ws, S, shade, L, H, side) {
    var out = [];
    ws.forEach(function (w0) {
      var w = { dx: w0.dx, dy: w0.dy, dz: w0.dz };
      for (var i = 0; i < shade.length && w; i++) {
        var a = shade[i];
        if (!side) w = cutBox(w, S, a.x + a.dx, L, a.y, a.y + a.dy, a.z, a.z + a.dz);
        if (w) w = cutBox(w, S, a.x, a.x + a.dx, a.y, a.y + a.dy, a.z + a.dz, H);
      }
      if (w) out.push(w);
    });
    return out;
  }
  // Tıra yüklenmiş bir malın kabin tarafına ya da altına artık mal giremez
  function clipLoaded(ws, S, loaded) {
    var out = [];
    ws.forEach(function (w0) {
      var w = { dx: w0.dx, dy: w0.dy, dz: w0.dz };
      for (var i = 0; i < loaded.length && w; i++) {
        var a = loaded[i];
        w = cutBox(w, S, 0, a.x, a.y, a.y + a.dy, a.z, a.z + a.dz);
        if (w) w = cutBox(w, S, a.x, a.x + a.dx, a.y, a.y + a.dy, 0, a.z);
      }
      if (w) out.push(w);
    });
    return out;
  }
  function outBlock(b, id) {
    var ob = {
      id: id, item: b.item.id, order: b.order,
      x: r2(b.x), y: r2(b.y), z: r2(b.z), dx: r2(b.dx), dy: r2(b.dy), dz: r2(b.dz),
      nx: b.nx, ny: b.ny, nz: b.nz, ux: r4(b.e.dx), uy: r4(b.e.dy), uz: r4(b.e.dz), v: b.o.v, n: b.nx * b.ny * b.nz
    };
    if (b.e.dx < b.o.dx - 1e-6 || b.e.dy < b.o.dy - 1e-6 || b.e.dz < b.o.dz - 1e-6) { ob.sq = 1; ob.ox = r2(b.o.dx); ob.oy = r2(b.o.dy); ob.oz = r2(b.o.dz); }
    return ob;
  }
  function maxId(blocks) {
    var mx = 0;
    blocks.forEach(function (b) { var k = parseInt(String(b.id).replace(/\D/g, ''), 10); if (k > mx) mx = k; });
    return mx;
  }
  // Yerinde kalan bloklara dokunmadan havuzdaki malları (pool: { malId: adet }) boş yere dizer.
  // Dönen: { blocks: yeni bloklar, left: { malId: sığmayan adet } }. Süreye bağlı değildir: her cihazda aynı sonucu verir.
  // done (isteğe bağlı): { blok kimliği: 1 } tıra yüklenmiş bloklar; arkalarına mal konmaz.
  // idBase (isteğe bağlı): yeni blokların kimliği bundan sonra başlar (çıkmış bir bloğun kimliği yeniden kullanılmasın).
  function fill(model, blocks, pool, done, idBase) {
    var tr = model.truck || {};
    var truck = { L: Math.max(10, num(tr.L, 1360)), W: Math.max(10, num(tr.W, 240)), H: Math.max(10, num(tr.H, 285)), tol: Math.max(0, num(tr.tol)) };
    var rules = { mix: !model.rules || model.rules.mix !== false, heavy: !model.rules || model.rules.heavy !== false, side: !!tr.side };
    var pp = prep({ truck: tr, stops: model.stops, items: model.items }), pl = {}, pv = 0, k, q, rr, best = null, tried = 0;
    pp.items.forEach(function (it) { var n = Math.max(0, Math.floor(num(pool && pool[it.id]))); if (n > 0) { pl[it.id] = n; pv += n * it.pv; } });
    if (!(pv > 0)) return { blocks: [], left: {}, tried: 0 };
    if (rolikVar(blocks)) blocks = kutular(blocks).concat(dilimle(rolikleri(blocks, done)));   // rolik yığını engel sayılır
    if (blocks.some(function (b) { return b.yk; })) { done = cloneB(done || {}); blocks.forEach(function (b) { if (b.yk) done[b.id] = 1; }); }
    var ctx = { locked: blocks, pool: pl, done: done || null }, rnd = mulberry(20260711);
    function keep(r, tol) { r.tv = Math.max(1, Math.min(r.tv, 0.02 * pv)); tried++; if (!best || runBetter(r, best, tol)) best = r; }
    for (q = 0; q < STRATS.length; q++) keep(runOnce(truck, pp.items, STRATS[q], rules, null, ctx), 5);
    for (q = 0; q < 24 && (best.leftN > 0 || best.blocks.length > 1); q++) {
      var bs = STRATS[q % STRATS.length];
      keep(runOnce(truck, pp.items, { intra: bs.intra, inter: bs.inter, partial: bs.partial, rnd: rnd }, rules, null, ctx), 10);
    }
    var mx = Math.max(maxId(blocks), num(idBase)), left = {};
    best.items.forEach(function (it) { if (it.left > 0) left[it.id] = it.left; });
    return { blocks: best.blocks.map(function (b, i) { return outBlock(b, 'b' + (mx + 1 + i)); }), left: left, tried: tried };
  }

  /* ---------- bloğu hücre aralığıyla parçalama ---------- */
  // Bloğun (i0..i1 sıra, j0..j1 yan yana, k0..k1 kat) hücrelerinden oluşan dikdörtgen parça. Komşu parçalar aynı sınırı paylaşır (kayma payı kalmaz).
  function subBlock(T, i0, i1, j0, j1, k0, k1) {
    function bd(o, d, n, i) { return i >= n ? r2(o + d) : r2(o + d / n * i); }
    var c = cloneB(T), x0 = bd(T.x, T.dx, T.nx, i0), x1 = bd(T.x, T.dx, T.nx, i1 + 1), y0 = bd(T.y, T.dy, T.ny, j0), y1 = bd(T.y, T.dy, T.ny, j1 + 1), z0 = bd(T.z, T.dz, T.nz, k0), z1 = bd(T.z, T.dz, T.nz, k1 + 1);
    c.nx = i1 - i0 + 1; c.ny = j1 - j0 + 1; c.nz = k1 - k0 + 1; c.n = c.nx * c.ny * c.nz;
    c.x = x0; c.dx = r2(x1 - x0); c.y = y0; c.dy = r2(y1 - y0); c.z = z0; c.dz = r2(z1 - z0);
    return c;
  }
  // T'den (i0..i1, j0..j1, k0..k1) hücrelerini çıkarınca kalanlar: en çok 6 dikdörtgen parça
  function remainder(T, i0, i1, j0, j1, k0, k1) {
    var out = [];
    if (i0 > 0) out.push(subBlock(T, 0, i0 - 1, 0, T.ny - 1, 0, T.nz - 1));
    if (i1 < T.nx - 1) out.push(subBlock(T, i1 + 1, T.nx - 1, 0, T.ny - 1, 0, T.nz - 1));
    if (j0 > 0) out.push(subBlock(T, i0, i1, 0, j0 - 1, 0, T.nz - 1));
    if (j1 < T.ny - 1) out.push(subBlock(T, i0, i1, j1 + 1, T.ny - 1, 0, T.nz - 1));
    if (k0 > 0) out.push(subBlock(T, i0, i1, j0, j1, 0, k0 - 1));
    if (k1 < T.nz - 1) out.push(subBlock(T, i0, i1, j0, j1, k1 + 1, T.nz - 1));
    return out;
  }
  // Parçalara kimlik verir: en çok adetli parça asıl kimliği korur, ötekiler yeni kimlik alır
  function giveIds(T, parts, idc) {
    parts.sort(function (p, q) { return q.n - p.n; });
    parts.forEach(function (p, i) { p.id = i === 0 ? T.id : 'b' + (++idc.n); });
    return parts;
  }
  // Bloktan a sıra × b yan yana × c kat ayırır (kapı tarafındaki son sıralar, sağ taraf, üst katlar). Kalan dikdörtgen parçalara bölünür.
  function splitBy(blocks, id, a, b, c) {
    var T = null, i;
    for (i = 0; i < blocks.length; i++) if (blocks[i].id === id) T = blocks[i];
    if (!T || T.rl) return { ok: false, why: T ? 'yigin' : 'yok' };
    a = Math.floor(a); b = Math.floor(b); c = Math.floor(c);
    if (!(a >= 1 && b >= 1 && c >= 1) || a > T.nx || b > T.ny || c > T.nz) return { ok: false, why: 'olcu' };
    if (a === T.nx && b === T.ny && c === T.nz) return { ok: false, why: 'hepsi' };
    var idc = { n: maxId(blocks) };
    var piece = subBlock(T, T.nx - a, T.nx - 1, T.ny - b, T.ny - 1, T.nz - c, T.nz - 1);
    var rest = giveIds(T, remainder(T, T.nx - a, T.nx - 1, T.ny - b, T.ny - 1, T.nz - c, T.nz - 1), idc);
    piece.id = 'b' + (++idc.n);
    var out = blocks.filter(function (x) { return x.id !== id; }).map(cloneB).concat(rest, [piece]);
    stepSort(out);
    return { ok: true, blocks: out, piece: piece.id, ids: [piece.id].concat(rest.map(function (p) { return p.id; })) };
  }

  /* ---------- yerini al: o yerdeki mallar çıkar, boş yere yeniden dizilir ---------- */
  function cellRange(T, P) {
    function rg(o, n, c, p0, p1) {
      var i0 = Math.max(0, Math.floor((p0 + TOL - o) / c)), i1 = Math.min(n - 1, Math.ceil((p1 - TOL - o) / c) - 1);
      return i0 <= i1 ? [i0, i1] : null;
    }
    var a = rg(T.x, T.nx, T.dx / T.nx, P.x, P.x + P.dx), b = rg(T.y, T.ny, T.dy / T.ny, P.y, P.y + P.dy), c = rg(T.z, T.nz, T.dz / T.nz, P.z, P.z + P.dz);
    return a && b && c ? { i: a, j: b, k: c } : null;
  }
  // id'li bloğu (üstündekilerle) nx,ny konumuna koyar. Oradaki hücreler (bloğun oturacağı yükseklikten yukarısı, sütun boyunca) yerinden çıkar ve havuza girer; kalanlar fill ile boş yere dizilir.
  // Blok, ayak izinin altındaki en üst malın bulunduğu katta oturur (altı doluysa ve kurala uyuyorsa); olmazsa zemine iner.
  // Dönen: { ok, blocks, moved, pool, outN, left, leftN } ya da { ok:false, why }
  function displace(model, blocks, id, nx, ny, done) {
    var truck = model.truck, L = num(truck.L), W = num(truck.W), H = num(truck.H);
    var rolik = blocks.filter(function (b) { return b.rl; }), tam = blocks;
    blocks = kutular(blocks);
    var set = stackOf(id, blocks), base = null, im = itemMap(model), rules = { mix: true, heavy: !model.rules || model.rules.heavy !== false };
    blocks.forEach(function (b) { if (b.id === id) base = b; });
    if (!base) return { ok: false, why: rolik.some(function (b) { return b.id === id; }) ? 'yigin' : 'yok' };
    var yk = rolikleri(rolik, done).filter(function (q) { return q.yk; });
    if (yukluRolik(blocks.filter(function (b) { return set[b.id]; }), yk)) return { ok: false, why: 'rolik' };
    if (L - base.dx < -TOL || W - base.dy < -TOL) return { ok: false, why: 'sigmaz' };
    var x = Math.min(Math.max(0, nx), L - base.dx), y = Math.min(Math.max(0, ny), W - base.dy), ddx = x - base.x, ddy = y - base.y;
    var others = blocks.filter(function (b) { return !set[b.id]; }), fp = { x: x, y: y, dx: base.dx, dy: base.dy }, top = null;
    others.forEach(function (o) { if (overlapXY(fp, o) > 0 && (!top || o.z + o.dz > top.z + top.dz + 0.05)) top = o; });
    function attempt(z0) {
      var ddz = z0 - base.z, moved = [], k, m, x0 = Infinity, y0 = Infinity, x1 = 0, y1 = 0;
      blocks.forEach(function (b) { if (set[b.id]) { var c = cloneB(b); c.x = r2(b.x + ddx); c.y = r2(b.y + ddy); c.z = r2(Math.max(0, b.z + ddz)); moved.push(c); } });
      for (k = 0; k < moved.length; k++) {
        m = moved[k];
        if (m.x < -TOL || m.y < -TOL || m.x + m.dx > L + TOL || m.y + m.dy > W + TOL) return { ok: false, why: 'disari' };
        if (m.z + m.dz > H + TOL) return { ok: false, why: 'tavan' };
        if (yk.some(function (q) { return parcaRolik(m, q, -0.05); })) return { ok: false, why: 'rolik' };
        x0 = Math.min(x0, m.x); y0 = Math.min(y0, m.y); x1 = Math.max(x1, m.x + m.dx); y1 = Math.max(y1, m.y + m.dy);
      }
      var P = { x: x0, y: y0, z: z0, dx: x1 - x0, dy: y1 - y0, dz: Math.max(1, H - z0) }, idc = { n: maxId(tam) }, keep = [], pool = {}, outN = 0, hit = 0, yuklu = [];
      others.forEach(function (T) {
        var r = cellRange(T, P);
        if (!r) { keep.push(cloneB(T)); return; }
        hit++;
        var gone = (r.i[1] - r.i[0] + 1) * (r.j[1] - r.j[0] + 1) * (r.k[1] - r.k[0] + 1);
        pool[T.item] = (pool[T.item] || 0) + gone; outN += gone;
        giveIds(T, remainder(T, r.i[0], r.i[1], r.j[0], r.j[1], r.k[0], r.k[1]), idc).forEach(function (p) { keep.push(p); if (done && done[T.id]) yuklu.push(p.id); });
      });
      if (!hit) return { ok: false, why: 'bos' };
      var mb = moved.filter(function (b) { return b.id === id; })[0];
      if (z0 > 0.05) {
        var sp = supportOf(mb, keep, im), it = im[mb.item];
        if (sp.ratio < 0.98) return { ok: false, why: 'destek' };
        if (it && restLimit(it, mb.z, sp.sup.map(function (s) { return { item: im[s.item] || { id: s.item, kind: 'koli', kg: 0 }, cumKat: s.nz, nz: s.nz }; }), rules) < 1) return { ok: false, why: 'kural' };
      }
      if (yk.length && yukluRolik(others.filter(function (b) { return cellRange(b, P); }), yk)) return { ok: false, why: 'rolik' };
      return { ok: true, moved: moved, keep: keep, pool: pool, outN: outN, mb: mb, yuklu: yuklu };
    }
    var levels = (top && top.z > 0.05) ? [top.z, 0] : [0], res = null, why = 'tavan', li;
    for (li = 0; li < levels.length; li++) { res = attempt(levels[li]); if (res.ok) break; if (res.why !== 'bos') why = res.why; }
    if (!res.ok) return { ok: false, why: res.why === 'bos' ? 'bos' : why };
    // Kesilen malın üstünde duran ama ayak izinin dışına taşan mal havada kalmasın: o da çıkar, yeniden dizilir
    var r0 = {}, items = [], all0 = res.keep.concat(res.moved), here = {}, fell = false, k2;
    for (k2 in im) items.push(im[k2]);
    blocks.forEach(function (b) { r0[b.id] = supportOf(b, blocks, im).ratio; });
    var locked = settle(all0, items, rules, r0);
    locked.forEach(function (b) { here[b.id] = 1; });
    if (yk.length && yukluRolik(all0.filter(function (b) { return !here[b.id]; }), yk)) return { ok: false, why: 'rolik' };
    all0.forEach(function (b) { if (!here[b.id]) { if (set[b.id]) fell = true; res.pool[b.item] = (res.pool[b.item] || 0) + b.n; res.outN += b.n; } });
    if (fell) return { ok: false, why: 'destek' };
    res.yuklu.forEach(function (i) { if (here[i]) done[i] = 1; });   // yüklenmiş malın yerinde kalan parçaları da yüklüdür
    var f = rolik.length ? rolikliDoldur(model, prep(model), locked, tam, res.pool, done, 0) : fill(model, locked, res.pool, done), left = 0;
    for (k2 in f.left) left += f.left[k2];
    var all = locked.concat(f.blocks, rolik.map(cloneB));
    stepSort(all, done);
    return { ok: true, blocks: all, moved: res.mb, pool: res.pool, outN: res.outN, left: f.left, leftN: left };
  }

  // Yüklenmiş bir rolik bu kutulardan birine dayanıyor mu (öyleyse kutu yerinden oynamaz)
  function yukluRolik(kutu, yk) { return yk.some(function (q) { return kutu.some(function (b) { return parcaRolik(b, q, 0.1); }); }); }
  // Dökme rolik varken boş yere dizme: kutular duraklara göre, yığınlara yer bırakarak dizilir. tam: rolik blokları da içinde olan yerleşim
  function rolikliDoldur(model, pp, locked, tam, pool, done, idBase) {
    var P = rolikAyar(model), kopya = cloneB(done || {}), adet = {}, x0 = 0, rb = tam.filter(function (b) { return b.rl; });
    var tut = sabitRolik(pp, P, locked.concat(rb), kopya), R = duranlar(pp, tut, kopya);
    rb.forEach(function (b) { x0 = Math.max(x0, num(b.x0)); });
    pp.rolik.forEach(function (t) { adet[t.id] = t.qty; });
    tut.forEach(function (b) { adet[b.item] -= b.n; });
    return asamali(model, pp, P, locked, pool, done, Math.max(num(idBase), maxId(tam)), R, x0, adet, null);
  }

  /* ---------- listeyle eşleme: dizili plan, mal listesiyle birebir aynı kalsın ---------- */
  // Elle düzeltilmiş ya da yüklemesi başlamış planda liste değişince plan baştan kurulmaz; yalnızca listeye uymayan kısım düzeltilir:
  //   silinen mal çıkar · ölçüsü ya da kuralı değişen mal yeniden dizilir · azalan adet eksilir · artan ve yeni gelen mal boş yere dizilir.
  // Sonuçta her mal için: dizili adet + sığmayan adet = listedeki adet.
  function fitsItem(b, raw, it, truck) {
    if (b.x < -0.05 || b.y < -0.05 || b.x + b.dx > truck.L + 0.05 || b.y + b.dy > truck.W + 0.05 || b.z + b.dz > truck.H + 0.05) return false;
    if (!it.orients.length || (it.yanMax > 0 && b.ny > it.yanMax)) return false;
    var ox = b.ox || b.ux, oy = b.oy || b.uy, oz = b.oz || b.uz, any = false;
    // elle çevrilmiş blok da geçerlidir: palet yönü (yon) aranmaz, taban iki yönde de kabul edilir
    orientsOf({ l: raw.l, w: raw.w, h: raw.h, pay: raw.pay, dik: raw.dik, yan: raw.yan, ters: raw.ters }).forEach(function (o) {
      if (Math.abs(oz - o.dz) > 0.02) return;
      if ((Math.abs(ox - o.dx) < 0.02 && Math.abs(oy - o.dy) < 0.02) || (Math.abs(ox - o.dy) < 0.02 && Math.abs(oy - o.dx) < 0.02)) any = true;
    });
    if (!any) return false;
    var t = (it.sq ? Math.max(0, num(truck.tol)) : 0) + 0.06;
    return b.nx * ox - b.dx <= t && b.ny * oy - b.dy <= t && b.nz * oz - b.dz <= t;
  }
  // Dayanağı kalmayan, kurala uymayan ya da altındakini ezen bloklar çıkar (yeniden dizilmek üzere). r0: { kimlik: önceki dayanak oranı }
  function settle(cur, items, rules, r0) {
    for (;;) {
      var eb = engineBlocks(cur, items), kick = null;
      for (var n = 0; n < eb.length && !kick; n++) {
        var e = eb[n], it = e.item, own = (it.ustKg > 0 && it.kg > 0) ? Math.floor(it.ustKg / it.kg + 1e-9) + 1 : 1e9;
        if (e.nz > own || e.over || restLimit(it, e.z, e.supB, rules) < e.nz) kick = e;
        else if (e.z > 0.05) {
          if (tabanOran(e, e.supB, function (b) { return b.item.demir; }) < Math.min(0.98, r0[e.bid] === undefined ? 1 : r0[e.bid]) - 0.001) kick = e;
        }
      }
      if (!kick) return cur;
      cur = cur.filter(function (b) { return b.id !== kick.bid; });
    }
  }
  // Bloktan tam s adet eksiltir (kapı tarafındaki sıradan). Kalan en çok üç dikdörtgen parçadır.
  function takeOut(T, s) {
    var per = T.ny * T.nz, r = Math.ceil(s / per), k = r * per - s, out = [], i = T.nx - r;
    if (i > 0) out.push(subBlock(T, 0, i - 1, 0, T.ny - 1, 0, T.nz - 1));
    if (k > 0) {
      if (k % T.nz !== 0 && k % T.ny === 0) out.push(subBlock(T, i, i, 0, T.ny - 1, 0, k / T.ny - 1));
      else {
        var c = Math.floor(k / T.nz), m = k % T.nz;
        if (c > 0) out.push(subBlock(T, i, i, 0, c - 1, 0, T.nz - 1));
        if (m > 0) out.push(subBlock(T, i, i, c, c, 0, m - 1));
      }
    }
    return out;
  }
  // Yeni dizilen blok, aynı maldan bir komşuya tam oturuyorsa onunla birleşir (adım sayısı şişmesin). İki eski blok birleştirilmez: kullanıcı bilerek ayırmış olabilir.
  function joinNew(blocks, fresh, done) {
    function eq(a, b) { return Math.abs(a - b) < 0.015; }
    function same(a, b) { return Math.abs((a || 0) - (b || 0)) < 0.002; }
    var again = true, i, j;
    while (again) {
      again = false;
      outer:
      for (i = 0; i < blocks.length; i++) for (j = 0; j < blocks.length; j++) {
        var a = blocks[i], b = blocks[j];
        if (i === j || !fresh[b.id] || a.item !== b.item || done[a.id] || done[b.id]) continue;
        if (!same(a.ux, b.ux) || !same(a.uy, b.uy) || !same(a.uz, b.uz) || !same(a.ox, b.ox) || !same(a.oy, b.oy) || !same(a.oz, b.oz)) continue;
        var ex = eq(a.x, b.x) && eq(a.dx, b.dx), ey = eq(a.y, b.y) && eq(a.dy, b.dy), ez = eq(a.z, b.z) && eq(a.dz, b.dz);
        if (ey && ez && (eq(a.x + a.dx, b.x) || eq(b.x + b.dx, a.x))) { a.x = Math.min(a.x, b.x); a.nx += b.nx; a.dx = r2(a.dx + b.dx); }
        else if (ex && ez && (eq(a.y + a.dy, b.y) || eq(b.y + b.dy, a.y))) { a.y = Math.min(a.y, b.y); a.ny += b.ny; a.dy = r2(a.dy + b.dy); }
        else if (ex && ey && (eq(a.z + a.dz, b.z) || eq(b.z + b.dz, a.z))) { a.z = Math.min(a.z, b.z); a.nz += b.nz; a.dz = r2(a.dz + b.dz); }
        else continue;
        a.n = a.nx * a.ny * a.nz;
        blocks.splice(j, 1);
        again = true;
        break outer;
      }
    }
    return blocks;
  }
  // done: { blok kimliği: 1 } tıra yüklenmiş bloklar (çıkan ve bölünen bloklara göre güncellenir).
  // idBase: kullanılmış en büyük blok numarası; fotoğraf ve işaretler blok kimliğine bağlı olduğundan kimlikler yeniden kullanılmaz.
  // Dönen: { blocks, unplaced:[{item,qty}], bad, moved: yerinden çıkıp yeniden dizilen adet, added: yeni dizilen adet, fresh: { yeni blok kimliği: 1 } }
  // yarim: bir önceki eşleme bitmeden kalınmış, silinen malın blokları yerleşimden çıkmış ama üstündekiler henüz inmemiş; altı boşalan blok yerinde sayılmaz.
  function sync(model, blocks, done, idBase, yarim) {
    done = done || {};
    var truck = model.truck, pp = prep(model), im = {}, raws = {}, i, k, tam = blocks, yigili = pp.rolik.length > 0 || rolikVar(blocks);
    if (yigili) blocks = kutular(blocks);
    var rules = { mix: true, heavy: !model.rules || model.rules.heavy !== false };
    pp.items.forEach(function (it) { im[it.id] = it; });
    (model.items || []).forEach(function (r) { raws[r.id] = r; });
    var r0 = {}, was = {}, cur = [];
    blocks.forEach(function (b) { r0[b.id] = yarim ? 1 : supportOf(b, blocks, im).ratio; if (im[b.item]) was[b.item] = (was[b.item] || 0) + b.n; });
    blocks.forEach(function (b) {
      if (!im[b.item] || !fitsItem(b, raws[b.item], im[b.item], truck)) return;
      var c = cloneB(b);
      c.order = im[b.item].order;
      cur.push(c);
    });
    cur = settle(cur, pp.items, rules, r0);
    // Azalan adet: önce yüklenmemiş, üstünde mal olmayan ve en son sıradaki bloktan eksilt
    var idc = { n: Math.max(maxId(tam), num(idBase)) };
    pp.items.forEach(function (it) {
      var own = cur.filter(function (b) { return b.item === it.id; }), s = -it.qty;
      own.forEach(function (b) { s += b.n; });
      if (s <= 0) return;
      own.forEach(function (b) { b._top = 0; cur.forEach(function (c) { if (c.item !== it.id && restsOn(c, b)) b._top = 1; }); });
      own.sort(function (p, q) { return (done[p.id] ? 1 : 0) - (done[q.id] ? 1 : 0) || p._top - q._top || (q.step || 0) - (p.step || 0); });
      for (var n = 0; n < own.length && s > 0; n++) {
        var b = own[n], cutN = Math.min(s, b.n), parts = cutN < b.n ? takeOut(b, cutN) : [];
        cur = cur.filter(function (c) { return c.id !== b.id; });
        giveIds(b, parts, idc).forEach(function (p) { if (done[b.id] && p.id !== b.id) done[p.id] = done[b.id]; r0[p.id] = r0[b.id]; cur.push(p); });
        s -= cutN;
      }
      cur.forEach(function (b) { delete b._top; });
      cur = settle(cur, pp.items, rules, r0);
    });
    var pool = {}, stay = {}, left = {}, moved = 0, added = 0, need = 0;
    cur.forEach(function (b) { stay[b.item] = (stay[b.item] || 0) + b.n; });
    pp.items.forEach(function (it) { var n = it.qty - (stay[it.id] || 0); if (n > 0) { pool[it.id] = n; need += n; } });
    if (yigili) sabitRolik(pp, rolikAyar(model), cur.concat(tam.filter(function (b) { return b.rl; })), done);   // altındaki kutu yerinden çıkan yüklü rolik de yeniden dizilir
    // yerinden çıkan bloğun "yüklendi" işareti de düşer (yeni bloklar gelmeden önce)
    var durur = {};
    cur.forEach(function (b) { durur[b.id] = 1; }); tam.forEach(function (b) { if (b.rl) durur[b.id] = 1; });
    for (k in done) if (!durur[k]) delete done[k];
    var fresh = {};
    if (need) {
      var f = yigili ? rolikliDoldur(model, pp, cur, tam, pool, done, idc.n) : fill(model, cur, pool, done, idc.n);
      idc.n += f.blocks.length;
      left = f.left;
      f.blocks.forEach(function (b) { fresh[b.id] = 1; });
      cur = joinNew(cur.concat(f.blocks), fresh, done);
    }
    var per = {};
    cur.forEach(function (b) { per[b.item] = (per[b.item] || 0) + b.n; });
    pp.items.forEach(function (it) {
      var back = Math.max(0, Math.min(it.qty, was[it.id] || 0) - (stay[it.id] || 0)), put = (per[it.id] || 0) - (stay[it.id] || 0);
      moved += Math.min(back, put); added += Math.max(0, put - back);
    });
    if (yigili) {   // rolikler yeni kutu düzeninin üstüne baştan yığılır
      var eskiN = {}, y = yigin(model, cur.concat(tam.filter(function (b) { return b.rl; })), done, idc.n);
      tam.forEach(function (b) { if (b.rl) eskiN[b.item] = (eskiN[b.item] || 0) + b.n; });
      cur = y.blocks; idc.n = y.idMax;
      y.unplaced.forEach(function (u) { left[u.item] = u.qty; });
      pp.rolik.forEach(function (t) { added += Math.max(0, t.qty - (left[t.id] || 0) - (eskiN[t.id] || 0)); });
      cur.forEach(function (b) { if (b.rl && !done[b.id]) fresh[b.id] = 1; });
    }
    for (k in fresh) { for (i = 0; i < cur.length; i++) if (cur[i].id === k) break; if (i === cur.length) delete fresh[k]; }
    stepSort(cur, done);
    var un = [];
    (model.items || []).forEach(function (r) { if (left[r.id] > 0) un.push({ item: r.id, qty: left[r.id] }); });
    return { blocks: cur, unplaced: un, bad: pp.bad, moved: moved, added: added, fresh: fresh, idMax: idc.n };
  }

  // Bütün yükü boyuna kaydırır (çeki pimi fazla yüklüyse kapıya doğru). Yer yoksa ok:false.
  function shift(model, blocks, dx) {
    var L = num(model.truck.L), x0 = Infinity, x1 = 0;
    blocks.forEach(function (b) { x0 = Math.min(x0, b.x); x1 = Math.max(x1, b.x + b.dx); });
    if (!blocks.length) return { ok: false, why: 'yok' };
    dx = Math.floor(Math.max(-x0, Math.min(L - x1, dx)) * 10) / 10;
    if (Math.abs(dx) < 0.5) return { ok: false, why: 'yer' };
    return { ok: true, dx: dx, blocks: blocks.map(function (b) { var c = cloneB(b); c.x = r2(b.x + dx); if (b.rl) { c.x0 = r2(Math.max(0, num(b.x0) + dx)); if (!c.x0) delete c.x0; } return c; }) };
  }

  function rolikOrta(b) {   // rolik bloğunun ağırlık merkezi
    var y = 0, z = 0, n = b.rl.length / 2;
    for (var i = 0; i < b.rl.length; i += 2) { y += b.rl[i]; z += b.rl[i + 1]; }
    return { x: b.x + b.dx / 2, y: b.y + y / n, z: b.z + z / n };
  }

  /* ---------- sağ-sol denge ---------- */
  // Dizme hep sol duvardan başladığı için yarım dolu sıralar sola yığılır. Boyuna birbirinden ayrı bölümler, ağırlık ortalanacak şekilde
  // karşı duvara aynalanır. Ölçü, destek ve kat düzeni aynen kalır; indirme sırasını bozan ayna yapılmaz.
  function segsOf(blocks) {   // boyuna birbirinden ayrı bölümler
    var segs = [], cur = null;
    blocks.slice().sort(function (a, b) { return a.x - b.x; }).forEach(function (b) {
      if (!cur || b.x >= cur.end - TOL) { cur = { end: b.x + b.dx, list: [], m: 0, w: 0 }; segs.push(cur); }
      cur.end = Math.max(cur.end, b.x + b.dx); cur.list.push(b);
    });
    return segs;
  }
  function shutCount(blocks) {   // önce inecek malın kapıya giden yolunu, sonra inecek malın kapattığı çift sayısı
    var n = 0;
    for (var p = 0; p < blocks.length; p++) for (var q = 0; q < blocks.length; q++) {
      var a = blocks[p], c = blocks[q];
      if (c.order > a.order && c.x >= a.x + a.dx - TOL && a.y < c.y + c.dy - TOL && c.y < a.y + a.dy - TOL && a.z < c.z + c.dz - TOL && c.z < a.z + a.dz - TOL) n++;
    }
    return n;
  }
  function balance(truck, blocks, rules) {
    if (blocks.length < 2) return 0;
    var W = truck.W, segs = segsOf(blocks), i;
    if (segs.length < 2) return 0;
    var anyKg = blocks.some(function (b) { return b.item.kg > 0; }), tot = 0, sum0 = 0;
    function wt(b) { var n = b.nx * b.ny * b.nz; return anyKg ? n * b.item.kg : n * b.item.pv; }
    segs.forEach(function (s) { s.list.forEach(function (b) { var w = wt(b); tot += w; s.m += w * (b.y + b.dy / 2 - W / 2); }); sum0 += s.m; });
    if (!(tot > 0) || Math.abs(sum0) / tot < 0.02 * W) return 0;   // zaten ortada
    function blocked() { return rules.side ? 0 : shutCount(blocks); }
    function flip(s) { s.list.forEach(function (b) { b.y = Math.max(0, W - b.y - b.dy); }); s.m = -s.m; }
    var v0 = blocked(), ord = segs.slice().sort(function (a, b) { return Math.abs(b.m) - Math.abs(a.m); }), sum = 0, flipped = [];
    for (i = 0; i < ord.length; i++) {
      if (sum * ord[i].m > 0 && Math.abs(ord[i].m) / tot > 0.002 * W) {
        flip(ord[i]);
        if (blocked() > v0) flip(ord[i]); else flipped.push(ord[i]);
      }
      sum += ord[i].m;
    }
    if (Math.abs(sum) > Math.abs(sum0) - 0.015 * W * tot) { flipped.forEach(flip); return 0; }   // kazanç küçükse düz kalsın
    return flipped.length;
  }
  // Uyarıdaki "Ortala": boyuna ayrı bölümleri yan boşlukları kadar enine kaydırıp ağırlığı ortaya getirir. Bölüm içindeki dizilim değişmez.
  function center(model, blocks) {
    var W = num(model.truck.W), im = itemMap(model), out = kutular(blocks).map(cloneB), rolik = blocks.filter(function (b) { return b.rl; }).map(cloneB), segs = segsOf(out), tot = 0, sum = 0, side = !!model.truck.side;
    segs.forEach(function (s) {
      s.y0 = Infinity; s.y1 = 0;
      s.list.forEach(function (b) { var w = b.n * ((im[b.item] || {}).kg || 0); s.w += w; tot += w; sum += w * (b.y + b.dy / 2 - W / 2); s.y0 = Math.min(s.y0, b.y); s.y1 = Math.max(s.y1, b.y + b.dy); });
    });
    prep(model).rolik.forEach(function (t) { rolik.forEach(function (b) { if (b.item === t.id) { tot += b.n * t.kg; sum += b.n * t.kg * (rolikOrta(b).y - W / 2); } }); });   // yığın yerinde kalır, ağırlığı sayılır
    if (!(tot > 0)) return { ok: false, why: 'kg' };
    var from = sum / tot, v0 = side ? 0 : shutCount(out);
    segs.sort(function (a, b) { return b.w - a.w; }).forEach(function (s) {
      if (!(s.w > 0) || Math.abs(sum) / tot < 0.5) return;
      var dy = Math.round(Math.min(W - s.y1, Math.max(-s.y0, -sum / s.w)) * 10) / 10;
      if (Math.abs(dy) < 0.5) return;
      s.list.forEach(function (b) { b.y = r2(b.y + dy); });
      if (!side && shutCount(out) > v0) { s.list.forEach(function (b) { b.y = r2(b.y - dy); }); return; }
      sum += dy * s.w;
    });
    if (Math.abs(from) - Math.abs(sum / tot) < 1) return { ok: false, why: 'yer' };
    return { ok: true, blocks: out.concat(rolik), from: from, to: sum / tot };
  }

  /* ---------- ana giriş ---------- */
  // input: { truck:{L,W,H}, stops:[{id}], items:[...], rules:{mix,heavy} }
  function plan(input, opts) {
    opts = opts || {};
    var t0 = nowMs();
    var truck = { L: Math.max(10, num(input.truck && input.truck.L, 1360)), W: Math.max(10, num(input.truck && input.truck.W, 240)), H: Math.max(10, num(input.truck && input.truck.H, 285)), tol: Math.max(0, num(input.truck && input.truck.tol)) };
    var rules = { mix: !input.rules || input.rules.mix !== false, heavy: !input.rules || input.rules.heavy !== false, side: !!(input.truck && input.truck.side) };
    var pp = prep(input), s = pp.rolik.length ? planRolikli(input, truck, rules, pp, opts) : kutuPlan(truck, rules, pp.items, opts), unplaced = [];
    stepSort(s.blocks);
    s.blocks.forEach(function (b, i) { b.id = 'b' + (i + 1); });
    (input.items || []).forEach(function (it) { if (s.left[it.id] > 0) unplaced.push({ item: it.id, qty: s.left[it.id] }); });
    return { blocks: s.blocks, unplaced: unplaced, bad: pp.bad, meta: { tried: s.tried, ms: Math.round(nowMs() - t0), strategy: s.st, flips: s.flips } };
  }
  // Kutuları (rolik dışındaki malları) boş dorseye dizer. Dönen: { blocks, left: { mal: sığmayan }, tried, st, flips }
  function kutuPlan(truck, rules, mallar, opts) {
    var budget = opts.budget === undefined ? 400 : opts.budget;
    var tried = 0, r, k;
    var list = opts.strategies || STRATS;
    var extra = opts.random !== undefined ? opts.random : (mallar.length <= 40 ? 120 : mallar.length <= 120 ? 40 : 0);
    // Bir yer ayırma düzeniyle (yoksa null) tüm stratejileri dener, en iyisini döndürür.
    function search(reserve, nRandom, ms) {
      var ts = nowMs(), bestR = null, q, rr;
      for (q = 0; q < list.length; q++) {
        rr = runOnce(truck, mallar, list[q], rules, reserve);
        tried++;
        if (!bestR || runBetter(rr, bestR, 5)) bestR = rr;
        if (nowMs() - ts > ms) break;
      }
      // sabit tohumlu rastgele denemeler: her cihazda aynı sonucu verir; yalnızca belirgin kazanç varsa kabul edilir
      var rnd = mulberry(20260711);
      for (q = 0; q < nRandom && bestR.blocks.length > 1; q++) {
        var bs = STRATS[q % STRATS.length];
        rr = runOnce(truck, mallar, { intra: bs.intra, inter: bs.inter, partial: bs.partial, rnd: rnd }, rules, reserve);
        tried++;
        if (runBetter(rr, bestR, 10)) bestR = rr;
        if (nowMs() - ts > Math.max(ms, 900)) break;
      }
      return bestR;
    }
    var best = search(null, extra, budget);
    /* Hepsi sığmadıysa: derindeki (sonra inecek) durak, kapı tarafındaki durağın malına yer bırakacak şekilde de denenir.
       Böylece örneğin 1 koli fazlası yüzünden koca bir palet dışarıda kalmaz; en az hacim dışarıda kalan plan seçilir. */
    if (best.leftN > 0 && opts.reserve !== false) {
      var ords = [];
      mallar.forEach(function (it) { if (ords.indexOf(it.order) < 0) ords.push(it.order); });
      ords.sort(function (a, b) { return b - a; });
      if (ords.length > 1) {
        var needs = {}, seenMap = {};
        var need = function (sub) {
          var len = Infinity;
          [STRATS[0], STRATS[8], STRATS[16]].forEach(function (st) {
            var q = runOnce(truck, sub, st, rules, null);
            if (q.leftN === 0) len = Math.min(len, q.usedLen);
          });
          return isFinite(len) ? len : truck.L;
        };
        ords.forEach(function (o) {
          var g = mallar.filter(function (it) { return it.order === o; }), hard = g.filter(function (it) { return rankOf(it) <= 1; });
          needs[o] = { all: need(g), hard: hard.length ? need(hard) : 0 };
        });
        ['all', 'hard'].forEach(function (key) {
          var m = {}, any = false, a2, b2;
          for (a2 = 0; a2 < ords.length; a2++) { var sum = 0; for (b2 = a2 + 1; b2 < ords.length; b2++) sum += needs[ords[b2]][key]; m[ords[a2]] = sum; if (sum > 0) any = true; }
          var sig = JSON.stringify(m);
          if (!any || seenMap[sig]) return;
          seenMap[sig] = 1;
          r = search(m, Math.min(extra, 40), 250);
          if (runBetter(r, best, 5)) { best = r; best.res = m; }
        });
        if (best.res && best.leftN > 0 && truck.L - best.usedLen >= 10) {
          var slack = truck.L - best.usedLen, m2 = {};
          for (k in best.res) m2[k] = Math.max(0, best.res[k] - slack);
          r = search(m2, Math.min(extra, 40), 250);
          if (runBetter(r, best, 5)) { best = r; best.res = m2; }
        }
      }
    }
    var flips = opts.balance === false ? 0 : balance(truck, best.blocks, rules);
    var left = {}, blocks = best.blocks.map(function (b, i) {
      var ob = {
        id: 'b' + (i + 1), item: b.item.id, order: b.order,
        x: r2(b.x), y: r2(b.y), z: r2(b.z), dx: r2(b.dx), dy: r2(b.dy), dz: r2(b.dz),
        nx: b.nx, ny: b.ny, nz: b.nz, ux: r4(b.e.dx), uy: r4(b.e.dy), uz: r4(b.e.dz), v: b.o.v,
        n: b.nx * b.ny * b.nz
      };
      // sıkıştırılmış blok: gerçek (sıkışmamış) parça ölçüsü ayrıca tutulur
      if (b.e.dx < b.o.dx - 1e-6 || b.e.dy < b.o.dy - 1e-6 || b.e.dz < b.o.dz - 1e-6) { ob.sq = 1; ob.ox = r2(b.o.dx); ob.oy = r2(b.o.dy); ob.oz = r2(b.o.dz); }
      return ob;
    });
    best.items.forEach(function (it) { if (it.left > 0) left[it.id] = it.left; });
    return { blocks: blocks, left: left, tried: tried, st: best.st, flips: flips };
  }

  function r2(v) { return Math.round(v * 100) / 100; }
  function r4(v) { return Math.round(v * 10000) / 10000; }
  function uvol(b) { return b.rl ? b.ux * b.uy * b.uy * Math.PI / 4 : (b.ox || b.ux) * (b.oy || b.uy) * (b.oz || b.uz); }

  /* ---------- geometri yardımcıları (elle düzenleme ve denetim) ---------- */
  function hit3(a, b) {
    return a.x < b.x + b.dx - TOL && b.x < a.x + a.dx - TOL &&
      a.y < b.y + b.dy - TOL && b.y < a.y + a.dy - TOL &&
      a.z < b.z + b.dz - TOL && b.z < a.z + a.dz - TOL;
  }
  function restsOn(top, bot) { return Math.abs(top.z - (bot.z + bot.dz)) < 0.05 && overlapXY(top, bot) > 0; }
  function stackOf(id, blocks) {
    var set = {}, queue = [], i;
    for (i = 0; i < blocks.length; i++) if (blocks[i].id === id) { set[id] = 1; queue.push(blocks[i]); }
    while (queue.length) {
      var cur = queue.pop();
      for (i = 0; i < blocks.length; i++) {
        var b = blocks[i];
        if (!b.rl && !cur.rl && !set[b.id] && restsOn(b, cur)) { set[b.id] = 1; queue.push(b); }
      }
    }
    return set;
  }
  function dropZ(r, others) {
    var z = 0;
    for (var i = 0; i < others.length; i++) if (overlapXY(r, others[i])) z = Math.max(z, others[i].z + others[i].dz);
    return z;
  }
  // Bloğun altının ne kadarı dolu (0-1). Demirin üstündeki parçanın en az yarısı demire basıyorsa taşan kenarını takoz taşır: o parçanın altı dolu sayılır.
  function tabanOran(b, sup, demirMi) {
    var a = 0, tam = b.dx * b.dy, i, j, k;
    for (i = 0; i < sup.length; i++) a += overlapXY(b, sup[i]);
    if (a >= 0.98 * tam || !demirMi || !sup.some(demirMi)) return a / tam;
    var w = b.dx / b.nx, d = b.dy / b.ny;
    for (a = 0, i = 0; i < b.nx; i++) for (j = 0; j < b.ny; j++) {
      var c = { x: b.x + i * w, y: b.y + j * d, dx: w, dy: d }, t = 0, dm = 0;
      for (k = 0; k < sup.length; k++) { var o = overlapXY(c, sup[k]); t += o; if (demirMi(sup[k])) dm += o; }
      a += dm >= 0.5 * w * d - 0.01 ? w * d : t;
    }
    return a / tam;
  }
  // im (isteğe bağlı): mal bilgisi; verilirse demirin üstündeki taşma takozla desteklenmiş sayılır. Rolik bloğunda sup: dayandığı bloklar.
  function supportOf(b, others, im) {
    var sup = [], i, o;
    if (b.rl) {   // yerde duran rolik kimseye yaslanmaz; sonradan aradaki deliğe sokulan da taşımaz, adımı daha sonradır
      var A = rolikleri([b]).filter(function (q) { return q.z - q.r > I.DEG; });
      for (i = 0; i < others.length; i++) {
        o = others[i];
        if (o.id === b.id || (o.rl && o.step > b.step)) continue;
        if (o.rl ? rolikleri([o]).some(function (p) { return A.some(function (q) { var dy = q.y - p.y, dz = q.z - p.z, s = q.r + p.r + I.DEG; return dz > 0.5 && dy * dy + dz * dz < s * s && Math.min(p.x1, q.x1) - Math.max(p.x0, q.x0) > 0.5; }); })
          : A.some(function (q) { return q.z > o.z + o.dz && parcaRolik(o, q, I.DEG); })) sup.push(o);
      }
      return { ratio: 1, sup: sup };
    }
    if (b.z < 0.05) return { ratio: 1, sup: [] };
    for (i = 0; i < others.length; i++) { o = others[i]; if (o.id !== b.id && !o.rl && Math.abs(o.z + o.dz - b.z) < 0.05 && overlapXY(b, o) > 0) sup.push(o); }
    return { ratio: tabanOran(b, sup, im ? function (q) { var it = im[q.item]; return !!it && (it.demir || it.kind === 'demir'); } : null), sup: sup };
  }

  function itemMap(model) {
    var pp = prep(model), m = {};
    pp.items.forEach(function (it) { m[it.id] = it; });
    return m;
  }

  // Bloğu (üstündekilerle birlikte) yeni yere koymayı dener. Dönen: {ok, blocks} ya da {ok:false, why}
  function moveTo(model, blocks, id, nx, ny, opts) {
    opts = opts || {};
    var truck = model.truck, im = itemMap(model);
    var rules = { mix: true, heavy: !model.rules || model.rules.heavy !== false };
    // Yüklenmemiş rolikler yolu kapatmaz: kutu yerine oturunca yığın yeniden hesaplanır (yigin). Yüklenmiş rolik ve onu taşıyan kutu oynamaz.
    var rolik = blocks.filter(function (b) { return b.rl; }), yk = rolikleri(rolik, opts.done).filter(function (q) { return q.yk; });
    if (rolik.length) blocks = kutular(blocks);
    var set = stackOf(id, blocks), base = null, i;
    for (i = 0; i < blocks.length; i++) if (blocks[i].id === id) base = blocks[i];
    if (!base) return { ok: false, why: rolik.some(function (b) { return b.id === id; }) ? 'yigin' : 'yok' };
    if (yk.length && yukluRolik(blocks.filter(function (b) { return set[b.id]; }), yk)) return { ok: false, why: 'rolik' };
    var others = blocks.filter(function (b) { return !set[b.id]; });
    var x = Math.min(Math.max(0, nx), truck.L - base.dx), y = Math.min(Math.max(0, ny), truck.W - base.dy);
    if (truck.L - base.dx < -TOL || truck.W - base.dy < -TOL) return { ok: false, why: 'sigmaz' };
    var ddx = x - base.x, ddy = y - base.y;
    // üstündekiler taban alanının dışına taşıyorsa hepsinin sınırını hesaba kat
    var z = dropZ({ x: x, y: y, dx: base.dx, dy: base.dy }, others);
    var ddz = z - base.z;
    var moved = blocks.filter(function (b) { return set[b.id]; }).map(function (b) {
      var c = {}; for (var k in b) c[k] = b[k];
      c.x = r2(b.x + ddx); c.y = r2(b.y + ddy); c.z = r2(b.z + ddz);
      return c;
    });
    var nb = null;
    for (i = 0; i < moved.length; i++) {
      var m = moved[i];
      if (m.id === id) nb = m;
      if (m.x < -TOL || m.y < -TOL || m.x + m.dx > truck.L + TOL || m.y + m.dy > truck.W + TOL) return { ok: false, why: 'disari' };
      if (m.z + m.dz > truck.H + TOL) return { ok: false, why: 'tavan' };
      for (var j = 0; j < others.length; j++) if (hit3(m, others[j])) return { ok: false, why: 'carpisma' };
      for (j = 0; j < yk.length; j++) if (parcaRolik(m, yk[j], -0.05)) return { ok: false, why: 'carpisma' };
    }
    var sp = supportOf(nb, others, im);
    if (sp.ratio < (opts.minSupport || 0.98)) return { ok: false, why: 'destek', ratio: sp.ratio };
    // Üstündeki yığın da birlikte gider. İki malın arasına köprü kurmuş bir blok, altındakilerden biri kalıp öbürü gidince havada kalabilir.
    var nowAll = others.concat(moved);
    for (i = 0; i < moved.length; i++) {
      var mv = moved[i];
      if (mv.id === id) continue;
      var was = null;
      for (var wj = 0; wj < blocks.length; wj++) if (blocks[wj].id === mv.id) was = blocks[wj];
      var r0 = was ? supportOf(was, blocks, im).ratio : 1, r1 = supportOf(mv, nowAll, im).ratio;
      if (r1 < Math.min(opts.minSupport || 0.98, r0) - 0.001) return { ok: false, why: 'destek', ratio: r1 };
    }
    // Kurallar taşınan yığının tamamı için, alttaki bütün katlarla birlikte aranır
    if (nb.z > 0.05) {
      var list = []; for (i in im) list.push(im[i]);
      var eb = engineBlocks(nowAll, list);
      for (i = 0; i < eb.length; i++) if (set[eb[i].bid] && im[eb[i].item.id] && eb[i].supB.length && restLimit(eb[i].item, eb[i].z, eb[i].supB, rules) < eb[i].nz) return { ok: false, why: 'kural' };
    }
    // Adım numaraları yeniden verilir; gerçek planın blokları bozulmasın (önizleme/iptal edilen hamle) diye diğerleri kopyalanır.
    var out = others.map(cloneB).concat(moved, rolik.map(cloneB));
    stepSort(out);
    return { ok: true, blocks: out, moved: nb };
  }

  // Bir yöne doğru, bir şeye değene kadar kaydırır. dir: [-1,0] kabine, [1,0] kapıya, [0,-1] sola, [0,1] sağa
  function slide(model, blocks, id, dir, maxDist, done) {
    var truck = model.truck, set = stackOf(id, blocks), base = null, i, j;
    for (i = 0; i < blocks.length; i++) if (blocks[i].id === id) base = blocks[i];
    if (!base || base.rl) return { ok: false, why: base ? 'yigin' : 'yok' };
    var others = blocks.filter(function (b) { return !set[b.id] && !b.rl; });
    var moved = blocks.filter(function (b) { return set[b.id]; });
    var dist = Infinity;
    for (i = 0; i < moved.length; i++) {
      var m = moved[i];
      var wall = dir[0] < 0 ? m.x : dir[0] > 0 ? truck.L - (m.x + m.dx) : dir[1] < 0 ? m.y : truck.W - (m.y + m.dy);
      dist = Math.min(dist, wall);
      for (j = 0; j < others.length; j++) {
        var o = others[j];
        if (!(m.z < o.z + o.dz - TOL && o.z < m.z + m.dz - TOL)) continue;
        if (dir[0] !== 0) {
          if (!(m.y < o.y + o.dy - TOL && o.y < m.y + m.dy - TOL)) continue;
          var g = dir[0] < 0 ? m.x - (o.x + o.dx) : o.x - (m.x + m.dx);
          if (g > -TOL) dist = Math.min(dist, Math.max(0, g));
        } else {
          if (!(m.x < o.x + o.dx - TOL && o.x < m.x + m.dx - TOL)) continue;
          var g2 = dir[1] < 0 ? m.y - (o.y + o.dy) : o.y - (m.y + m.dy);
          if (g2 > -TOL) dist = Math.min(dist, Math.max(0, g2));
        }
      }
    }
    if (maxDist !== undefined) dist = Math.min(dist, maxDist);
    if (!(dist > 0.05)) return { ok: false, why: 'yasli' };
    // tam mesafe geçerli değilse (destek biterse) geçerli en uzak noktayı ara
    var tryAt = function (d) { return moveTo(model, blocks, id, base.x + dir[0] * d, base.y + dir[1] * d, { done: done }); };
    var r = tryAt(dist);
    if (r.ok && Math.abs(r.moved.z - base.z) < 0.05) return r;
    var lo = 0, hi = dist, bestR = null;
    for (i = 0; i < 14; i++) {
      var mid = (lo + hi) / 2, t = tryAt(mid);
      if (t.ok && Math.abs(t.moved.z - base.z) < 0.05) { lo = mid; bestR = t; } else hi = mid;
    }
    if (bestR && lo > 0.5) return bestR;
    if (r.ok) return r;
    return { ok: false, why: r.why || 'destek' };
  }

  // Bloğu yerinde 90° çevirir (üstünde mal yoksa).
  function rotate(model, blocks, id, done) {
    var set = stackOf(id, blocks), n = 0, k, yk = rolikleri(blocks, done).filter(function (q) { return q.yk; });
    if (yk.length && yukluRolik(blocks.filter(function (b) { return b.id === id && !b.rl; }), yk)) return { ok: false, why: 'rolik' };   // çevrilince yanına dayanan yüklü rolikler boşta kalırdı
    for (k in set) n++;
    if (n > 1) return { ok: false, why: 'ustu-dolu' };
    var nbks = blocks.map(function (b) {
      if (b.id !== id || b.rl) return b;
      var c = {}; for (var q in b) c[q] = b[q];
      c.dx = b.dy; c.dy = b.dx; c.nx = b.ny; c.ny = b.nx; c.ux = b.uy; c.uy = b.ux;
      if (b.sq) { c.ox = b.oy; c.oy = b.ox; }
      return c;
    });
    var base = null;
    nbks.forEach(function (b) { if (b.id === id) base = b; });
    return moveTo(model, nbks, id, base.x, base.y, { done: done });
  }

  // Bloktan bir dilim ayırır: 'x' kapı tarafındaki son sıra, 'y' sağdaki dizi, 'z' üst kat. Ayrılan parça ayrı bloktur.
  function split(blocks, id, axis) {
    var b = null, i, mx = 0;
    for (i = 0; i < blocks.length; i++) {
      if (blocks[i].id === id) b = blocks[i];
      var k = parseInt(String(blocks[i].id).replace(/\D/g, ''), 10); if (k > mx) mx = k;
    }
    if (!b || b.rl) return { ok: false, why: b ? 'yigin' : 'yok' };
    var n = axis === 'x' ? b.nx : axis === 'y' ? b.ny : b.nz;
    if (n < 2) return { ok: false, why: 'tek' };
    var a = {}, c = {}, q;
    for (q in b) { a[q] = b[q]; c[q] = b[q]; }
    if (axis === 'x') { a.nx = n - 1; a.dx = r2(b.dx * (n - 1) / n); c.nx = 1; c.dx = r2(b.dx - a.dx); c.x = r2(b.x + a.dx); }
    else if (axis === 'y') { a.ny = n - 1; a.dy = r2(b.dy * (n - 1) / n); c.ny = 1; c.dy = r2(b.dy - a.dy); c.y = r2(b.y + a.dy); }
    else { a.nz = n - 1; a.dz = r2(b.dz * (n - 1) / n); c.nz = 1; c.dz = r2(b.dz - a.dz); c.z = r2(b.z + a.dz); }
    a.n = a.nx * a.ny * a.nz; c.n = c.nx * c.ny * c.nz; c.id = 'b' + (mx + 1);
    var out = blocks.map(function (x) { return x.id === id ? a : cloneB(x); });
    out.push(c);
    stepSort(out);
    return { ok: true, blocks: out, piece: c.id };
  }

  // Tek mal için en sık sıra: yan yana × kat ve tuttuğu boy (mal penceresindeki bilgi satırı için)
  function rowOf(raw, truck) {
    var pp = prep({ truck: truck, stops: [{ id: raw.stop }], items: [raw] });
    if (!pp.items.length) return null;
    var it = pp.items[0], L = num(truck.L), W = num(truck.W), H = num(truck.H), best = null;
    rowTypes(it, L, W, H, it.kat > 0 ? it.kat : 1e9, { tol: Math.max(0, num(truck.tol)), capS: Infinity }).forEach(function (r) {
      var d = r.per / r.o.dx;
      if (!best || d > best.d + 1e-9 || (Math.abs(d - best.d) < 1e-9 && r.per > best.per))
        best = { d: d, my: r.my, mz: r.mz, per: r.per, depth: r.o.dx, sq: r.my * r.o.dy > W + TOL || r.mz * r.o.dz > H + TOL };
    });
    return best;
  }

  // Dökme rolikte aynı bilgi: bir boyda (roliğin boyu kadar yerde) kaç tane sığar, dorseye kaç boy girer
  function rolikSay(raw, truck) {
    var pp = prep({ truck: truck, stops: [{ id: raw.stop }], items: [raw] }), t = pp.rolik[0], P = rolikAyar({ truck: truck });
    if (!t || !t.girer || t.B > P.L + TOL || t.D > P.yR - P.yL + TOL || t.D > P.zMax + TOL) return null;
    var en = P.yR - P.yL, n = Math.floor(en / t.D + 1e-9), kat = 1 + Math.floor((P.zMax - t.D) / (t.D * 0.8660254) + 1e-9), tah = kat * n - (en - n * t.D < t.D / 2 ? Math.floor(kat / 2) : 0);
    if (t.kat > 0) tah = Math.min(tah, t.kat * n);
    if (tah <= 1500) tah = I.yigin({ L: t.B, x0: 0, zMax: P.zMax, yL: P.yL, yR: P.yR, order: 1, side: true, kutu: [], rolik: [], tur: [{ id: 'x', D: t.D, B: t.B, kg: 0, adet: 3000, zemin: false, ustYok: t.ustYok, kat: t.kat }] }).R.length;
    return { per: tah, boy: t.B, sira: Math.floor((P.L + TOL) / t.B) };
  }

  /* ---------- yük sabitleme: direk, gırgır, ştanga, takoz ---------- */
  // Yerleşimden her seferinde yeniden hesaplanır, kayda yazılmaz. Dönen: istif.js sabitle sonucu + dorsenin baba, çadır demiri ve kapak yerleri (blokların köşesine göre).
  function sabitle(model, blocks) {
    var t = model.truck || {}, im = itemMap(model), P = rolikAyar(model), L0 = num(t.L0) || P.L, H0 = num(t.H0) || P.H, tente = !!t.tente, i;
    var kapak = tente ? Math.min(Math.max(0, num(t.kapak)), H0 * 0.8) : 0, nb = Math.max(1, Math.min(20, num(t.baba) > 0 ? Math.round(L0 / num(t.baba)) : 1)), nc = Math.min(12, Math.round(Math.max(0, num(t.cadir)))), baba = [], cadir = [];
    if (tente) {
      for (i = 0; i <= nb; i++) baba.push(r2(L0 * i / nb - num(t.offX)));
      for (i = 1; i <= nc; i++) cadir.push(Math.round((kapak + (H0 - kapak) * i / (nc + 1)) * 10) / 10);
    }
    var s = I.sabitle({ L: P.L, W: P.W, H: H0, tente: tente, kapak: kapak, baba: baba, cadir: cadir, direk: tente ? num(t.direk) : 0, destek: num(t.destek) === 1 ? 1 : 2, yL: P.yL, yR: P.yR },
      kutular(blocks).map(function (b) { var it = im[b.item] || {}; return { x: b.x, y: b.y, z: b.z, dx: b.dx, dy: b.dy, dz: b.dz, nx: b.nx, ny: b.ny, nz: b.nz, step: b.step, item: b.item, demir: !!it.demir, cik: num(it.cik) }; }), rolikleri(blocks));
    s.baba = baba; s.cadir = cadir; s.kapak = kapak; s.tente = tente;
    return s;
  }

  // Dökme rolikli yükte bir adım yüklenirken yol açık mı: arkadan, soldan, sağdan. Daha önce yüklenenlere parça parça (her rolik, her kutu bloğu) bakılır.
  function giris(blocks, b) {
    var P = [], f = 0;
    function parcalar(e) { return e.rl ? rolikleri([e]).map(I.parca) : [I.kutuParca(e)]; }
    blocks.forEach(function (e) { if (e.step < b.step) P = P.concat(parcalar(e)); });
    parcalar(b).forEach(function (p) { P.forEach(function (q) { f |= I.engel(p, q); }); });
    return { rear: !(f & 4), left: !(f & 1), right: !(f & 2) };
  }

  // Dökme rolikli yükte indirme sırası: sonra inecek mal, önce ineceğin üstünde ya da çıkacağı her yönde mi? Parça parça (her rolik, her kutu bloğu) bakılır.
  function yolKapali(blocks, side) {
    var P = [], out = [], gor = {};
    function ekle(b, p) { p.b = b; P.push(p); }
    blocks.forEach(function (b) { if (b.rl) rolikleri([b]).forEach(function (q) { ekle(b, I.parca(q)); }); else ekle(b, I.kutuParca(b)); });
    P.forEach(function (p) {
      if (gor[p.b.id]) return;
      var f = 0, ust = null, arka = null, e, i;
      for (i = 0; i < P.length && !ust; i++) {
        if (P[i].b.order <= p.b.order) continue;
        f |= e = I.engel(p, P[i]);
        if (e === 8) ust = P[i]; else if (e === 4) arka = P[i];
      }
      if (I.cikamaz(f, side)) { gor[p.b.id] = 1; out.push({ a: p.b.id, b: (ust || arka).b.id }); }
    });
    return out;
  }

  /* ---------- denetim ve özet ---------- */
  function analyze(model, blocks, unplaced) {
    var truck = model.truck, L = num(truck.L), W = num(truck.W), H = num(truck.H);
    var stops = model.stops || [], ordOf = {}, i, j;
    stops.forEach(function (s, k) { ordOf[s.id] = k + 1; });
    var raw = {};
    (model.items || []).forEach(function (it) { raw[it.id] = it; });
    var n = 0, vol = 0, kg = 0, used = 0, mx = 0, my = 0, mz = 0, per = {}, yigili = rolikVar(blocks), R = null;
    blocks.forEach(function (b) {
      var it = raw[b.item] || {}, w = b.n * Math.max(0, num(it.kg)), c = b.rl ? rolikOrta(b) : null;
      b.order = ordOf[it.stop] || b.order;
      n += b.n; vol += b.n * uvol(b); kg += w; used = Math.max(used, b.x + b.dx);
      mx += w * (b.x + b.dx / 2); my += w * (c ? c.y : b.y + b.dy / 2); mz += w * (c ? c.z : b.z + b.dz / 2);
      var p = per[b.order] || (per[b.order] = { order: b.order, n: 0, vol: 0, kg: 0, x0: Infinity, x1: 0, blocks: 0 });
      p.n += b.n; p.vol += b.n * uvol(b); p.kg += w; p.x0 = Math.min(p.x0, b.x); p.x1 = Math.max(p.x1, b.x + b.dx); p.blocks++;
    });
    var out = {
      n: n, vol: vol, kg: kg, truckVol: L * W * H, fill: L * W * H > 0 ? vol / (L * W * H) : 0, usedLen: used, free: Math.max(0, L - used),
      cg: kg > 0 ? { x: mx / kg, y: my / kg, z: mz / kg } : null, stops: [], gaps: [], viol: [], unsup: [], crush: [], axle: null,
      payloadMax: (num(truck.gross) > 0) ? Math.max(0, num(truck.gross) - num(truck.tare)) : null
    };
    stops.forEach(function (s, k) {
      var p = per[k + 1] || { order: k + 1, n: 0, vol: 0, kg: 0, x0: 0, x1: 0, blocks: 0 };
      p.id = s.id; if (!isFinite(p.x0)) p.x0 = 0;
      out.stops.push(p);
    });
    // çıkışta ve her duraktan sonra arkada kalan boşluk
    if (blocks.length) {
      out.gaps.push({ order: 0, gap: Math.max(0, L - used), rear: used });
      for (i = 1; i < stops.length; i++) {
        var rear = 0, any = false, gone = false;
        blocks.forEach(function (b) { if (b.order > i) { any = true; rear = Math.max(rear, b.x + b.dx); } else if (b.order === i) gone = true; });
        if (any && gone) out.gaps.push({ order: i, gap: Math.max(0, L - rear), rear: rear });
      }
    }
    // indirme sırası ihlali: erken inen malın üstü, ya da ulaşılacağı her yön (arka; yanlar açıksa sol ve sağ) geç inen malla kapalı
    var side = !!truck.side;
    if (yigili) { R = rolikleri(blocks); if (stops.length > 1) out.viol = yolKapali(blocks, side); }
    else for (i = 0; i < blocks.length; i++) {
      var a = blocks[i], above = null, rearQ = null, leftQ = null, rightQ = null;
      for (j = 0; j < blocks.length; j++) {
        var q = blocks[j];
        if (q.order <= a.order) continue;
        var zo = a.z < q.z + q.dz - TOL && q.z < a.z + a.dz - TOL;
        var yo = a.y < q.y + q.dy - TOL && q.y < a.y + a.dy - TOL, xo = a.x < q.x + q.dx - TOL && q.x < a.x + a.dx - TOL;
        if (q.z >= a.z + a.dz - TOL && overlapXY(a, q) > 0) { above = q; break; }
        if (zo && yo && q.x >= a.x + a.dx - TOL) rearQ = q;
        if (zo && xo && q.y + q.dy <= a.y + TOL) leftQ = q;
        if (zo && xo && q.y >= a.y + a.dy - TOL) rightQ = q;
      }
      if (above) out.viol.push({ a: a.id, b: above.id });
      else if (rearQ && (!side || (leftQ && rightQ))) out.viol.push({ a: a.id, b: rearQ.id });
    }
    // ezilme: en alttaki parçanın üstüne binen yük, o mal için girilen sınırı aşıyor mu? Parça parça bakılır; yük bir köşede toplanmış olabilir.
    blocks.forEach(function (bb) {
      var it = raw[bb.item] || {}, lim = Math.max(0, num(it.ustKg));
      if (!(lim > 0)) return;
      if (bb.rl) return;
      var per = ustYuk(bb, blocks, raw, R) + (bb.nz - 1) * Math.max(0, num(it.kg));
      if (per > lim * 1.002 + 0.5) out.crush.push({ id: bb.id, kg: per, max: lim });
    });
    blocks.forEach(function (b) {
      if (b.rl) return;
      var s = supportOf(b, blocks, raw);
      if (s.ratio < 0.9) out.unsup.push({ id: b.id, ratio: s.ratio });
    });
    if (yigili) {
      var bosta = {}, kutu = kutular(blocks), rb = blocks.filter(function (b) { return b.rl; });
      rolikBosta(rolikAyar(model), rb, kutu, itemMap(model)).forEach(function (q) { bosta[q.blok] = (bosta[q.blok] || 0) + 1; });
      rb.forEach(function (b) { if (bosta[b.id]) out.unsup.push({ id: b.id, ratio: 1 - bosta[b.id] / b.n }); });
    }
    // tahmini aks yükleri (kiriş modeli): çeki pimi ve dorse aks grubu
    var kp = num(truck.kp, 160), ax = num(truck.ax, 925), tt = Math.max(0, num(truck.trTare, 0));
    if (kg > 0 && ax - kp > 10) {
      var span = ax - kp, cgx = mx / kg;
      var onAx = kg * (cgx - kp) / span + 0.75 * tt, onKp = kg * (ax - cgx) / span + 0.25 * tt;
      var axMax = num(truck.axMax, 24000), kpMax = num(truck.kpMax, 11500);
      out.axle = {
        kp: onKp, ax: onAx, kpMax: kpMax, axMax: axMax,
        // sınır 0 ya da boşsa o taraf denetlenmez
        cgMin: kpMax > 0 ? ax - (kpMax - 0.25 * tt) * span / kg : -Infinity, cgMax: axMax > 0 ? kp + (axMax - 0.75 * tt) * span / kg : Infinity, kpPos: kp, axPos: ax
      };
      // Her boşaltmadan sonra kalan yükle aks yükleri. Kapı tarafındaki (aks grubunun gerisindeki) yük inince
      // ağırlık merkezi öne kayar; çekiciye binen yük çıkıştakinden bile fazla olabilir.
      out.axleAfter = [];
      for (i = 1; i < stops.length; i++) {
        var rk = 0, rx = 0;
        for (j = 0; j < blocks.length; j++) {
          var bb2 = blocks[j];
          if (bb2.order <= i) continue;
          var w2 = bb2.n * Math.max(0, num((raw[bb2.item] || {}).kg));
          rk += w2; rx += w2 * (bb2.x + bb2.dx / 2);
        }
        if (!(rk > 0)) continue;
        var c2 = rx / rk;
        out.axleAfter.push({ order: i, kg: rk, kp: rk * (ax - c2) / span + 0.25 * tt, ax: rk * (c2 - kp) / span + 0.75 * tt });
      }
    }
    out.unplaced = unplaced || [];
    return out;
  }

  return {
    plan: plan, analyze: analyze, orientsOf: orientsOf, moveTo: moveTo, slide: slide, rotate: rotate, split: split, rowOf: rowOf,
    // malın kapıdan geçebilen duruş sayısı (ok) / bütün duruşlar (all); door null ise kapı sınırı yok
    door: function (raw, truck) {
      var kind = kindOf(raw), d = doorOf(truck), all = orientsOf(raw), cap = num(raw.w) + Math.max(0, num(raw.pay));
      if (kind === 'rolik') return { all: 1, ok: !d || passDoor(cap, cap, d) ? 1 : 0, door: d };
      return { all: all.length, ok: doorOrients(raw, kind, all, d).length, door: d };
    },
    splitBy: splitBy, fill: fill, displace: displace, sync: sync, shift: shift, center: center, _carve: carve,
    // dökme rolik ve sabitleme
    yigin: yigin, rolikleri: rolikleri, rolikSay: rolikSay, sabitle: sabitle, giris: giris, dokme: dokme, kindOf: kindOf,
    stackOf: stackOf, supportOf: supportOf, dropZ: dropZ, stepSort: stepSort, STRATS: STRATS, _hit3: hit3, _simple: function (v) { if (v !== undefined) SIMPLE = v; return SIMPLE; }
  };
});

