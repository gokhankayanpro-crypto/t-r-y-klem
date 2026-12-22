function cssVar(n) { return getComputedStyle(document.documentElement).getPropertyValue(n).trim(); }
function hex3(h) {
  h = String(h || '').trim().replace('#', '');
  if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
  var n = parseInt(h, 16);
  if (h.length !== 6 || isNaN(n)) return [0.5, 0.5, 0.5];
  return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255];
}
function mix3(a, b, k) { return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; }
function hexOf(c) {
  function h(v) { var s = Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16); return s.length < 2 ? '0' + s : s; }
  return '#' + h(c[0]) + h(c[1]) + h(c[2]);
}
var LIGHT_S = ['#2a78d6', '#eb6834', '#1baf7a', '#eda100', '#e87ba4', '#008300', '#6250d6', '#e34948'];
function readPal() {
  var s = [], i;
  for (i = 1; i <= 8; i++) s.push(cssVar('--s' + i) || LIGHT_S[i - 1]);
  var floor = hex3(cssVar('--floor') || '#b9bec5'), stage = hex3(cssVar('--stage') || '#e9ebee');
  ST.pal = {
    s: s, s3: s.map(hex3), floor: floor, wall: mix3(floor, stage, 0.5), frame: hex3(cssVar('--frame') || '#59616b'),
    tire: hex3(cssVar('--tire') || '#2a2f36'), cab: hex3(cssVar('--cab') || '#949ba4'), dim: hex3(cssVar('--dimc') || '#d6d9dd'),
    ink: cssVar('--ink') || '#11151a', panel: cssVar('--panel') || '#ffffff', stage: cssVar('--stage') || '#e9ebee', line: cssVar('--line') || '#d5d8dc', ink3: cssVar('--ink-3') || '#6a717a',
    bad: hex3(cssVar('--bad') || '#c92a2a'), font: '"Barlow Condensed","Arial Narrow",sans-serif'
  };
}
function glPal() {
  var p = ST.pal;
  return { floor: p.floor, wall: p.wall, frame: p.frame, tire: p.tire, cab: p.cab, dim: p.dim, edge: [0.05, 0.08, 0.13], hi: [1, 1, 1], bad: p.bad, ink: p.ink, halo: p.stage, font: p.font, bg: null };
}

/* ---------- 3B'de ne görünsün (seçim bu cihazda kalır) ---------- */
// names: mal adları açık mı · f: etikette yazacaklar · nums: adım numarası · col: renk neye göre (durak, firma, mal)
var GOR = null;
function gor() {
  if (GOR) return GOR;
  var g = Store.pref('gor');
  g = (g && typeof g === 'object') ? g : {};
  var f = (g.f && typeof g.f === 'object') ? g.f : {};
  GOR = { names: g.names !== false, nums: g.nums !== false, f: { name: f.name !== false, code: f.code !== false, firm: f.firm !== false, qty: !!f.qty }, col: (g.col === 'firma' || g.col === 'mal') ? g.col : 'durak' };
  return GOR;
}
function gorSave() { Store.pref('gor', gor()); }
function applyLabels() { if (ST.viewer) ST.viewer.setLabels({ names: gor().names, nums: gor().nums }); else drawFlat(); }

/* ---------- renkler ---------- */
// Aynı renk hem 3B'de hem listede kullanılır. Bir gruptaki (durak, firma) malların tonu farklıdır: yan yana iki mal karışmasın.
var SHADES = [1, 0.8, 1.17, 0.9, 1.08, 0.7, 1.26, 0.85], NOHUE = [0.56, 0.6, 0.65];
function shadeMap(mode) {
  var out = {}, per = {}, firms = {}, nf = 0;
  mode = mode || gor().col;
  ST.model.items.forEach(function (it, i) {
    var h;
    if (mode === 'mal') h = i % 8;
    else if (mode === 'firma') { var f = fold(it.firm); if (f && firms[f] === undefined) firms[f] = nf++; h = f ? firms[f] % 8 : -1; }
    else { var s = stopOf(it.stop); h = ((s && s.c) || 0) % 8; }
    var k = per[h] || 0; per[h] = k + 1;
    out[it.id] = { h: h, k: SHADES[k % 8] };
  });
  return out;
}
function itemCol(id, map, pal) {
  var m = map[id] || { h: 0, k: 1 }, base = m.h < 0 ? NOHUE : (pal || ST.pal.s3)[m.h], k = m.k;
  // açık tonlar beyaza, koyu tonlar siyaha doğru kayar: ton sırası her renkte ayırt edilsin
  return k > 1 ? mix3(base, [1, 1, 1], (k - 1) * 1.15) : [base[0] * k, base[1] * k, base[2] * k];
}
function col3(b, map, pal) { return itemCol(b.item, map, pal); }

/* ---------- 3B'ye giden liste ---------- */
function visible(b) {
  var it = itemOf(b.item);
  if (it && ST.ui.hidden[it.stop]) return false;
  if (ST.ui.upTo && b.step > ST.ui.upTo) return false;
  return true;
}
// Yuvarlak malın (rulo, top) ekseni: 0 dorse boyunca, 1 enine; öbür mallarda null
function rodAxis(b) {
  var it = itemOf(b.item);
  if (!it || it.shape !== 'silindir') return null;
  return Math.abs(b.dx / b.nx - num(it.l) - Math.max(0, num(it.pay))) < 0.51 ? 0 : 1;
}
// Etikette yazacaklar: seçilen alanlardan dolu olanlar (hiçbiri dolu değilse malın türü)
function labelLines(it, n, L) {
  var f = gor().f, a = [];
  if (f.name && it.name) a.push(it.name);
  if (f.code && it.code) a.push(it.code);
  if (f.firm && it.firm) a.push(it.firm);
  if (!a.length) a.push(itemName(it, L));
  if (f.qty && n) a.push(n0(n) + ' ' + unitOf(it, L));
  return a;
}
// Sığmayan mallar kapının arkasında, yerde durur: listede olup 3B'de görünmeyen mal kalmasın.
function outPile(T) {
  var out = [], x = T.L + 70, vol = unplacedVol() / 1e6, H = vol > 14 ? 230 : 150, W = Math.max(240, T.W);
  ST.plan.unplaced.forEach(function (u) {
    var it = itemOf(u.item);
    if (!it || ST.ui.hidden[it.stop]) return;
    var p = Math.max(0, num(it.pay)), a = num(it.l) + p, b = num(it.w) + p, h = num(it.h) + p, i = 0;
    if (b > W && a <= W) { var t = a; a = b; b = t; }
    var nz = it.ustYok ? 1 : Math.max(1, Math.floor(H / h)), ny = Math.max(1, Math.min(u.qty, Math.floor(W / b))), y0 = T.W / 2 - ny * b / 2;
    function put(nx, my, mz, y) {
      out.push({ id: 'out:' + it.id + ':' + (i++), item: it.id, x: x, y: y, z: -122, dx: nx * a, dy: my * b, dz: mz * h, nx: nx, ny: my, nz: mz, n: nx * my * mz });
    }
    var nx = Math.floor(u.qty / (ny * nz)), r = u.qty - nx * ny * nz, c = Math.floor(r / nz);
    if (nx) { put(nx, ny, nz, y0); x += nx * a; }
    if (c) put(1, c, nz, y0);
    if (r - c * nz) put(1, 1, r - c * nz, y0 + c * b);
    x += (r ? a : 0) + 14;
  });
  return out;
}
function focusId() { return ST.ui.fresh || ST.ui.focus; }
// blocks: çizilecek bloklar (sürükleme sırasında geçici konumlar). bad: seçili blok geçersiz yerde mi?
function syncViewer(blocks, bad) {
  var list = [], map = shadeMap(), sel = ST.ui.sel, foc = sel ? null : focusId(), q = gor().f.qty;
  function push(b, out) {
    var it = itemOf(b.item), top = !!foc && b.item === foc;
    if (!it) return;
    list.push({ id: b.id, x: b.x, y: b.y, z: b.z, dx: b.dx, dy: b.dy, dz: b.dz, nx: b.nx, ny: b.ny, nz: b.nz, rnd: rodAxis(b), col: itemCol(b.item, map),
      st: sel ? (b.id === sel ? (bad ? 4 : 2) : 1) : foc ? (top ? 0 : 1) : 0, top: top, label: out ? null : b.step, key: (out ? 'out:' : '') + b.item, out: out ? b.n : 0,
      lines: out ? labelLines(it, 0).slice(0, 2) : labelLines(it, q ? b.n : 0) });
  }
  (blocks || ST.plan.blocks).forEach(function (b) { if (visible(b)) push(b, false); });
  if (!ST.ui.upTo && ST.plan.unplaced.length) outPile(truckIn(ST.model)).forEach(function (b) { push(b, true); });
  if (ST.viewer) ST.viewer.setBlocks(list, sel);
  else drawFlat();
}
function syncTruck() {
  var t = truckIn(ST.model);
  if (ST.viewer) ST.viewer.setTruck({ L: t.L, W: t.W, H: t.H, kp: t.kp || 160, ax: t.ax || Math.round(t.L * 0.68) });
}
// Bir malı 3B'de öne çıkarır: ötekiler soluklaşır, arkada kalan bloklar da görünür. Aynı mala ikinci dokunuş kapatır.
function focusItem(id, keep) {
  ST.ui.fresh = null;
  ST.ui.focus = (!keep && ST.ui.focus === id) ? null : id;
  if (ST.ui.focus) {
    ST.ui.sel = null; ST.ui.upTo = 0; ST.ui.move = false;
    var it = itemOf(id);
    if (it) delete ST.ui.hidden[it.stop];
  }
}
// Yeni eklenen ya da değişen mal 3B'de kısa süre öne çıkar: nereye dizildiği görülsün.
var FRT = 0;
function showFresh(id) {
  clearTimeout(FRT);
  ST.ui.focus = null; ST.ui.sel = null; ST.ui.upTo = 0; ST.ui.move = false; ST.ui.fresh = id;
  var it = itemOf(id);
  if (it) delete ST.ui.hidden[it.stop];
  FRT = setTimeout(function () { if (ST.ui.fresh) { ST.ui.fresh = null; syncViewer(); } }, 2400);
}
// WebGL yoksa: üstten ve yandan düz çizim
function drawFlat() {
  var cv = $('flat'), host = $('viewer');
  if (!ST.flat || !cv) return;
  var r = host.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2.5), w = Math.max(50, r.width), h = Math.max(50, r.height), g = gor();
  cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
  var x = cv.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, w, h);
  var map = shadeMap(), t = truckIn(ST.model);
  var data = { truck: t, blocks: ST.plan.blocks, vis: visible, rnd: rodAxis, colorOf: function (b) { return hexOf(itemCol(b.item, map)); }, label: function (b) { return g.names ? (g.nums ? b.step + ' ' : '') + itemName(itemOf(b.item)) : b.step; } };
  var st = { floor: hexOf(ST.pal.floor), frame: ST.pal.ink, line: 'rgba(0,0,0,.8)', ink: ST.pal.ink, mute: ST.pal.ink3, font: ST.pal.font, nums: g.nums || g.names, caps: true, ruler: false, hi: ST.ui.sel };
  var top = 46, hh = (h - top - 16) / 2;
  Draw2D.view(x, 'top', { x: 12, y: top, w: w - 24, h: hh }, data, st);
  st.ruler = true;
  Draw2D.view(x, 'side', { x: 12, y: top + hh + 8, w: w - 24, h: hh }, data, st);
}
