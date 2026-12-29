/* ---------- yük bağlama tahmini ---------- */
// EN 12195-1 üstten bastırma (sürtünmeli) bağlama yaklaşımı, basitleştirilmiş: kayış sayısı n = m·g·(c − μ)·fs / (2·μ·sin α·STF).
// Zemindeki her blok, üstüne binen yükle birlikte bir sütun sayılır. İleri: ön duvara (zincirle) dayalı sıra tutulmuş sayılır.
// Geri: arkasında sıkı yük olan sıra tutulmuş sayılır (son sıra ştanga ya da kayışla bağlanır). Yan: yalnızca kapalı kasa ve konteynerde, duvardan duvara sıkı dizilen sıra.
var LASH = { cf: 0.8, cb: 0.5, cs: 0.5, fs: 1.1, sinA: Math.sin(75 * Math.PI / 180), g: 9.81 };
function ov1(a0, a1, b0, b1) { return Math.min(a1, b1) - Math.max(a0, b0); }
function lashPlan() {
  var t = ST.model.truck, T = truckIn(ST.model), bl = ST.plan.blocks;
  var out = { on: t.lashOn !== false, by: {}, total: 0, kutu: 0, tip: [], stf: Math.max(50, num(t.stf) || 400), mu: Math.min(0.9, Math.max(0.05, num(t.mu) || 0.3)) };
  if (!out.on || !bl.length || ST.plan.busy) return out;
  var mass = {}, load = {}, rigid = !T.side;
  bl.forEach(function (b) { var it = itemOf(b.item); mass[b.id] = b.n * Math.max(0, num(it && it.kg)); });
  // üstteki yük alttaki bloklara temas alanına göre paylaştırılır (yukarıdan aşağıya)
  var under = {};
  // rolik yığını: her roliğin ağırlığı altındaki kutuya biner (yığının içinden aşağı iner), altında kutu yoksa zemine
  bl.forEach(function (q) {
    if (!q.rl || !(mass[q.id] > 0)) return;
    var w = mass[q.id] / q.n;
    E.rolikleri([q]).forEach(function (r) {
      var sup = [], ust = 0, tot = 0;
      bl.forEach(function (s) {
        var a = s.rl || s.z + s.dz > r.z ? 0 : Math.max(0, ov1(r.x0, r.x1, s.x, s.x + s.dx)) * Math.max(0, ov1(r.y - r.r, r.y + r.r, s.y, s.y + s.dy));
        if (a > 1) { sup.push([s, a]); ust = Math.max(ust, s.z + s.dz); }
      });
      sup = sup.filter(function (p) { return p[0].z + p[0].dz > ust - 0.5; });
      sup.forEach(function (p) { tot += p[1]; });
      sup.forEach(function (p) { load[p[0].id] = (load[p[0].id] || 0) + w * p[1] / Math.max(tot, (r.x1 - r.x0) * 2 * r.r); });
    });
  });
  bl.slice().sort(function (a, b) { return b.z - a.z; }).forEach(function (q) {
    if (q.z < 0.5 || q.rl) return;
    var w = mass[q.id] + (load[q.id] || 0), sup = [], tot = 0, best = null;
    bl.forEach(function (s) {
      if (s === q || s.rl || Math.abs(s.z + s.dz - q.z) > 0.5) return;
      var a = Math.max(0, ov1(q.x, q.x + q.dx, s.x, s.x + s.dx)) * Math.max(0, ov1(q.y, q.y + q.dy, s.y, s.y + s.dy));
      if (a > 1) { sup.push([s, a]); tot += a; if (!best || a > best[1]) best = [s, a]; }
    });
    if (best) under[q.id] = best[0];
    if (w > 0) sup.forEach(function (p) { load[p[0].id] = (load[p[0].id] || 0) + w * p[1] / tot; });
  });
  var floor = bl.filter(function (b) { return b.z < 0.5; });
  // b'nin d yüzüne (f: kabin, b: kapı, l: sol, r: sağ) komşu yükün değme oranı (0..1)
  function touch(b, d) {
    var A = (d === 'f' || d === 'b') ? b.dy * b.dz : b.dx * b.dz, a = 0;
    bl.forEach(function (q) {
      if (q === b) return;
      var oz = ov1(b.z, b.z + b.dz, q.z, q.z + q.dz);
      if (oz <= 0.5) return;
      if (d === 'f' && Math.abs(q.x + q.dx - b.x) < 2) a += Math.max(0, ov1(b.y, b.y + b.dy, q.y, q.y + q.dy)) * oz;
      else if (d === 'b' && Math.abs(b.x + b.dx - q.x) < 2) a += Math.max(0, ov1(b.y, b.y + b.dy, q.y, q.y + q.dy)) * oz;
      else if (d === 'l' && Math.abs(q.y + q.dy - b.y) < 2) a += Math.max(0, ov1(b.x, b.x + b.dx, q.x, q.x + q.dx)) * oz;
      else if (d === 'r' && Math.abs(b.y + b.dy - q.y) < 2) a += Math.max(0, ov1(b.x, b.x + b.dx, q.x, q.x + q.dx)) * oz;
    });
    return A > 0 ? Math.min(1, a / A) : 0;
  }
  // ileri: ön duvara değen sıra (ön pay yoksa) ya da önündeki tutulmuş yüke sıkı dayanan sıra
  var F = {}, Lf = {}, Rt = {};
  floor.slice().sort(function (a, b) { return a.x - b.x; }).forEach(function (b) {
    F[b.id] = (b.x < 1 && T.offX < 1) || floor.some(function (q) { return F[q.id] && Math.abs(q.x + q.dx - b.x) < 2 && ov1(b.y, b.y + b.dy, q.y, q.y + q.dy) > 0.6 * b.dy; });
  });
  // yanlar: yalnızca sağlam duvarlı araçta, duvara ya da duvara dayalı komşuya sıkı dayanan blok
  floor.forEach(function (b) { Lf[b.id] = rigid && b.y < 1 && T.offY < 1; Rt[b.id] = rigid && b.y + b.dy > T.W - 1 && T.offY < 1; });
  for (var pass = 0; rigid && pass < 6; pass++) floor.forEach(function (b) {
    floor.forEach(function (q) {
      if (q === b || ov1(b.x, b.x + b.dx, q.x, q.x + q.dx) < 0.6 * b.dx) return;
      if (Math.abs(q.y + q.dy - b.y) < 2 && Lf[q.id]) Lf[b.id] = true;
      if (Math.abs(b.y + b.dy - q.y) < 2 && Rt[q.id]) Rt[b.id] = true;
    });
  });
  function need(m, c) { return c > out.mu ? Math.ceil(m * LASH.g * (c - out.mu) * LASH.fs / (2 * out.mu * LASH.sinA * out.stf * 10) - 1e-9) : 0; }
  floor.forEach(function (b) {
    if (b.rl) return;   // dökme rolik gırgırla ve direkle tutulur (Sabitleme bölümü), kayış hesabına girmez
    var m = mass[b.id] + (load[b.id] || 0), dirs = [], n = 0, top = b.z + b.dz;
    bl.forEach(function (q) { if (!q.rl && q.z >= b.z && ov1(b.x, b.x + b.dx, q.x, q.x + q.dx) > 1 && ov1(b.y, b.y + b.dy, q.y, q.y + q.dy) > 1) top = Math.max(top, q.z + q.dz); });
    var fb = F[b.id], bb = touch(b, 'b') >= 0.6, sb = Lf[b.id] && Rt[b.id];
    if (!fb && need(m, LASH.cf) > 0) { dirs.push('f'); n = Math.max(n, need(m, LASH.cf)); }
    if (!bb && need(m, LASH.cb) > 0) { dirs.push('b'); n = Math.max(n, need(m, LASH.cb)); }
    if (!sb && need(m, LASH.cs) > 0) { dirs.push('s'); n = Math.max(n, need(m, LASH.cs)); }
    // devrilme: dar ve yüksek sütun (yan için en/yükseklik < 0,5; ileri için boy/yükseklik < 0,8), o yönde dayanak yoksa
    var tip = (!sb && b.dy / top < LASH.cs) || (!fb && b.dx / top < LASH.cf) || (!bb && b.dx / top < LASH.cb);
    if (tip) out.tip.push(b.id);
    out.by[b.id] = { n: n, dirs: dirs, m: m, tip: tip, open: !fb || !bb || !sb };
    out.total += n; out.kutu++;
  });
  bl.forEach(function (b) { if (b.z >= 0.5 && !b.rl) { var base = b, k = 0; while (base && base.z >= 0.5 && k++ < 50) base = under[base.id]; out.by[b.id] = { up: base ? base.id : null }; } });
  return out;
}
// Yükleme metresi (ldm): zeminde kaplanan alan ÷ 2,4 m. Üste dizilen yük zemin kaplamaz; onun ücreti hacim ya da ağırlıktan çıkar.
function ldmOf() {
  var st = {}, it = {}, tot = 0;
  ST.plan.blocks.forEach(function (b) {
    if (b.z > 0.5 && !b.rl) return;
    var alan = b.rl ? E.rolikleri([b]).reduce(function (t, q) { return t + (q.z - q.r < 0.5 ? 2 * q.r * (q.x1 - q.x0) : 0); }, 0) : b.dx * b.dy;   // yığında yalnızca zemine değen rolikler
    var v = alan / 1e4 / 2.4, i = itemOf(b.item);
    tot += v;
    if (i) { st[i.stop] = (st[i.stop] || 0) + v; it[i.id] = (it[i.id] || 0) + v; }
  });
  return { stop: st, item: it, total: tot };
}
// Ücrete esas ağırlık: gerçek ağırlık, ldm karşılığı ve hacim karşılığından büyük olanı (katsayılar firma ayarında)
function chargeKg(kg, ldm, vcm3) { var F = firmGet(); return Math.max(kg || 0, (ldm || 0) * F.ldmKg, (vcm3 || 0) / 1e6 * F.m3Kg); }
// Arka kapıdan hiçbir duruşta girmeyen kalemler
function doorFails() {
  var T = truckIn(ST.model), out = [];
  if (T.side || !(T.doorW > 0 || T.doorH > 0)) return out;
  ST.model.items.forEach(function (it) {
    if (!(num(it.l) > 0 && num(it.w) > 0 && num(it.h) > 0) || Math.floor(num(it.qty)) < 1) return;
    if (E.door(it, T).ok === 0) out.push(it);
  });
  return out;
}
var ADR_CLS = ['1', '2', '3', '4.1', '4.2', '4.3', '5.1', '5.2', '6.1', '6.2', '7', '8', '9'];
// Çekiciye fazla binen yükü limite indirmek için bütün yük kaç cm kapıya kaymalı (olmuyorsa ya da yükleme başladıysa 0)
function shiftNeed() {
  var an = ST.an, a = an.axle, dx = a && an.cg ? Math.ceil(a.cgMin - an.cg.x) : 0;
  return (isFinite(dx) && dx > 0 && dx <= an.free && a.cgMin <= a.cgMax && !hasDone() && !ST.plan.busy) ? dx : 0;
}
function canCenter() {
  if (hasDone() || ST.plan.busy) return false;
  try { var r = E.center(engineInput(ST.model), ST.plan.blocks); return !!(r && r.ok && Math.abs(r.to) < Math.abs(r.from) - 1); } catch (e) { return false; }
}
function buildAlerts(L) {
  L = L || LANG.tr;
  var A = L.al, f = L.f, an = ST.an, out = [], T = truckIn(ST.model), p = ST.plan, tr = ST.model.truck, loc = L.code === 'tr' ? 'tr-TR' : L.code;
  // açıklama satır listesiyle başlıyorsa ("adım 3, …", "after stop 1 …") cümle büyük harfle başlasın
  function add(lvl, o) { o.lvl = lvl; if (o.d) o.d = o.d.charAt(0).toLocaleUpperCase(loc) + o.d.slice(1); out.push(o); return o; }
  if (!an) return out;
  var un = unplacedTotal();
  if (un) {
    var vol = 0, parts = [];
    p.unplaced.forEach(function (u) {
      var it = itemOf(u.item); if (!it) return;
      vol += u.qty * unitVol(it);
      parts.push(itemName(it, L) + ' ' + f.n0(u.qty) + ' ' + unitOf(it, L));
    });
    var any = fillAnyway(), a1 = add('bad', A.unplaced(un, parts, vol, any ? any.n : 0));
    a1.acts = p.busy ? [] : (p.manual && !hasDone() ? [['recalc', 'Baştan diz']] : []).concat(any ? [['fillAny', 'Yine de boş yere koy']] : [], [['secondTruck', 'Kalanı ikinci tıra aktar']]);
  }
  var df = doorFails();
  if (df.length) add('bad', A.door(df.length, df.map(function (it) { return itemName(it, L); }), T.doorW > 0 ? f.cm(T.doorW) : f.cm(T.W0), T.doorH > 0 ? f.cm(T.doorH) : f.cm(T.H0)));
  if (p.bad && p.bad.length) add('warn', A.bad(p.bad.length, p.bad.map(function (id) { return itemName(itemOf(id), L); })));
  if (an.payloadMax === 0) add('warn', A.pay0(num(tr.tare), num(tr.gross)));
  if (an.payloadMax !== null && an.payloadMax > 0 && an.kg > an.payloadMax + 0.5) add('bad', A.over(an.kg, an.payloadMax));
  if (an.axle) {
    // sınır 0 ise (girilmemiş) o aks denetlenmez
    var kpM = an.axle.kpMax > 0 ? an.axle.kpMax : Infinity, axM = an.axle.axMax > 0 ? an.axle.axMax : Infinity;
    var kp0 = an.axle.kp > kpM + 1, ax0 = an.axle.ax > axM + 1, aft = [];
    if (ax0) add('bad', A.axAx(an.axle.ax, axM));
    if (kp0) { var a2 = add('bad', A.axKp(an.axle.kp, kpM)), dx = shiftNeed(); if (dx) a2.acts = [['fixShift', 'Yükü ' + n0(dx) + ' cm kapıya kaydır']]; }
    // çıkışta zaten aşılan sınır burada tekrar yazılmaz; yalnızca boşaltmadan sonra yeni aşılan sınır
    (an.axleAfter || []).forEach(function (q) {
      var stp = stopLabel(ST.model.stops[q.order - 1], L);
      if (!kp0 && q.kp > kpM + 1) aft.push(A.axAfterKp(q.order, stp, q.kp, kpM));
      if (!ax0 && q.ax > axM + 1) aft.push(A.axAfterAx(q.order, stp, q.ax, axM));
    });
    if (aft.length) add('bad', A.axAfter(aft));
  }
  if (T.axBad && an.kg > 0) add('warn', A.axBad(num(tr.kp), num(tr.ax), T.L0));
  if (an.cg && an.kg > 500) {
    var off = an.cg.y - T.W / 2;
    if (Math.abs(off) > T.W * 0.08) { var a3 = add('warn', A.lateral(off)); if (L.code === 'tr' && canCenter()) a3.acts = [['fixCenter', 'Yükü ortala']]; }
  }
  if (an.viol.length) add('warn', A.viol(an.viol.length, an.viol.slice(0, 4).map(function (v) { var a = blockById(v.a), b = blockById(v.b); return A.violRow(a ? a.step : '?', b ? b.step : '?'); }), !!tr.side));
  if (an.crush && an.crush.length) add('bad', A.crush(an.crush.length, an.crush.slice(0, 4).map(function (c) { var b = blockById(c.id); return A.crushRow(b ? b.step : '?', c.kg, c.max); })));
  if (an.unsup.length) add('warn', A.unsup(an.unsup.length, an.unsup.slice(0, 6).map(function (u) { var b = blockById(u.id); return b ? b.step : '?'; })));
  var after = [], say = sabitSay(), sb = say.length ? sabitleme() : null;
  an.gaps.forEach(function (g) {
    if (g.gap < 20) return;
    if (g.order === 0) add('warn', A.gap0(g.gap, sb && sb.stanga.some(function (s) { return s.yon > 0 && s.x > T.L - g.gap - 30; })));
    else after.push(A.gapRow(g.order, stopLabel(ST.model.stops[g.order - 1], L), g.gap));
  });
  if (after.length) add('info', A.gaps(after));
  if (sb && sb.eksik) add('warn', A.direkAz()).acts = [['goSabit', 'Direklerin yerini göster']];
  if (say.length) add('info', A.sabit(say.map(function (q) { return A.sabitAd(q[0], q[1]); }))).acts = [['goSabit', 'Yerlerini göster']];
  var lp = lashPlan();
  if (lp.tip.length) add('warn', A.tip(lp.tip.length, lp.tip.slice(0, 6).map(function (id) { var b = blockById(id); return b ? b.step : '?'; })));
  if (lp.on && lp.kutu && !p.busy) add('info', lp.total ? A.lash(lp.total, f.n0(lp.stf), f.n2(lp.mu), !!sb && sb.girgir.length > 0) : A.lash0());
  var round = p.blocks.filter(function (b) { var it = itemOf(b.item); return it && it.shape === 'silindir'; }).map(function (b) { return b.step; });
  if (round.length) add('info', A.round(round.slice(0, 8), round.length > 8));
  // Özel yüke 40 cm'den yakın duran başka mallar düşüp zarar vermesin
  p.blocks.forEach(function (a) {
    var ia = itemOf(a.item), near = [];
    if (!ia || ia.kind !== 'ozel') return;
    p.blocks.forEach(function (b) {
      var ib = itemOf(b.item), x = ov1(a.x, a.x + a.dx, b.x, b.x + b.dx), y = ov1(a.y, a.y + a.dy, b.y, b.y + b.dy);
      if (ib && ib.kind !== 'ozel' && ov1(a.z, a.z + a.dz, b.z, b.z + b.dz) > 0.5 && ((x > 0.5 && y <= 0.5 && y > -40) || (y > 0.5 && x <= 0.5 && x > -40))) near.push(b.step);
    });
    if (near.length) add('warn', A.special(itemName(ia, L), a.step, near.sort(function (m, n) { return m - n; })));
  });
  var adr = [], cls = {};
  ST.model.items.forEach(function (it) {
    if (!it.adrCls && !it.adrUn) return;
    adr.push(itemName(it, L) + ': ' + L.rules.adr(it.adrUn, it.adrCls));
    if (it.adrCls) cls[it.adrCls] = 1;
  });
  if (adr.length) { var nc = Object.keys(cls); add(nc.length > 1 || cls['1'] ? 'warn' : 'info', A.adr(adr, nc.length > 1, !!cls['1'] && ST.model.items.length > 1)); }
  var miss = ST.model.items.filter(function (it) { return num(it.qty) > 0 && num(it.kg) <= 0; }).length;
  if (miss) add('info', A.miss(miss));
  if (!un && p.blocks.length) { var g0 = A.good(an.n, p.blocks.length); g0.lvl = 'good'; out.unshift(g0); }
  return out;
}
function alertHtml(a) {
  return '<div class="al ' + a.lvl + '">' + ic(a.lvl === 'good' ? 'ok' : a.lvl) + '<div><b>' + esc(a.t) + '</b>' + (a.d ? '<span>' + esc(a.d) + '</span>' : '') +
    (a.acts && a.acts.length ? '<div class="btns">' + a.acts.map(function (x) { return '<button class="btn sm" data-act="' + x[0] + '">' + esc(x[1]) + '</button>'; }).join('') + '</div>' : '') + '</div></div>';
}
// Önce sorunlar, sonra dikkat edilecekler görünür; bilgi satırları katlanır, telefonda ekranı doldurmaz.
function renderAlerts() {
  if (!ST.model.items.length) { $('alerts').innerHTML = ''; return; }
  var top = ST.alerts.filter(function (a) { return a.lvl !== 'info'; }), info = ST.alerts.filter(function (a) { return a.lvl === 'info'; });
  $('alerts').innerHTML = '<div class="als">' + top.map(alertHtml).join('') + '</div>' +
    (info.length ? '<details class="fold" id="infoFold"' + (ST.ui.infoOpen ? ' open' : '') + '><summary>' + ic('right') + 'Bilgi <small>' + info.length + ' satır</small></summary><div class="als">' + info.map(alertHtml).join('') + '</div></details>' : '');
}
function renderWeight() {
  var an = ST.an, T = truckIn(ST.model), el = $('weight');
  if (!an || an.kg <= 0 || !an.axle) { el.innerHTML = ''; return; }
  var a = an.axle, s = 332 / T.L, X = function (v) { return (14 + Math.max(0, Math.min(T.L, v)) * s).toFixed(1); };
  var okCg = an.cg.x >= a.cgMin - 0.5 && an.cg.x <= a.cgMax + 0.5, lo = Math.max(0, a.cgMin), hi = Math.min(T.L, a.cgMax), band = hi > lo && (a.kpMax > 0 || a.axMax > 0);
  var svg = '<svg viewBox="0 0 360 86" role="img" aria-label="Ağırlık merkezi ve aks konumları">' +
    '<rect x="14" y="26" width="332" height="26" rx="1" fill="none" stroke="var(--ink-2)" stroke-width="1.2"/>' +
    '<rect x="14" y="26" width="' + (an.usedLen * s).toFixed(1) + '" height="26" rx="1" fill="var(--ink-3)" opacity=".35"/>' +
    (band ? '<rect x="' + X(lo) + '" y="20" width="' + ((hi - lo) * s).toFixed(1) + '" height="3.5" rx="1.7" fill="var(--good)"/>' : '') +
    '<path d="M' + X(a.kpPos) + ' 54 l-5 9 h10 Z" fill="var(--ink-2)"/>' +
    [a.axPos - 131, a.axPos, a.axPos + 131].map(function (v) { return '<circle cx="' + X(v) + '" cy="61" r="6" fill="var(--ink-2)"/>'; }).join('') +
    '<line x1="' + X(an.cg.x) + '" y1="14" x2="' + X(an.cg.x) + '" y2="52" stroke="var(--' + (okCg ? 'ink' : 'bad') + ')" stroke-width="2"/>' +
    '<path d="M' + X(an.cg.x) + ' 17 l-5.5 -9 h11 Z" fill="var(--' + (okCg ? 'ink' : 'bad') + ')"/>' +
    '<text x="14" y="11" font-size="12" fill="var(--ink-2)" font-family="inherit">Kabin</text><text x="346" y="11" font-size="12" text-anchor="end" fill="var(--ink-2)" font-family="inherit">Kapı</text>' +
    '<text x="' + X(a.kpPos) + '" y="82" font-size="12" text-anchor="middle" fill="var(--ink-2)" font-family="inherit">çeki pimi</text>' +
    '<text x="' + X(a.axPos) + '" y="82" font-size="12" text-anchor="middle" fill="var(--ink-2)" font-family="inherit">dorse aksları</text></svg>';
  function bar(label, v, max) {
    var over = max > 0 && v > max + 1;
    return '<div><div class="spread"><span>' + label + '</span><b class="tn">~' + n0(v) + (max > 0 ? ' / ' + n0(max) : '') + ' kg</b></div>' + (max > 0 ? '<div class="meter' + (over ? ' bad' : '') + '"><i style="width:' + Math.max(0, Math.min(100, v / max * 100)).toFixed(1) + '%"></i></div>' : '') + '</div>';
  }
  // her boşaltmadan sonra kalan yükle aks yükleri
  var aft = (an.axleAfter || []).map(function (q) {
    var bk = a.kpMax > 0 && q.kp > a.kpMax + 1, ba = a.axMax > 0 && q.ax > a.axMax + 1;
    return '<tr><td class="nm">' + q.order + '. durak (' + esc(stopLabel(ST.model.stops[q.order - 1])) + ') inince</td><td class="r">' + n0(q.kg) + '</td>' +
      '<td class="r"' + (bk ? ' style="color:var(--bad-ink);font-weight:700"' : '') + '>~' + n0(q.kp) + '</td><td class="r"' + (ba ? ' style="color:var(--bad-ink);font-weight:700"' : '') + '>~' + n0(q.ax) + '</td></tr>';
  }).join('');
  el.innerHTML = '<div class="wd"><div class="spread"><h3 class="h-sub">Ağırlık dağılımı</h3>' +
    '<span class="st ' + (okCg ? 'g' : 'b') + '">' + ic(okCg ? 'ok' : 'bad') + (okCg ? 'Dengeli' : 'Dengesiz') + '</span></div>' + svg +
    '<div class="stack" style="gap:10px">' + bar('Çekiciye binen (çeki pimi)', a.kp, a.kpMax) + bar('Dorse aks grubu', a.ax, a.axMax) + '</div>' +
    (aft ? '<div class="tblw"><table class="t"><thead><tr><th>Boşaltmadan sonra</th><th class="r">Kalan yük kg</th><th class="r">Çekici kg</th><th class="r">Akslar kg</th></tr></thead><tbody>' + aft + '</tbody></table></div>' : '') +
    '<p class="help">Üçgen ağırlık merkezini gösterir (kabinden ' + mt(an.cg.x + T.offX) + ' m). ' + (band ? 'Yeşil çizgi olması gereken aralıktır. ' : '') + 'Kapı tarafındaki yük inince ağırlık öne kayar; tablo her boşaltmadan sonraki durumu gösterir. Değerler girdiğiniz ağırlıklardan hesaplanan tahmindir, kantar yerine geçmez.</p></div>';
}
function renderStopTable() {
  var an = ST.an, el = $('stopTable');
  if (!an || !ST.plan.blocks.length) { el.innerHTML = ''; return; }
  var gap = {}, T = truckIn(ST.model), ld = ldmOf(), F = firmGet(), totC = 0;
  an.gaps.forEach(function (g) { gap[g.order] = g.gap; });
  el.innerHTML = '<h3 class="h-sub" style="margin-bottom:8px">Duraklar</h3><div class="tblw"><table class="t"><thead><tr><th>Durak</th><th class="r">Adet</th><th class="r">m³</th><th class="r">kg</th><th class="r">ldm</th><th class="r">Ücretli kg</th><th class="r">Kabinden (cm)</th><th class="r">İnince boş</th></tr></thead><tbody>' +
    ST.model.stops.map(function (s, i) {
      var st = an.stops[i], l = ld.stop[s.id] || 0, c = chargeKg(st.kg, l, st.vol);
      totC += c;
      return '<tr><td class="nm"><div class="row" style="gap:8px;flex-wrap:nowrap">' + sbadge(s, i + 1) + '<span>' + esc(stopLabel(s)) + (s.code ? ' <span style="color:var(--ink-3)">' + esc(s.code) + '</span>' : '') + '</span></div></td>' +
        '<td class="r">' + n0(st.n) + '</td><td class="r">' + m3(st.vol) + '</td><td class="r">' + n0(st.kg) + '</td><td class="r">' + NF2.format(l) + '</td><td class="r">' + n0(c) + '</td>' +
        '<td class="r">' + (st.n ? cm(st.x0 + T.offX) + '–' + cm(st.x1 + T.offX) : '—') + '</td><td class="r">' + (gap[i + 1] !== undefined ? mt(gap[i + 1]) + ' m' : '—') + '</td></tr>';
    }).join('') + '</tbody><tfoot><tr><td>Toplam</td><td class="r">' + n0(an.n) + '</td><td class="r">' + m3(an.vol) + '</td><td class="r">' + n0(an.kg) + '</td><td class="r">' + NF2.format(ld.total) + '</td><td class="r">' + n0(totC) + '</td>' +
    '<td class="r">' + cm(an.usedLen + T.offX) + '</td><td class="r">' + mt(an.free) + ' m</td></tr></tfoot></table></div>' +
    '<p class="help" style="margin-top:8px">ldm: durağın zeminde kapladığı alan ÷ 2,4 m. Ücretli kg: gerçek ağırlık, ldm × ' + n0(F.ldmKg) + ' kg ve m³ × ' + n0(F.m3Kg) + ' kg içinden büyük olanı; katsayıları Rapor penceresindeki firma bilgilerinden değiştirin.</p>';
}
