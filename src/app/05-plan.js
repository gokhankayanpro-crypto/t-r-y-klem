function hasDone() { for (var k in ST.plan.done) return true; return false; }
function doneCount() { var n = 0; ST.plan.blocks.forEach(function (b) { if (ST.plan.done[b.id]) n++; }); return n; }

/* ---------- dökme rolik ve sabitleme ---------- */
// Dökme roliğin bloğu rolikleri tek tek taşır (rl: her rolik için bloğun köşesinden y, z); öteki malların bloğunda rl olmaz
function rlTam(b) {
  var it = itemOf(b.item);
  if (!it || !E.dokme(it)) return !b.rl;
  return Array.isArray(b.rl) && b.rl.length === 2 * b.n && b.rl.every(function (v) { return typeof v === 'number' && isFinite(v); });
}
function dokmeVar() { return ST.model.items.some(E.dokme); }
// Kutular elle oynatılınca dökme rolikler onların yeni yerine göre baştan yığılır (tıra yüklenmiş rolik yerinde kalır)
function rolikYerlestir() {
  var p = ST.plan, r;
  if (!dokmeVar()) return;
  r = E.yigin(engineInput(ST.model), p.blocks, p.done, p.idMax || 0);
  p.blocks = r.blocks; p.idMax = r.idMax;
  p.unplaced = p.unplaced.filter(function (u) { var it = itemOf(u.item); return it && !E.dokme(it); }).concat(r.unplaced);
}
// Direk, gırgır, ştanga ve takoz yerleri. Yerleşimden hesaplanır, kayda yazılmaz; yerleşim ya da dorse ayarı değişmedikçe bir kez hesaplanır.
var SAB = { an: null, k: '', r: null };
function sabitleme() {
  var T = truckIn(ST.model), k = [T.tente, T.kapak, T.baba, T.cadir, T.direk, T.destek].join();
  if (ST.plan.busy || !ST.an) return null;
  if (SAB.an !== ST.an || SAB.k !== k) {
    SAB.an = ST.an; SAB.k = k;
    try { SAB.r = E.sabitle(engineInput(ST.model), ST.plan.blocks); } catch (e) { SAB.r = null; }
  }
  return SAB.r;
}
// Dışarıda kalan dökme rolik sayısı
function rolikDisi(un) { return un.reduce(function (n, u) { return n + (E.dokme(itemOf(u.item) || {}) ? u.qty : 0); }, 0); }
function idNo(b) { return parseInt(String(b.id).replace(/\D/g, ''), 10) || 0; }

/* ---------- yerleşimin saklanması ---------- */
// Otomatik plan da saklanır: hesap süreyle sınırlı olduğundan aynı liste yavaş bir cihazda başka dizilebilir;
// kayıtlı plan ve taslak her açılışta aynı yerleşimle gelsin. Blok yoksa null → açılışta yeniden hesaplanır.
function planSnap() {
  var p = ST.plan, keep = p.manual || hasDone();
  if (!p.blocks.length || (p.busy && !keep)) return null;   // hesap sürerken ekrandaki eski yerleşim saklanmaz: açılışta yeniden hesaplanır
  return { blocks: p.blocks, unplaced: p.unplaced, bad: p.bad, manual: true, man: !!p.manual, stale: !!(p.stale || p.busy), done: p.done, idMax: p.idMax || 0 };
}
// Kayıtlı yerleşimi geri getirir. Kayıt bozuksa (sayı olmayan ölçüler, eksik alanlar) false döner; çağıran yeniden hesaplar.
function planRestore(o) {
  var ok = {}, done = {}, fin = function (v) { return typeof v === 'number' && isFinite(v); };
  ST.model.items.forEach(function (it) { ok[it.id] = 1; });
  var blocks = (o && Array.isArray(o.blocks) ? clone(o.blocks) : []).filter(function (b) {
    return b && typeof b === 'object' && ok[b.item] && b.id != null && fin(b.x) && fin(b.y) && fin(b.z) && fin(b.dx) && fin(b.dy) && fin(b.dz) && b.dx > 0 && b.dy > 0 && b.dz > 0 &&
      fin(b.ux) && fin(b.uy) && fin(b.uz) && fin(b.n) && b.n >= 1 && fin(b.order) && rlTam(b);
  });
  if (!blocks.length) return false;
  blocks.forEach(function (b) { if (o.done && typeof o.done === 'object' && o.done[b.id]) done[b.id] = 1; });
  var un = (Array.isArray(o.unplaced) ? clone(o.unplaced) : []).filter(function (u) { return u && ok[u.item] && fin(u.qty) && u.qty >= 1; });
  var bad = (Array.isArray(o.bad) ? clone(o.bad) : []).filter(function (id) { return ok[id]; });
  var fits = !o.stale && snapFits(blocks, un), began = false, k;
  for (k in done) began = true;
  // Elle dokunulmamış yerleşim yalnızca yük listesiyle ve dorseyle birebir tutuyorsa geri getirilir; tutmuyorsa çağıran yeniden hesaplar.
  if (o.man === false && !began && !fits) return false;
  ST.plan = { blocks: blocks, unplaced: un, bad: bad, manual: o.man !== false, stale: !!o.stale, done: done, idMax: fin(o.idMax) ? o.idMax : 0, note: null };
  ST.hist = [];
  // Elle düzeltilmiş ya da yüklemesi başlamış plan, listenin eski hâlinde kalmış olabilir (hesap bitmeden sayfa kapandıysa stale yazar): listeyle eşlenir.
  if (!fits) syncNow(); else { E.stepSort(ST.plan.blocks, done); analyze(); }
  return true;
}
// Kayıtlı bloklar bugünkü listeyle tutuyor mu: her kalemde dizilen + sığmayan = adet, bütün bloklar dorsenin içinde.
function snapFits(blocks, un) {
  var cnt = {}, T = truckIn(ST.model), i, b;
  for (i = 0; i < blocks.length; i++) {
    b = blocks[i]; cnt[b.item] = (cnt[b.item] || 0) + b.n;
    if (b.x < -0.05 || b.y < -0.05 || b.z < -0.05 || b.x + b.dx > T.L + 0.05 || b.y + b.dy > T.W + 0.05 || b.z + b.dz > T.H + 0.05) return false;
  }
  un.forEach(function (u) { cnt[u.item] = (cnt[u.item] || 0) + u.qty; });
  return ST.model.items.every(function (it) {
    var q = Math.floor(num(it.qty)), valid = num(it.l) > 0 && num(it.w) > 0 && num(it.h) > 0 && q >= 1;
    return valid ? cnt[it.id] === q : !cnt[it.id];
  });
}
// Yalnızca bloklardan otomatik plan kaydı kurar (plan koduyla gelen kısa yerleşim için): sığmayan ve ölçüsü eksik kalemler listeden çıkarılır.
function autoSnap(blocks) {
  var placed = {}, un = [], bad = [];
  blocks.forEach(function (b) { placed[b.item] = (placed[b.item] || 0) + b.n; });
  ST.model.items.forEach(function (it) {
    var q = Math.floor(num(it.qty));
    if (!(num(it.l) > 0 && num(it.w) > 0 && num(it.h) > 0) || q < 1) { bad.push(it.id); return; }
    if (q - (placed[it.id] || 0) > 0) un.push({ item: it.id, qty: q - (placed[it.id] || 0) });
  });
  return { blocks: blocks, unplaced: un, bad: bad, manual: true, man: false, stale: false, done: {} };
}
// Listedeki her parça 3B'de mi? Planın kendi sayacına değil, çizilen blokların hücrelerine bakar.
// Dönen: list (ölçüsü tam olanların adedi), inn (tırda), out (sığmayan), miss (ölçüsü ya da adedi eksik kalem), err (tutmuyor)
function listCheck() {
  var r = { list: 0, inn: 0, out: 0, miss: 0, err: false }, cnt = {}, un = {};
  ST.plan.blocks.forEach(function (b) { cnt[b.item] = (cnt[b.item] || 0) + b.nx * b.ny * b.nz; });
  ST.plan.unplaced.forEach(function (u) { un[u.item] = (un[u.item] || 0) + u.qty; });
  ST.model.items.forEach(function (it) {
    var q = Math.floor(num(it.qty)), i = cnt[it.id] || 0, o = un[it.id] || 0;
    if (!(num(it.l) > 0 && num(it.w) > 0 && num(it.h) > 0) || q < 1) { r.miss++; if (i || o) r.err = true; return; }
    r.list += q; r.inn += i; r.out += o;
    if (i + o !== q) r.err = true;
  });
  return r;
}
function saveDraft() {
  UNDO = null;
  var yok = !Store.setDraft({ model: ST.model, plan: planSnap(), rev: ST.rev }) && Store.full();
  if (yok !== ST.yerYok) { ST.yerYok = yok; setTimeout(renderBanner, 0); }
  setTimeout(dirtyDot, 0);
}
function analyze() {
  ST.plan.blocks.sort(function (a, b) { return a.step - b.step; });
  ST.an = E.analyze(engineInput(ST.model), ST.plan.blocks, ST.plan.unplaced);
}

/* ---------- baştan hesap ---------- */
function applyPlan(r) {
  ST.plan = { blocks: r.blocks, unplaced: r.unplaced, bad: r.bad, manual: false, stale: false, done: {}, idMax: r.blocks.reduce(function (m, b) { return Math.max(m, idNo(b)); }, 0), note: null };
  ST.hist = [];
  sabSil(); ST.ui.upTo = 0; ST.ui.sel = null; ST.ui.move = false;
  analyze(); saveDraft();
}
// Hemen hesaplar (ekran hesap bitene kadar bekler)
function recalc() {
  var r;
  PW.id++;   // arka planda süren bir hesap varsa sonucu artık geçersiz
  try { r = E.plan(engineInput(ST.model)); if (r.meta) PW.ms = r.meta.ms; }
  catch (e) { r = { blocks: [], unplaced: [], bad: [] }; toast('Plan hesaplanamadı. Girilen ölçüleri kontrol edin.', 5000); }
  applyPlan(r);
}
/* Arka planda hesap. Büyük listede (ya da bu cihazda son hesap uzun sürdüyse) plan ayrı bir iş parçacığında (Web Worker) hesaplanır,
   ekran donmaz: o sırada eski yerleşim ekranda kalır, 3B'nin altında "Plan hesaplanıyor" yazar. Worker açılamazsa her zaman hemen hesaplanır. */
var PW = { w: null, dead: false, id: 0, ms: 0, syncMs: 0 };
var WORKER_TAIL = '\nself.onmessage=function(e){var d=e.data,E=self.TirEngine,t=Date.now(),r;try{' +
  'if(d.fn==="sync"){r=E.sync(d.input,d.blocks,d.done,d.idBase,d.yarim);r.done=d.done;r.ms=Date.now()-t;}' +
  'else{var q=E.plan(d.input,d.opts);r={blocks:q.blocks,unplaced:q.unplaced,bad:q.bad,meta:{tried:q.meta.tried,ms:q.meta.ms}};}' +
  'self.postMessage({id:d.id,fn:d.fn,ok:true,r:r});}catch(err){self.postMessage({id:d.id,fn:d.fn,ok:false});}};';
function planWorker() {
  if (PW.dead) return null;
  if (PW.w) return PW.w;
  try {
    var el = $('tir-engine'), src = el && el.textContent;
    if (!src || typeof Worker !== 'function' || !window.Blob || !window.URL || !URL.createObjectURL) throw new Error('worker yok');
    PW.w = new Worker(URL.createObjectURL(new Blob([src + WORKER_TAIL], { type: 'text/javascript' })));
    PW.w.onmessage = onPlanMsg;
    PW.w.onerror = function (e) { try { e.preventDefault(); } catch (x) {} planWorkerFail(); };
  } catch (e) { PW.dead = true; PW.w = null; }
  return PW.w;
}
// Worker çalışmadı (ör. sayfanın güvenlik ayarı izin vermedi): bekleyen hesap hemen yapılır, bundan sonra hep hemen hesaplanır.
function planWorkerFail() {
  try { if (PW.w) PW.w.terminate(); } catch (e) {}
  PW.dead = true; PW.w = null;
  if (ST.plan.busy) { if (ST.plan.busy === 'sync') syncNow(); else recalc(); renderAll(); }
}
function onPlanMsg(e) {
  var d = e.data;
  if (d && d.fn === 'better') { onBetter(d); return; }
  if (!d || d.id !== PW.id || !ST.plan.busy) return;   // eski ya da iptal edilmiş istek: sonucu atılır
  var u = UNDO;            // sonucun gelmesi yeni bir değişiklik değil: son silinen mal geri alınabilir kalır
  if (!d.ok) { if (d.fn === 'sync') syncNow(); else recalc(); }   // hesap hata verdi: hemen hesaplanır, hata mesajını o gösterir
  else if (d.fn === 'sync') { PW.syncMs = d.r.ms; ST.plan.done = d.r.done; applySync(d.r); }
  else { PW.ms = d.r.meta.ms; applyPlan(d.r); }
  UNDO = u;
  renderAll();
}
// Hesabı ayrı iş parçacığına verir; sonuç gelene kadar ekranda önceki yerleşim durur. Verilemezse false döner.
function sendWork(fn, msg) {
  if (ST.plan.busy && PW.w) { try { PW.w.terminate(); } catch (e) {} PW.w = null; }   // önceki hesap yarıda bırakılır, beklenmez
  var w = planWorker(), ok = {};
  if (!w) return false;
  msg.id = ++PW.id; msg.fn = fn;
  try { w.postMessage(msg); } catch (e) { PW.dead = true; PW.w = null; return false; }
  ST.model.items.forEach(function (it) { ok[it.id] = 1; });
  ST.plan.blocks = ST.plan.blocks.filter(function (b) { return ok[b.item]; });   // silinen malın blokları hemen kalkar
  ST.plan.busy = fn; ST.plan.stale = true; ST.hist = []; ST.ui.move = false;
  if (ST.ui.sel && !blockById(ST.ui.sel)) { ST.ui.sel = null; ST.ui.upTo = 0; }
  analyze(); saveDraft();
  return true;
}
function recalcSoon() {
  var big = ST.model.items.length > 20 || PW.ms > 150;
  if (!big || !sendWork('plan', { input: engineInput(ST.model) })) recalc();
}
// Hesap sürerken eski yerleşim üzerinde işlem yapılmasın (sonuç gelince o işlem kaybolurdu)
function busyNote() {
  if (!ST.plan.busy) return false;
  toast('Plan hesaplanıyor, birkaç saniye sonra tekrar deneyin.');
  return true;
}

/* ---------- liste değişince düzeni koruyarak eşleme ---------- */
// Eskiden elle düzeltilmiş ya da yüklemesi başlamış plan, liste değişince eski hâliyle kalıyordu: aşağıya eklenen mal 3B'de görünmüyordu.
// Şimdi yerleşim listeyle birebir eşlenir: yeni mal boş yere dizilir, silinen çıkar, sığmayan ayrıca gösterilir; dokunulmayan mal yerinde kalır.
function syncSoon() {
  var big = ST.model.items.length > 40 || ST.plan.blocks.length > 150 || PW.syncMs > 150;
  if (!big || !sendWork('sync', { input: engineInput(ST.model), blocks: ST.plan.blocks, done: ST.plan.done, idBase: ST.plan.idMax || 0, yarim: ST.plan.stale })) syncNow();
}
function syncNow() {
  var t = Date.now(), r;
  PW.id++;
  try { r = E.sync(engineInput(ST.model), ST.plan.blocks, ST.plan.done, ST.plan.idMax || 0, ST.plan.stale); }
  catch (e) { recalc(); return; }
  PW.syncMs = Date.now() - t;
  applySync(r);
}
function applySync(r) {
  var p = ST.plan, out = 0;
  r.unplaced.forEach(function (u) { out += u.qty; });
  ST.plan = { blocks: r.blocks, unplaced: r.unplaced, bad: r.bad, manual: p.manual, stale: false, done: p.done, idMax: r.idMax, note: { added: r.added, moved: r.moved, out: out, better: null } };
  if (ST.ui.sel && !blockById(ST.ui.sel)) { ST.ui.sel = null; ST.ui.move = false; }
  sabSil();
  if (ST.ui.upTo) ST.ui.upTo = Math.min(ST.ui.upTo, r.blocks.length);
  analyze(); saveDraft();
  if (out && !hasDone()) askBetter();
}
// Sığmayan mal, indirme sırası gözetilmese boş yere sığar mı? Uyarı sebebini doğru yazsın ve istenirse oraya konabilsin diye. Plan değişmedikçe bir kez hesaplanır.
var ANY = { b: null, u: null, r: null };
function fillAnyway() {
  var p = ST.plan, m = ST.model;
  if (ANY.b === p.blocks && ANY.u === p.unplaced) return ANY.r;
  ANY.b = p.blocks; ANY.u = p.unplaced; ANY.r = null;
  if (p.busy || !p.unplaced.length || m.stops.length < 2 || m.items.length > 60 || p.blocks.length > 200) return null;
  var inp = engineInput(m), pool = {}, tot = 0, rolik = 0, r;
  p.unplaced.forEach(function (u) { if (E.dokme(itemOf(u.item) || {})) { rolik += u.qty; return; } pool[u.item] = (pool[u.item] || 0) + u.qty; tot += u.qty; });
  if (!tot) return null;   // dökme rolik zaten girebildiği her yere konmuştur
  try { r = E.fill({ truck: inp.truck, stops: [{ id: 'x' }], items: inp.items.map(function (it) { var c = clone(it); c.stop = 'x'; return c; }), rules: inp.rules }, p.blocks, pool, p.done, p.idMax || 0); } catch (e) { return null; }
  Object.keys(r.left).forEach(function (k) { tot -= r.left[k]; });
  if (tot > 0 && dokmeVar()) {   // konan kutular bir rolik yığınının yerini alıyorsa kazanç, dışarıda kalan rolik kadar azalır
    E.yigin(inp, p.blocks.concat(r.blocks), clone(p.done), p.idMax || 0).unplaced.forEach(function (u) { tot -= u.qty; }); tot += rolik;
  }
  if (tot > 0) ANY.r = { n: tot, blocks: r.blocks, left: r.left };
  return ANY.r;
}
// Eşlemede dışarıda mal kaldıysa: plan baştan dizilse daha çoğu sığar mı? Arka planda bakılır, sığıyorsa üstteki şeritte önerilir.
var BET = { t: 0, sig: '', vol: 0 };
function askBetter() {
  clearTimeout(BET.t);
  BET.sig = planSig(); BET.vol = unplacedVol();
  BET.t = setTimeout(function () {
    if (ST.plan.busy || !ST.plan.note || planSig() !== BET.sig) return;
    var w = planWorker(), inp = engineInput(ST.model);
    if (w) { try { w.postMessage({ id: 0, fn: 'better', input: inp, opts: { budget: 250, random: 30 } }); return; } catch (e) {} }
    if (ST.model.items.length <= 20) try { onBetter({ ok: true, r: E.plan(inp, { budget: 100, random: 0, reserve: false }) }); } catch (e) {}
  }, 300);
}
function onBetter(d) {
  if (!d.ok || !d.r || ST.plan.busy || !ST.plan.note || hasDone() || planSig() !== BET.sig) return;
  var v = 0, n = 0;
  d.r.unplaced.forEach(function (u) { var it = itemOf(u.item); n += u.qty; if (it) v += u.qty * unitVol(it); });
  if (v < BET.vol - 1 && n < unplacedTotal()) { ST.plan.note.better = { out: n }; renderBanner(); }
}
// Yerleşimi etkileyen her şeyin özeti: aynı kaldıkça dizili plan bu listeye aittir
function planSig() {
  var T = truckIn(ST.model), r = ST.model.rules;
  return JSON.stringify([T.L, T.W, T.H, T.tol, T.side, T.doorW, T.doorH, T.tente, T.direk, T.rolH, r.mix, r.heavy, ST.model.stops.map(function (s) { return s.id; }), ST.model.items.map(function (it) {
    return [it.id, it.stop, it.kind, it.l, it.w, it.h, it.qty, it.kg, it.pay, it.dik, it.yan, it.ters, it.yon, it.ustYok, it.zemin, it.kat, it.ustKg, it.yanMax, it.shape, it.cik];
  })]);
}

// Model değişti. plan=true ise yerleşimi etkiler.
function touch(plan) {
  UNDO = null;   // yeni değişiklik: son silinen mal artık geri alınmaz
  ST.model.updated = Date.now();
  if (!plan) { saveDraft(); return; }
  if (ST.model.items.length && ST.plan.blocks.length && (ST.plan.manual || hasDone())) syncSoon();
  else recalcSoon();   // korunacak bir düzen yok: baştan dizilir
}
function unitVol(it) { var p = Math.max(0, num(it.pay)); if (E.dokme(it)) return Math.PI / 4 * (num(it.w) + p) * (num(it.w) + p) * (num(it.l) + p); return Math.max(0, num(it.l) + p) * Math.max(0, num(it.w) + p) * Math.max(0, num(it.h) + p); }
function itemVol(it) { return (num(it.l) > 0 && num(it.w) > 0 && num(it.h) > 0) ? Math.max(0, Math.floor(num(it.qty))) * unitVol(it) : 0; }
function blockVol(b) { return b.rl ? b.n * b.ux * b.uy * b.uy * Math.PI / 4 : b.n * (b.ox || b.ux) * (b.oy || b.uy) * (b.oz || b.uz); }
function blockKg(b) { var it = itemOf(b.item); return it ? b.n * Math.max(0, num(it.kg)) : 0; }
function unplacedVol() { var v = 0; ST.plan.unplaced.forEach(function (u) { var it = itemOf(u.item); if (it) v += u.qty * unitVol(it); }); return v; }
function placedOf(itemId) { var n = 0; ST.plan.blocks.forEach(function (b) { if (b.item === itemId) n += b.n; }); return n; }
function unplacedTotal() { var n = 0; ST.plan.unplaced.forEach(function (u) { n += u.qty; }); return n; }

