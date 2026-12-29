/* ---------- seçim, adım, görünüm ---------- */
function setView(v) {
  if (ST.flat) return;
  ST.ui.view = v;
  if (v !== 'top' && ST.ui.move) { ST.ui.move = false; renderStepCard(); }
  var bs = $('viewSeg').querySelectorAll('button');
  for (var i = 0; i < bs.length; i++) bs[i].setAttribute('aria-pressed', bs[i].getAttribute('data-v') === v);
  ST.viewer.setView(v, true);
  renderLine();
}
function dropFocus() { if (ST.ui.focus || ST.ui.fresh) { ST.ui.focus = null; ST.ui.fresh = null; renderYuk(); } }
function setStep(k) {
  var N = ST.plan.blocks.length;
  k = Math.max(0, Math.min(N, Math.round(k)));
  sabBirak();
  ST.ui.upTo = k;
  var b = k ? blockByStep(k) : null;
  ST.ui.sel = b ? b.id : null;
  if (!b) ST.ui.move = false;
  dropFocus(); renderStepUI(); syncViewer();
}
function selectBlock(id) {
  var b = id && blockById(id);
  sabBirak();
  ST.ui.sel = b ? b.id : null;
  if (b && ST.ui.upTo && b.step > ST.ui.upTo) ST.ui.upTo = b.step;
  if (!b || b.rl) ST.ui.move = false;   // rolik yığını elle taşınmaz
  dropFocus(); renderStepUI(); syncViewer();
}
// 3B'deki bir etikete ya da tırın arkasında duran mala dokunuldu: listedeki o mal öne çıkar
function tapItem(id) {
  if (ST.ui.move || !itemOf(id)) return;
  if (ST.ui.tab === 'yukleme') {   // yükleme bölümünde malın ilk adımı açılır
    var f = null;
    ST.plan.blocks.forEach(function (b) { if (b.item === id && visible(b) && (!f || b.step < f.step)) f = b; });
    if (f) { selectBlock(f.id); return; }
  }
  focusItem(id); renderYuk(); renderStepUI(); syncViewer();
}
function onTap(id) {
  if (ST.ui.move && !id) return;
  if (id && String(id).indexOf('out:') === 0) {
    var u = ST.plan.unplaced.filter(function (x) { return String(id).indexOf('out:' + x.item + ':') === 0; })[0];
    if (u) tapItem(u.item);
    return;
  }
  selectBlock(id);
}

/* ---------- elle düzenleme ---------- */
function pushHist() {
  ST.hist.push({ blocks: clone(ST.plan.blocks), unplaced: clone(ST.plan.unplaced), manual: ST.plan.manual, done: clone(ST.plan.done), sig: planSig() });
  if (ST.hist.length > 30) ST.hist.shift();
}
function afterManual() {
  E.stepSort(ST.plan.blocks, ST.plan.done);
  analyze(); sabSil();
  var b = ST.ui.sel && blockById(ST.ui.sel);
  if (!b) { ST.ui.sel = null; ST.ui.move = false; }
  if (ST.ui.upTo && b) ST.ui.upTo = Math.max(ST.ui.upTo, b.step);
  saveDraft(); renderPlan(); renderYuk(); syncViewer();
}
function commitManual(blocks) {
  pushHist();
  var n = rolikDisi(ST.plan.unplaced);
  ST.plan.blocks = blocks; ST.plan.manual = true; ST.dirty = true;
  rolikYerlestir();
  n = rolikDisi(ST.plan.unplaced) - n;
  afterManual();
  if (n > 0) toast('Rolikler yeniden dizildi, ' + n0(n) + ' rolik dışarıda kaldı.', 8000, 'Geri al', ACT.undo);
}
var DR = null;
function snapXY(id, x, y) {
  var set = E.stackOf(id, ST.plan.blocks), b = blockById(id), T = truckIn(ST.model), th = 14;
  var xs = [0, T.L - b.dx], ys = [0, T.W - b.dy];
  ST.plan.blocks.forEach(function (q) {
    if (set[q.id]) return;
    xs.push(q.x, q.x + q.dx, q.x - b.dx, q.x + q.dx - b.dx); ys.push(q.y, q.y + q.dy, q.y - b.dy, q.y + q.dy - b.dy);
  });
  function near(v, arr) { var best = Math.round(v), bd = th; arr.forEach(function (a) { var d = Math.abs(a - v); if (d < bd) { bd = d; best = a; } }); return best; }
  return { x: near(x, xs), y: near(y, ys) };
}
function onDrag(phase, id, pt) {
  if (phase === 'start') {
    var b0 = blockById(id);
    if (!b0 || !pt) return;
    ST.ui.sel = id;
    DR = { id: id, ox: pt.x - b0.x, oy: pt.y - b0.y, last: null, ok: false, why: null, moved: false };
    renderStepUI(); syncViewer();
    return;
  }
  if (!DR) return;
  if (phase === 'move') {
    if (!pt) return;
    var b = blockById(DR.id), sn = snapXY(DR.id, pt.x - DR.ox, pt.y - DR.oy);
    if (Math.abs(sn.x - b.x) < 0.05 && Math.abs(sn.y - b.y) < 0.05 && !DR.moved) return;
    DR.moved = true; DR.tx = sn.x; DR.ty = sn.y;
    var r = E.moveTo(engineInput(ST.model), ST.plan.blocks, DR.id, sn.x, sn.y, { minSupport: 0.85, done: ST.plan.done });
    if (r.ok) { DR.last = r; DR.ok = true; syncViewer(r.blocks, false); }
    else {
      DR.ok = false; DR.why = r.why;
      var set = E.stackOf(DR.id, ST.plan.blocks), dx = (pt.x - DR.ox) - b.x, dy = (pt.y - DR.oy) - b.y;
      syncViewer(ST.plan.blocks.map(function (q) { if (!set[q.id]) return q; var c = clone(q); c.x += dx; c.y += dy; return c; }), true);
    }
  } else if (phase === 'end') {
    var d = DR; DR = null;
    if (!d.moved) { syncViewer(); return; }
    var was = blockById(d.id), now = d.ok && d.last ? d.last.moved : null;
    if (now && (Math.abs(now.x - was.x) > 0.05 || Math.abs(now.y - was.y) > 0.05 || Math.abs(now.z - was.z) > 0.05)) { commitManual(d.last.blocks); return; }
    syncViewer();
    if (d.ok) return;
    // Orada başka mal var: yerini almayı ve çıkanı yeniden dizmeyi öner
    if (d.why === 'carpisma' || d.why === 'tavan' || d.why === 'kural') offerDisplace(d.id, d.tx, d.ty);
    else toast(REASON[d.why] || 'Buraya konamıyor.');
  } else { DR = null; syncViewer(); }
}
function listParts(pool) {
  return Object.keys(pool).map(function (k) { var m = itemOf(k); return n0(pool[k]) + ' ' + (m ? unitOf(m) + ' ' + itemName(m) : 'parça'); }).join(', ');
}
// Bloğu başka malın yerine koyar: o yerdeki mallar çıkar, boş kalan yerlere yeniden dizilir; sığmayan kalırsa önceden söylenir
function offerDisplace(id, x, y) {
  // dn: yerinden çıkan ve bölünen bloklara göre güncellenen "yüklendi" işaretleri; onaylanınca plana geçer
  var dn = clone(ST.plan.done), r = E.displace(engineInput(ST.model), ST.plan.blocks, id, x, y, dn), b = blockById(id), ek = 0;
  if (!r.ok) { toast(REASON[r.why] || 'Buraya konamıyor.'); return; }
  if (dokmeVar()) ek = rolikDisi(E.yigin(engineInput(ST.model), r.blocks, clone(dn), ST.plan.idMax || 0).unplaced) - rolikDisi(ST.plan.unplaced);   // yeni düzende dışarıda kalacak rolik
  confirmBox('Yerini alsın mı?', itemName(b && itemOf(b.item)) + ' oraya konursa yerinden çıkacaklar: ' + listParts(r.pool) + '. ' +
    (r.leftN ? 'Boş yerlere yeniden dizilince ' + n0(r.leftN) + ' parça dışarıda kalır (' + listParts(r.left) + ').' : 'Hepsi boş yerlere yeniden dizilebiliyor.') + (ek > 0 ? ' Rolikler yeni düzene göre yeniden dizilince ' + n0(ek) + ' rolik daha dışarıda kalır.' : ''), 'Yerini al', function () {
    pushHist();
    var un = {};
    ST.plan.unplaced.forEach(function (u) { un[u.item] = (un[u.item] || 0) + u.qty; });
    Object.keys(r.left || {}).forEach(function (k) { un[k] = (un[k] || 0) + r.left[k]; });
    ST.plan.unplaced = Object.keys(un).filter(function (k) { return un[k] > 0; }).map(function (k) { return { item: k, qty: un[k] }; });
    ST.plan.blocks = r.blocks; ST.plan.done = dn; ST.plan.manual = true; ST.dirty = true; ST.ui.sel = blockById(id) ? id : null;
    rolikYerlestir(); afterManual();
    ek = r.leftN + Math.max(0, ek);
    toast(ek ? n0(ek) + ' parça dışarıda kaldı.' : 'Yerleştirildi. Çıkan mallar yeniden dizildi.', 4500);
  });
}

/* ---------- plan işlemleri ---------- */
function planName() {
  var s = ST.model.stops.map(function (x) { return x.name; }).filter(Boolean).slice(0, 3).join(', ');
  return (s || 'Plan') + ' ' + dateStr();
}
// Açık planda kayıtta olmayan bir şey var mı? (örnek ve boş plan sayılmaz)
function unsaved() { return !!(ST.dirty && ST.model.items.length && !ST.model.sample); }
// Taslaktan açılan plan kayıtlarda aynen duruyor mu? Kayıt önceki sürümden kalmış olabilir: iki taraf da bugünkü biçimiyle karşılaştırılır.
function planSaved() {
  var r = Store.get('plans', ST.model.id), s = planSnap();
  if (!r || !r.model) return false;
  if (!r.manual) s = ST.plan.manual || hasDone() ? s : null;   // kayıtta yerleşim yoktu, açılınca hesaplandı
  function oz(x) { return x ? JSON.stringify([x.blocks, x.done]) : ''; }
  return JSON.stringify(fixModel(clone(r.model))) === JSON.stringify(ST.model) && oz(r.manual) === oz(s);
}
// Kayıtta bu planın başka bir hâli mi var? Plan burada açıkken öbür pencerede (hesaba bağlıysa başka cihazda) kaydedilmiş
// ya da bağlantıyla gelen planın bu cihazda zaten kaydı varmış.
function otherRec() { var r = Store.get('plans', ST.model.id); return r && num(r.updated) !== ST.rev ? r : null; }
// Ekrandaki plan burada değişmediyse öbür pencerede kaydedilen yeni hâli gösterilir
function planFresh() {
  var yaz = /^(input|select|textarea)$/i.test((document.activeElement || {}).tagName || '');   // o an bir alana yazılıyor
  var r = ST.rev && !ST.dirty && !ST.plan.busy && !DR && !yaz && $('modal').hidden ? otherRec() : null;
  if (!r || !r.model || num(r.updated) < ST.rev) return;
  openRec(r); toast('Plan başka pencerede kaydedildi, son hâli açıldı.', 4500);
}
function openRec(r) { loadModel(r.model, r.manual); ST.rev = num(r.updated); ST.dirty = false; saveDraft(); }
// Ekrandakini ayrı bir plan yapar: kayıttaki hâl yerinde kalır, yenisinin adına sıra numarası eklenir
function forkPlan() {
  var ad = ST.model.name.replace(/ \(\d+\)$/, '').slice(0, 74), adlar = Store.list('plans').map(function (p) { return p.name; }), k = 2;
  while (adlar.indexOf(ad + ' (' + k + ')') >= 0) k++;
  ST.model.id = uid('p'); ST.model.name = ad + ' (' + k + ')'; ST.rev = 0;
}
// Kaydet düğmesi: kayıtta başka bir hâl varsa üstüne sormadan yazılmaz
function saveAsk() {
  var r = otherRec();
  if (!r) { doSave(); return; }
  choiceBox('Kayıtta başka bir hâli var', '"' + (r.name || 'Plan') + '" planı başka bir pencerede ya da daha önce bu cihazda kaydedilmiş (' + new Date(num(r.updated)).toLocaleString('tr-TR', { dateStyle: 'short', timeStyle: 'short' }) + '). Üzerine yazarsanız o hâli silinir; ayrı kaydederseniz ikisi de durur.',
    'Üzerine yaz', function () { ST.rev = num(r.updated); doSave(); }, 'Ayrı kaydet', function () { forkPlan(); doSave(); }, true);
}
function doSave(quiet) {
  if (!ST.model.name || ST.model.name === 'Yeni plan') ST.model.name = planName();
  if (otherRec()) forkPlan();   // sormadan kaydedilen yerlerde de öbür hâl ezilmez
  var m = ST.model, q = 0;
  m.items.forEach(function (it) { q += Math.max(0, Math.floor(num(it.qty))); });
  m.updated = Date.now(); m.sample = false;
  var snap = planSnap(), ok = Store.put('plans', { id: m.id, name: m.name, updated: m.updated, sum: m.stops.length + ' durak, ' + n0(q) + ' parça', model: clone(m), manual: snap ? clone(snap) : null });
  ST.rev = m.updated; ST.dirty = !ok && Store.status().state !== 'cloud'; saveDraft(); renderHead(); renderBanner(); renderKayitlar();
  if (!quiet || !ok) {
    var due = ok && !quiet ? bkDue() : '';
    toast(ok ? 'Kaydedildi: ' + m.name + (due ? '. ' + due : '') : 'Cihaz belleğine yazılamadı. Kayıt yalnızca sayfa açıkken durur.', due ? 6500 : 3200);
  }
  return ok;
}
// Yedek hatırlatması: bu cihazda 3 ya da daha çok kayıtlı plan varken 30 günden uzun süre yedek alınmadıysa, günde en çok bir kez
function bkDue() {
  if (Store.status().state === 'cloud' || Store.list('plans').length < 3) return '';
  var last = num(Store.pref('bkLast')), now = Date.now();
  if (now - last < 30 * 864e5 || now - num(Store.pref('bkNag')) < 864e5) return '';
  Store.pref('bkNag', now);
  return (last > 0 ? 'Son yedek 30 günden eski' : 'Bu cihazda henüz yedek alınmadı') + ': Planlar penceresinden yedek dosyası indirin';
}
function applyTruck(src) {
  var t = ST.model.truck, d = defTruck(), s = fixTruck(clone(src)), k;
  // Kayıtlı tipte olmayan alanlar (eski kayıtta kapı açıklığı ve pay yok) varsayılana döner, önceki araçtan kalmaz; yük bağlama ayarları korunur.
  ['stf', 'mu', 'lashOn', 'direk', 'destek'].forEach(function (q) { if (src[q] === undefined || src[q] === null) s[q] = t[q]; });
  for (k in d) t[k] = s[k];
  ST.dirty = true; touch(true); renderAll();
}
function guardDirty(fn, what) {
  if (!unsaved()) { fn(); return; }
  choiceBox(what, 'Ekrandaki "' + (ST.model.name || 'Plan') + '" planında kaydedilmemiş değişiklikler var.', 'Kaydetmeden devam et', fn, 'Kaydet ve devam et', function () { if (doSave(true)) { toast('Kaydedildi: ' + ST.model.name); fn(); } }, true);
}
// Boş plan, açık plandaki dorseyle ve dizme kurallarıyla açılır (standart dorseye dönmez). Sefer, plaka, sürücü boş gelir.
function startEmpty() {
  var keep = { truck: clone(ST.model.truck), rules: clone(ST.model.rules) };
  ST.model = emptyModel(); ST.model.truck = fixTruck(keep.truck); ST.model.rules = keep.rules; ST.rev = 0;
  ST.ui.hidden = {}; ST.ui.focus = null; ST.ui.fresh = null; ST.dirty = false; recalc(); renderAll();
}
// Örnek yük açıkken mal eklenirse: uydurma mallar gerçek yüke karışmasın diye bir kez sorulur
var SAMPLE_FN = null;
function fromSample(fn) {
  if (!ST.model.sample) { fn(); return; }
  openModal(dlg('Kendi yükünüzü girin', '<p class="ask">Ekrandaki yük bir örnek, malları uydurma. Boş bir planla başlayabilir ya da denemek için örneğin üstüne ekleyebilirsiniz.</p>',
    '<button class="btn" data-act="sampleKeep">Örneğe ekle</button><button class="btn primary" data-act="sampleNew">Boş plan aç</button>'), { light: true });
  SAMPLE_FN = fn;
}
// Listeden bir şey silinince birkaç saniye "Geri al" düğmesi durur. Geri alınca liste de plan da (elle düzeltmeler, "yüklendi" işaretleri) eski hâline döner.
function undoable(msg, back, change) {
  var keep = { model: clone(ST.model), plan: clone(ST.plan), hist: ST.hist, dirty: ST.dirty };
  change();
  UNDO = keep;
  toast(msg, 8000, 'Geri al', function () {
    if (UNDO !== keep) { toast('Geri alınamadı: sonradan başka değişiklik yapıldı.'); return; }
    PW.id++;   // sonradan başlayan arka plan hesabı geçersiz
    var busy = keep.plan.busy;
    ST.model = keep.model; ST.plan = keep.plan; ST.hist = keep.hist; ST.dirty = keep.dirty;
    ST.ui.sel = null; ST.ui.sab = null; ST.ui.upTo = 0; ST.ui.move = false; ST.ui.focus = null; ST.ui.fresh = null;
    if (busy) { ST.plan.busy = false; if (busy === 'sync') syncSoon(); else recalcSoon(); }   // silmeden önce de hesap sürüyordu: yeniden başlar
    else { analyze(); saveDraft(); }
    renderAll(); toast(back);
  });
}
function lastStop() { var st = ST.model.stops; return st.length ? st[st.length - 1].id : '__new'; }
function backToItem(it) { IT = it; BOOK = null; openModal(itemDlg()); itemCalc(); itemKeys(); }
function focusField(id) { var f = $(id); if (f) try { f.focus(); if (f.select) f.select(); } catch (e) {} }
function copyText(title, code, okT) {
  function manual() { askText(title, 'Kodu seçip kopyalayın', code, 'Kapat', function () {}, true); var a = $('askIn'); if (a) try { a.focus(); a.select(); } catch (e) {} }
  try { navigator.clipboard.writeText(code).then(function () { toast(okT, 5000); }, manual); } catch (e) { manual(); }
}

var ACT = {
  tab: function (el) { goTab(el.getAttribute('data-tab')); },
  records: function () { openKayitlar(); },
  rename: function () {
    askText('Plan adı', 'Bu yüklemenin adı', ST.model.name === 'Yeni plan' ? planName() : ST.model.name, 'Tamam', function (v) {
      v = String(v || '').trim(); if (!v) return;
      ST.model.name = v.slice(0, 80); ST.dirty = true; touch(false); renderHead();
    });
  },
  report: function () { openReport(); },
  save: function () {
    if (!ST.model.name || ST.model.name === 'Yeni plan') {
      askText('Planı kaydet', 'Plan adı', planName(), 'Kaydet', function (v) { ST.model.name = (String(v || '').trim() || planName()).slice(0, 80); saveAsk(); });
    } else saveAsk();
  },

  /* 3B görünüm */
  view: function (el) { setView(el.getAttribute('data-v')); },
  resetView: function () { if (ST.viewer) ST.viewer.setView(ST.ui.view, true); },
  big: function () { setBig(!ST.ui.big); },
  names: function () { var g = gor(); g.names = !g.names; gorSave(); $('namesBtn').setAttribute('aria-pressed', g.names); applyLabels(); },
  gorOpen: function () { openGor(); },
  gorF: function (el) {
    var k = el.getAttribute('data-k'), g = gor();
    if (k === 'nums') g.nums = !g.nums;
    else if (k === 'sab') { g.sab = !g.sab; renderSabit(); }
    else {
      g.f[k] = !g.f[k];
      if (!g.f.name && !g.f.code && !g.f.firm && !g.f.qty) { g.f.name = true; toast('Etikette en az bir bilgi kalmalı.'); }
      if (!g.names) { g.names = true; $('namesBtn').setAttribute('aria-pressed', true); }   // etiketi ayarlayan etiketi görmek istiyor
    }
    gorSave(); $('dlgB').innerHTML = gorHtml(); syncViewer(); applyLabels();
  },
  gorCol: function (el) { gor().col = el.getAttribute('data-k'); gorSave(); $('dlgB').innerHTML = gorHtml(); renderPlan(); renderYuk(); syncViewer(); },
  focus: function (el) { focusItem(el.getAttribute('data-id')); renderYuk(); renderStepUI(); syncViewer(); },
  unfocus: function () { ST.ui.focus = null; ST.ui.fresh = null; renderYuk(); renderLine(); syncViewer(); },
  showAll: function () { ST.ui.hidden = {}; renderYuk(); renderLine(); syncViewer(); },
  blockInfo: function () { goTab('yukleme'); },

  /* sabitleme bölümü */
  goSabit: function () { goTab('sabit'); },
  // Satıra dokununca parçalar 3B'de öne çıkar ve yük o adıma kadar görünür; ikinci dokunuş kapatır
  sabSec: function (el) {
    var k = el.getAttribute('data-k'), r = ST.ui.sab === k ? null : sabitIs().filter(function (q) { return q.k === k; })[0];
    ST.ui.sel = null; ST.ui.focus = null; ST.ui.fresh = null; ST.ui.move = false; ST.ui.hidden = {};
    ST.ui.sab = r ? k : null; ST.ui.upTo = r ? r.step : 0;
    renderYuk(); renderStepUI(); renderSabit(); syncViewer();
  },
  sabAll: function () { sabBirak(); syncViewer(); },
  sabGoster: function () { var g = gor(); g.sab = !g.sab; gorSave(); renderSabit(); syncViewer(); },
  // Dorse bölümündeki çadır, baba ve direk ölçülerini açar
  goCadir: function () {
    (ST.ui.open = ST.ui.open || {}).fCadir = true; renderDorse(); goTab('dorse');
    var f = $('fCadir'), ust = isWide() ? document.querySelector('.tabs').getBoundingClientRect().bottom : $('stage').getBoundingClientRect().bottom;
    if (f) window.scrollBy(0, f.getBoundingClientRect().top - ust - 6);
  },
  destek: function (el) { ST.model.truck.destek = +el.getAttribute('data-k') === 1 ? 1 : 2; ST.dirty = true; touch(false); renderDorse(); renderPlan(); syncViewer(); },
  // "Çöz": Özet bölümünde sorunların yazdığı yere gider (telefonda 3B'nin hemen altına gelir)
  goOzet: function () {
    goTab('ozet');
    var top = isWide() ? document.querySelector('.tabs').getBoundingClientRect().bottom : $('stage').getBoundingClientRect().bottom, d = $('alerts').getBoundingClientRect().top - top - 6;
    if (d > 0) window.scrollBy(0, d);
  },
  fixMiss: function () {
    var it = ST.model.items.filter(function (x) { return !sizeOk(x) || num(x.qty) < 1; })[0];
    if (it) { openItem(it, false); focusField(!(num(it.l) > 0) ? 'f-l' : !(num(it.w) > 0) ? 'f-w' : !(num(it.h) > 0) ? 'f-h' : 'f-qty'); }
  },
  toggleStop: function (el) {
    var id = el.getAttribute('data-id'), b = ST.ui.sel && blockById(ST.ui.sel), it = b && itemOf(b.item), f = ST.ui.focus && itemOf(ST.ui.focus);
    if (ST.ui.hidden[id]) delete ST.ui.hidden[id]; else ST.ui.hidden[id] = true;
    if (it && ST.ui.hidden[it.stop]) { ST.ui.sel = null; ST.ui.upTo = 0; ST.ui.move = false; }
    if (f && ST.ui.hidden[f.stop]) ST.ui.focus = null;
    renderYuk(); renderStepUI(); syncViewer();
  },

  /* yükleme adımları */
  stepPrev: function () { var k = curStep(); setStep((k || ST.plan.blocks.length + 1) - 1); panelTop(); },
  stepNext: function () { setStep(curStep() + 1); panelTop(); },
  stepAll: function () { setStep(0); },
  gotoStep: function (el) { goTab('yukleme', true); setStep(+el.getAttribute('data-step')); panelTop(); },
  done: function () {
    var b = ST.ui.sel && blockById(ST.ui.sel);
    if (!b || busyNote()) return;
    ST.dirty = true;
    if (ST.plan.done[b.id]) delete ST.plan.done[b.id];
    else {
      ST.plan.done[b.id] = 1;
      var nx = blockByStep(b.step + 1);
      if (ST.ui.upTo === b.step && nx) { saveDraft(); renderPlan(); setStep(b.step + 1); panelTop(); return; }
    }
    saveDraft(); renderPlan();
  },
  clearDone: function () {
    confirmBox('İşaretler temizlensin mi?', 'Bütün "yüklendi" işaretleri kaldırılacak.', 'Temizle', function () { ST.plan.done = {}; ST.dirty = true; saveDraft(); renderPlan(); }, true);
  },
  moveMode: function () {
    if (busyNote()) return;
    ST.ui.move = !ST.ui.move; ST.ui.editOpen = true;
    if (ST.ui.move && ST.ui.view !== 'top') setView('top');
    renderStepCard(); renderLine();
  },
  slide: function (el) {
    if (!ST.ui.sel || busyNote()) return;
    var d = el.getAttribute('data-d').split(',').map(Number), r = E.slide(engineInput(ST.model), ST.plan.blocks, ST.ui.sel, d, undefined, ST.plan.done);
    if (r.ok) commitManual(r.blocks); else toast(REASON[r.why] || 'Kaydırılamadı.');
  },
  rotate: function () {
    if (!ST.ui.sel || busyNote()) return;
    var r = E.rotate(engineInput(ST.model), ST.plan.blocks, ST.ui.sel, ST.plan.done);
    if (r.ok) commitManual(r.blocks); else toast(REASON[r.why] || 'Çevrilemedi.');
  },
  undo: function () {
    if (busyNote()) return;
    var h = ST.hist.pop();
    if (!h) return;
    ST.plan.blocks = h.blocks; ST.plan.unplaced = h.unplaced; ST.plan.manual = h.manual; ST.plan.done = h.done; ST.dirty = true;
    if (h.sig !== planSig()) syncNow();   // o değişiklikten sonra liste de değişmişti: eski düzen bugünkü listeyle eşlenir
    afterManual(); toast('Son değişiklik geri alındı.');
  },
  cutStep: function (el) {
    var b = ST.ui.sel && blockById(ST.ui.sel);
    if (!b) return;
    var c = cutOf(b), k = el.getAttribute('data-k'), mx = { a: b.nx, b: b.ny, c: b.nz };
    c[k] = Math.max(1, Math.min(mx[k], c[k] + (+el.getAttribute('data-d'))));
    ST.ui.editOpen = true; renderStepCard();
  },
  cut: function () {
    var b = ST.ui.sel && blockById(ST.ui.sel);
    if (!b || busyNote()) return;
    var c = cutOf(b), was = !!ST.plan.done[b.id], r = E.splitBy(ST.plan.blocks, b.id, c.a, c.b, c.c);
    if (!r.ok) { toast(REASON[r.why] || 'Ayrılamadı.'); return; }
    pushHist();
    if (was) r.ids.forEach(function (id) { ST.plan.done[id] = 1; });
    r.blocks.forEach(function (q) { var m = /^b(\d+)$/.exec(q.id); if (m) ST.plan.idMax = Math.max(ST.plan.idMax || 0, +m[1]); });
    ST.plan.blocks = r.blocks; ST.plan.manual = true; ST.dirty = true; ST.ui.sel = r.piece; ST.ui.editOpen = true; ST.ui.cut = null;
    afterManual(); toast(n0(c.a * c.b * c.c) + ' parça ayrıldı. Şimdi onu tek başına taşıyabilirsiniz.', 4000);
  },
  recalc: function () {
    function go() {
      var keep = ST.plan.manual ? { plan: clone(ST.plan), hist: ST.hist, sig: planSig() } : null;
      recalc(); renderAll();
      if (!keep) { toast('Plan baştan dizildi.'); return; }
      UNDO = keep;
      toast('Plan baştan dizildi.', 8000, 'Geri al', function () {
        if (UNDO !== keep || keep.sig !== planSig()) { toast('Geri alınamadı: sonradan başka değişiklik yapıldı.'); return; }
        ST.plan = keep.plan; ST.hist = keep.hist; ST.ui.sel = null; ST.ui.sab = null; ST.ui.upTo = 0;
        analyze(); saveDraft(); renderAll(); toast('Elle yaptığınız düzen geri geldi.');
      });
    }
    if (hasDone()) confirmBox('Plan baştan dizilsin mi?', '"Yüklendi" işaretleri ve elle yaptığınız düzeltmeler silinir.', 'Baştan diz', go, true); else go();
  },
  fixShift: function () {
    var dx = shiftNeed();
    if (!dx || busyNote()) return;
    var r = E.shift(engineInput(ST.model), ST.plan.blocks, dx);
    if (!r.ok) { toast(REASON[r.why] || 'Kaydırılamadı.'); return; }
    commitManual(r.blocks); toast('Bütün yük ' + n0(r.dx) + ' cm kapıya kaydı. Ön duvarla yük arasında kalan boşluğu takozla doldurun.', 7000);
  },
  fixCenter: function () {
    if (busyNote()) return;
    var r = E.center(engineInput(ST.model), ST.plan.blocks);
    if (!r.ok) { toast(REASON[r.why] || 'Ortalanamadı.'); return; }
    commitManual(r.blocks); toast('Yük ortalandı.');
  },
  // Sığmayan malı, daha önce inecek malın önünü kapatsa da boş yere koyar (yarıda gelen mal için gerçekte de böyle yapılır)
  fillAny: function () {
    if (busyNote()) return;
    var r = fillAnyway();
    if (!r) { toast('Boş yer kalmadı.'); return; }
    confirmBox('İndirme sırası bozulsun mu?', n0(r.n) + ' parça dorsedeki boş yere konur ve daha önce inecek malın önünde kalır. O durakta önce bunları indirmeniz, sonra geri yüklemeniz gerekir.', 'Boş yere koy', function () {
      var ord = {};
      ST.model.stops.forEach(function (s, i) { ord[s.id] = i + 1; });
      pushHist();
      ST.plan.blocks = ST.plan.blocks.concat(r.blocks.map(function (b) { var c = clone(b), it = itemOf(b.item); if (it) c.order = ord[it.stop]; return c; }));
      ST.plan.idMax = (ST.plan.idMax || 0) + r.blocks.length;
      ST.plan.unplaced = Object.keys(r.left).filter(function (k) { return r.left[k] > 0; }).map(function (k) { return { item: k, qty: r.left[k] }; });
      ST.plan.manual = true; ST.dirty = true;
      rolikYerlestir(); afterManual();
      toast(n0(r.n) + ' parça boş yere kondu.', 8000, 'Geri al', ACT.undo);
    });
  },
  secondTruck: function () {
    var n = unplacedTotal();
    if (!n || busyNote()) return;
    confirmBox('Kalanı ikinci tıra aktar', 'Bu plan yalnızca sığan mallarla kaydedilir ve adına "1. tır" yazılır. Sığmayan ' + n0(n) + ' parça için ayrı bir plan açılır.', 'Aktar', secondTruck);
  },

  /* mallar ve duraklar */
  newPlan: function () { guardDirty(function () { closeModal(); startEmpty(); goTab('mallar'); }, 'Yeni plan açılsın mı?'); },
  sampleKeep: function () { var f = SAMPLE_FN; SAMPLE_FN = null; closeModal(); if (f) f(); },
  sampleNew: function () { var f = SAMPLE_FN; SAMPLE_FN = null; closeModal(); startEmpty(); if (f) f(); },
  editItem: function (el) { var it = itemOf(el.getAttribute('data-id')); if (it) openItem(it, false); },
  addItem: function (el) { openItem(defItem('koli', el.getAttribute('data-stop')), true); },
  addItemNew: function () { fromSample(function () { openItem(defItem('koli', lastStop()), true); }); },
  goodsBook: function () { fromSample(function () { BQ = ''; openBook(lastStop(), null); }); },
  itFromTpl: function () { if (IT) { BQ = ''; openBook(IT.d.stop, IT); } },
  useTpl: function (el) {
    var t = Store.get('templates', el.getAttribute('data-id')), b = BOOK;
    if (!t) return;
    if (b && b.it) { backToItem(b.it); itemFill(t); reItem(); }
    else openItem(tplToItem(t, (b && b.stop) || lastStop()), true);
    focusField('f-qty');
  },
  itFill: function (el) { var t = Store.get('templates', el.getAttribute('data-id')); if (t && IT) { itemFill(t); IT.sug = 'firm'; reItem(); focusField('f-qty'); } },
  itFirm: function (el) { if (!IT) return; IT.d.firm = el.getAttribute('data-v'); IT.touched = true; var f = $('f-firm'); if (f) f.value = IT.d.firm; renderSug(); },
  addStop: function () {
    var s = { id: uid('s'), name: '', code: '', c: nextSlot(ST.model.stops) };
    ST.model.stops.push(s); ST.model.sample = false; ST.dirty = true; analyze(); touch(false); renderPlan(); renderYuk();
    openStop(s); focusField('sn-' + s.id);
  },
  stopEdit: function (el) { var s = stopOf(el.getAttribute('data-id')); if (s) openStop(s); },
  stopUp: function (el) { moveStop(el.getAttribute('data-id'), -1); },
  stopDown: function (el) { moveStop(el.getAttribute('data-id'), 1); },
  stopDel: function (el) {
    var id = el.getAttribute('data-id'), m = ST.model, n = m.items.filter(function (it) { return it.stop === id; }).length, nm = stopLabel(stopOf(id));
    function go() {
      closeModal();
      undoable('Silindi: ' + nm + (n ? ' ve ' + n + ' mal' : ''), 'Geri alındı: ' + nm, function () {
        m.stops = m.stops.filter(function (s) { return s.id !== id; });
        m.items = m.items.filter(function (it) { return it.stop !== id; });
        delete ST.ui.hidden[id]; ST.dirty = true;
        if (n) touch(true); else { analyze(); touch(false); }
        renderAll();
      });
    }
    if (n) confirmBox('Durak silinsin mi?', nm + ' durağı ve içindeki ' + n + ' mal silinecek.', 'Sil', go, true); else go();
  },
  clearAll: function () {
    var m = ST.model, n = m.items.length;
    function go() {
      undoable('Liste boşaltıldı.', 'Liste geri geldi.', function () {
        if (m.sample) m.name = 'Yeni plan';
        m.stops = []; m.items = []; m.sample = false; ST.ui.hidden = {}; ST.ui.focus = null; ST.dirty = true;
        recalc(); renderAll();
      });
    }
    if (n) confirmBox('Liste boşaltılsın mı?', n0(n) + ' mal ve ' + m.stops.length + ' durak silinecek. Dorse ayarları kalır.', 'Hepsini sil', go, true); else go();
  },
  itKind: function (el) {
    var k = el.getAttribute('data-k'), d = IT.d;
    if (d.kind === k) return;
    var b = defItem(k, d.stop), yuv = yuvarlakMi(d), ayni = (SEKIL[k] || ['kutu']).indexOf(d.shape) >= 0;   // ayni: biçim yeni türde de var
    d.kind = k; d.dik = b.dik; d.yan = b.yan; d.ters = b.ters; d.zemin = b.zemin; d.ustYok = b.ustYok; IT.touched = true;
    if (!ayni || (num(d.yanMax) > 0 && !dizilimli(k))) { d.yanMax = 0; d.kat = 0; }
    if (!ayni) d.shape = k === 'diger' && yuv ? 'silindir' : b.shape;
    if (k === 'koli' || k === 'cuval' || k === 'rolik') d.yon = 'auto';
    if ((k === 'rolik' || k === 'cuval' || k === 'demir') && num(d.l) === 120 && num(d.w) === 80 && !(num(d.h) > 0)) { d.l = 0; d.w = 0; }   // dokunulmamış palet ölçüsü bu türlere kalmasın
    if (yuvarlakMi(d)) { d.h = d.w; d.ustKg = 0; } else if (yuv) d.h = 0;
    if (k === 'palet' && !(num(d.l) > 0) && !(num(d.w) > 0)) { d.l = 120; d.w = 80; }
    reItem();
  },
  itShape: function (el) {
    var k = el.getAttribute('data-k'), d = IT.d;
    if (d.shape === k) return;
    var yuv = yuvarlakMi(d);
    d.shape = k; IT.touched = true;
    if (yuvarlakMi(d)) { d.h = d.w; d.dik = true; d.yan = false; d.ters = false; }
    else if (yuv && d.kind === 'rolik') d.h = 0;   // çap yükseklik değildir: paletli rolikte yazılması gerekir
    reItem();
  },
  itDizilim: function (el) {
    var k = el.getAttribute('data-k'), d = IT.d;
    d.yanMax = k === 'boyuna' ? 1 : 0; d.kat = k === 'auto' ? 0 : 1; IT.touched = true;
    reItem();
  },
  itFlag: function (el) {
    var k = el.getAttribute('data-k'), d = IT.d;
    d[k] = !d[k]; IT.touched = true;
    if (!d.dik && !d.yan && !d.ters) { d.dik = true; toast('En az bir duruş seçili olmalı.'); }
    reItem();
  },
  itYon: function (el) { IT.d.yon = el.getAttribute('data-k'); IT.touched = true; reItem(); },
  itSave: function () { saveItem(false); },
  itSaveMore: function () { saveItem(true); },
  itDel: function () {
    var id = IT.d.id, name = itemName(itemOf(id) || IT.d);
    undoable('Silindi: ' + name, 'Geri alındı: ' + name, function () {
      ST.model.items = ST.model.items.filter(function (it) { return it.id !== id; });
      if (ST.ui.focus === id) ST.ui.focus = null;
      ST.dirty = true; closeModal(); touch(true); renderAll();
    });
  },
  itTpl: function () {
    var d = clone(IT.d);
    if (yuvarlakMi(d)) d.h = d.w;
    if (!sizeOk(d)) { toast('Kaydetmek için önce ölçüleri girin.'); return; }
    var r = tplSave(d);
    toast((r === 'new' ? 'Kayıtlı mallara eklendi: ' : r === 'upd' ? 'Kayıtlı mal güncellendi: ' : 'Bu mal zaten kayıtlı: ') + itemName(d));
  },

  /* barkod */
  scan: function () { fromSample(function () { SCAN = { stop: lastStop(), busy: false, ok: false, msg: '', sub: '', list: [], added: 0 }; openScan(); }); },
  scanCam: function () { if (SCAN) pickPhoto({ mode: 'scan', s: SCAN }, true); },
  scanGal: function () { if (SCAN) pickPhoto({ mode: 'scan', s: SCAN }, false); },
  scanTyped: function () {
    var el = $('scanIn'), p = parseCode(el ? el.value : '');
    if (!SCAN) return;
    if (!p.code) { toast('Önce kodu yazın ya da okutun.'); focusField('scanIn'); return; }
    scanUse(p);
  },
  scanPick: function (el) { var p = SCAN && SCAN.list[+el.getAttribute('data-i')]; if (p) scanUse(p); },
  itScan: function () { if (IT) pickPhoto({ mode: 'form', it: IT }, true); },

  /* pencereler */
  closeModal: function () {
    var it = IT, no = CONFIRM_NO;
    if (MODAL.kind === 'book' && BOOK && BOOK.it) { backToItem(BOOK.it); return; }   // kayıtlı mal seçmekten vazgeçildi: yarım kalan mal penceresine dönülür
    closeModal();
    if (no) { no(); return; }
    if (it && it.scan && SCAN) { SCAN.msg = ''; SCAN.sub = ''; SCAN.ok = false; SCAN.busy = false; openScan(); return; }   // barkodla açılan pencereden vazgeçildi: okutmaya dönülür
    if (it && it.touched) toast('Kaydedilmeden kapatıldı.', 6000, 'Geri aç', function () { if ($('modal').hidden) backToItem(it); });
  },
  confirmOk: function () { var f = CONFIRM, i = $('askIn'), v = i ? i.value : null; closeModal(); if (f) f(v); },
  confirmAlt: function () { var f = CONFIRM_ALT; closeModal(); if (f) f(); },

  /* Excel */
  import: function () { fromSample(function () { IMP = null; openModal(importDlg()); }); },
  impFile: function () { var f = $('fileIn'); f.value = ''; f.setAttribute('accept', '.xlsx,.xls,.csv,.txt,.tsv'); f.click(); },
  impParse: function () { var t = ($('impText') || {}).value || ''; if (!t.trim()) { toast('Önce hücreleri yapıştırın ya da dosya seçin.'); return; } impSetRows(parseText(t)); },
  impBack: function () { IMP = null; $('modal').innerHTML = importDlg(); },
  impHeader: function () { IMP.header = !IMP.header; $('modal').innerHTML = importDlg(); },
  impApply: function () { impApply(); },

  /* dorse */
  kademe: function (el) {
    var t = ST.model.truck, k = Math.max(0, Math.min(5, Math.round(num(t.kademe)) + (+el.getAttribute('data-d'))));
    if (k === Math.round(num(t.kademe))) { if (+el.getAttribute('data-d') > 0) toast('En fazla 5 kademe.'); return; }
    t.kademe = k; ST.dirty = true; touch(true); truckHints(); renderPlan(); renderYuk(); syncTruck(); syncViewer();
  },
  truckToggle: function (el) { var k = el.getAttribute('data-k'); ST.model.truck[k] = !ST.model.truck[k]; ST.dirty = true; touch(true); renderAll(); },
  truckFlag: function (el) { var k = el.getAttribute('data-k'); ST.model.truck[k] = ST.model.truck[k] === false; ST.dirty = true; analyze(); touch(false); renderDorse(); renderPlan(); },
  rule: function (el) { var k = el.getAttribute('data-k'); ST.model.rules[k] = !ST.model.rules[k]; ST.dirty = true; touch(true); renderAll(); },
  saveTruck: function () {
    askText('Dorse tipini kaydet', 'Bu dorseye bir ad verin', ST.model.truck.name && ST.model.truck.name !== 'Standart dorse' ? ST.model.truck.name : '', 'Kaydet', function (v) {
      v = String(v || '').trim(); if (!v) { toast('Ad girilmedi, kaydedilmedi.'); return; }
      var rec = clone(ST.model.truck); rec.id = uid('d'); rec.name = v.slice(0, 60); rec.updated = Date.now();
      ST.model.truck.name = rec.name; Store.put('trucks', rec); touch(false); renderDorse(); renderKayitlar();
      toast('Dorse tipi kaydedildi: ' + rec.name);
    });
  },
  useTruck: function (el) { var t = Store.get('trucks', el.getAttribute('data-id')); if (t) { closeModal(); applyTruck(t); toast('Dorse ölçüleri değişti: ' + t.name); } },

  /* kayıtlar */
  setTheme: function (el) { var v = el.getAttribute('data-k'); Store.pref('theme', v); applyTheme(v); renderKayitlar(); },
  backup: function () {
    // Açık plandaki kaydedilmemiş değişiklik yedeğe girmez: önce sorulur
    if (unsaved()) choiceBox('Açık plan kaydedilmemiş', '"' + (ST.model.name || 'Plan') + '" planındaki son değişiklikler kaydedilmedi. Yedekte olması için önce kaydedilsin mi?',
      'Kaydetmeden yedekle', function () { doBackup(); openKayitlar(); }, 'Kaydet ve yedekle', function () { doSave(true); doBackup(); openKayitlar(); });
    else doBackup();
  },
  restore: function () { var f = $('bkIn'); f.value = ''; f.click(); },
  openPlan: function (el) {
    var rec = Store.get('plans', el.getAttribute('data-id'));
    if (!rec || !rec.model) return;
    guardDirty(function () { closeModal(); openRec(Store.get('plans', rec.id) || rec); goTab('mallar'); toast('Açıldı: ' + (rec.name || 'Plan')); }, 'Kayıtlı plan açılsın mı?');
  },
  delRec: function (el) {
    var col = el.getAttribute('data-col'), id = el.getAttribute('data-id'), rec = Store.get(col, id), b = MODAL.kind === 'book' ? BOOK : null;
    function back() { if (b) openBook(b.stop, b.it); else openKayitlar(); }
    var go = function (nf) {
      confirmBox('Silinsin mi?', '"' + ((rec && (col === 'templates' ? itemName(rec) : rec.name)) || 'Kayıt') + '" kalıcı olarak silinecek.' + (nf ? ' Planın ' + nf + ' yükleme fotoğrafı da silinir.' : ''), 'Sil', function () {
        Store.del(col, id);
        if (col === 'plans' && id !== ST.model.id) fotoDelPlans([id]);   // açık planın fotoğrafları kalır
        back();
      }, true, back);
    };
    if (col === 'plans' && id !== ST.model.id) fotoCountFor([id]).then(go); else go(0);
  },
  // Kayıtlı planı yeni bir plan olarak açar: aynı mallar ve yerleşim; sefer bilgisi ve "yüklendi" işaretleri boş
  copyPlan: function (el) {
    var rec = Store.get('plans', el.getAttribute('data-id'));
    if (!rec || !rec.model) return;
    guardDirty(function () {
      closeModal();
      var m = clone(rec.model), snap = rec.manual ? clone(rec.manual) : null;
      m.id = uid('p'); m.updated = Date.now(); m.sample = false; m.trip = fixTrip(null);
      m.name = (String(rec.name || m.name || 'Plan').replace(/\s*\(kopya\)$/, '') + ' (kopya)').slice(0, 80);
      if (snap) snap.done = {};
      loadModel(m, snap); ST.dirty = true; renderHead(); goTab('mallar');
      toast('Kopya açıldı: ' + m.name + '. Kaydedince ayrı bir plan olur; eskisi değişmez.', 5000);
    }, 'Planın kopyası açılsın mı?');
  },
  archive: function () { openArchive(); },
  archDays: function (el) { ARCH.days = +el.getAttribute('data-k'); $('dlgB').innerHTML = archHtml(); },
  archGo: function () { archGo(); },
  sharePlan: function () { openShare(); },
  shareLink: function () {
    var p = PAYLAS;
    navigator.share({ title: p.ad, text: 'Yükleme planı: ' + p.ad, url: p.url }).then(null, function (e) { if (!e || e.name !== 'AbortError') ACT.copyLink(); });
  },
  copyLink: function () { copyText('Plan bağlantısı', PAYLAS.url, 'Bağlantı kopyalandı. Mesaja yapıştırıp gönderin.'); },
  install: function () { var k = KUR; KUR = null; if (k) k.prompt(); renderKayitlar(); },
  copyCode: function () { copyText('Plan kodu', planCode(), 'Plan kodu kopyalandı. Mesaja yapıştırıp gönderin.'); },
  copyTpls: function () {
    var c = tplCode();
    if (!c.n) { toast('Henüz kayıtlı mal yok. Kodu yazılan mallar burada toplanır.', 5000); return; }
    copyText('Kayıtlı mallar kodu', c.code, n0(c.n) + ' kayıtlı malın kodu kopyalandı. Mesaja yapıştırıp gönderin.' + (c.code.length > 60000 ? ' Kod çok uzun: mesaj uygulaması keserse dosya olarak gönderin.' : ''));
  },
  // Tek yapıştırma yeri: plan kodu planı açar, kayıtlı mallar kodu kayıtları bu cihaza ekler
  pasteCode: function () {
    askText('Gelen kodu yapıştır', 'Size gönderilen bağlantı, plan kodu ya da kayıtlı mallar kodu', '', 'Tamam', function (v) {
      if (LINK_RE.test(v)) { openLink(v); return; }
      var list = readTplCode(v), o = list ? null : readCode(v);
      if (list) {
        if (!list.length) { toast('Kodda kayıtlı mal yok.', 4500); return; }
        var d = tplImport(list, true), parts = [];
        if (!d.neu && !d.upd) { toast('Gelen ' + n0(list.length) + ' kayıtlı malın hepsi bu cihazda zaten var.', 4500); return; }
        if (d.neu) parts.push(n0(d.neu) + ' yeni kayıt eklenecek');
        if (d.upd) parts.push(n0(d.upd) + ' kayıt güncellenecek (bu cihazdaki ölçülerin yerine gelenler yazılır)');
        if (d.same) parts.push(n0(d.same) + ' kayıt zaten aynı');
        confirmBox('Kayıtlı mallar alınsın mı?', n0(list.length) + ' kayıt geldi: ' + parts.join(', ') + '.', 'Al', function () {
          var r = tplImport(list, false);
          openBook(lastStop(), null); toast(n0(r.neu + r.upd) + ' kayıtlı mal alındı.', 4500);
        });
        return;
      }
      if (!o) { toast('Kod okunamadı. Kodun tamamını kopyaladığınızdan emin olun.', 4500); return; }
      guardDirty(function () { closeModal(); loadModel(o.m, o.b, o.c); ST.dirty = true; dirtyDot(); goTab('mallar'); toast('Plan açıldı: ' + ST.model.name); }, 'Gelen plan açılsın mı?');
    }, true);
  },

  /* rapor, etiket, fotoğraf */
  repLang: function (el) {
    Store.pref('repLang', el.getAttribute('data-k'));
    Array.prototype.forEach.call(document.querySelectorAll('[data-act="repLang"]'), function (b) { b.setAttribute('aria-pressed', b === el); });
    repSoon();
  },
  repNames: function (el) { ACT.names(); el.setAttribute('aria-pressed', gor().names); repSoon(); },
  repFoto: function (el) { REP_FOTO = !REP_FOTO; el.setAttribute('aria-pressed', REP_FOTO); repSoon(); },
  repXlsx: function () { if (busyNote()) return; exportXlsx(); },
  repPrint: function () { repPrint(); },
  repPdf: function () {
    if (!REP || !REP.jpgs) return;
    saveFile(REP.name, Report.pdf(REP.jpgs)).then(function (r) {
      if (r === 'saved') toast('PDF kaydedildi.');
      else if (r === 'busy') toast('Önceki indirme isteği açık. Onu yanıtlayıp tekrar deneyin.');
      else if (r !== 'declined') toast('İndirme başlamadıysa sayfa görseline uzun basıp kaydedin.', 5000);
    });
  },
  logoPick: function () { var f = $('logoIn'); f.value = ''; f.click(); },
  logoDel: function () { firmGet().logo = ''; firmSave(); var p = $('logoP'); if (p) p.innerHTML = logoHtml(); repSoon(); },
  labN: function (el) {
    LAB.n = +el.getAttribute('data-k');
    Array.prototype.forEach.call(document.querySelectorAll('[data-act="labN"]'), function (b) { b.setAttribute('aria-pressed', b === el); });
  },
  labPdf: function () {
    labelPages().then(function (pg) {
      if (!pg.length) { toast('Etiket çıkacak durak yok.'); return; }
      saveFile('durak-etiketleri-' + slug(ST.model.name) + '.pdf', Report.pdf(pg)).then(function (r) {
        if (r === 'saved' || r === 'tried') toast(pg.length + ' sayfa etiket indirildi.');
        else if (r === 'busy') toast('Önceki indirme isteği açık. Onu yanıtlayıp tekrar deneyin.');
        else if (r !== 'declined') toast('Bu görünümde dosya indirilemiyor.', 5000);
      });
    });
  },
  labPrint: function () { labelPages().then(function (pg) { if (!pg.length) { toast('Etiket çıkacak durak yok.'); return; } printPages(pg.map(function (j) { return j.url; })); }); },
  fotoAdd: function (el) {
    if (FOTO.ok === false) { toast('Bu tarayıcı fotoğraf saklamaya izin vermiyor.', 5000); return; }
    FOTO.pick = el.getAttribute('data-id') || null;
    var f = $('fotoIn'); f.value = ''; f.click();
  },
  fotoOpen: function () { openFotoDlg(); },
  fotoDel: function (el) {
    var id = el.getAttribute('data-id');
    confirmBox('Fotoğraf silinsin mi?', 'Bu fotoğraf kalıcı olarak silinecek.', 'Sil', function () {
      fotoTx('readwrite', function (s) { return s.delete(id); }).then(function () { openFotoDlg(); fotoRefresh(); }, function () { toast('Fotoğraf silinemedi.'); });
    }, true, openFotoDlg);
  }
};
function saveItem(again) {
  var d = IT.d, m = ST.model, isNew = IT.isNew, sc = IT.scan || null;
  if (!itemValid(d)) return;
  var sig = planSig();
  if (d.stop === '__new' || !stopOf(d.stop)) {
    var s = { id: uid('s'), name: String(IT.ns.name || '').trim().slice(0, 40), code: String(IT.ns.code || '').trim().slice(0, 20), c: nextSlot(m.stops) };
    m.stops.push(s); d.stop = s.id;
  }
  if (isNew) m.items.push(d);
  else { for (var i = 0; i < m.items.length; i++) if (m.items[i].id === d.id) m.items[i] = d; }
  m.sample = false; ST.dirty = true;
  var fresh = rememberCode(d) === 'new';
  closeModal();
  if (sig !== planSig()) { touch(true); showFresh(d.id); } else touch(false);   // yalnızca ad, kod, firma ya da not değiştiyse düzen aynı kalır
  renderAll();
  if (sc && SCAN) {   // barkodla eklendi: okutma penceresine dön, sıradaki etiket okutulsun
    sc.done = true; SCAN.stop = d.stop; SCAN.added++; SCAN.ok = true; SCAN.busy = false;
    SCAN.msg = 'Eklendi: ' + itemName(d) + ', ' + n0(d.qty) + ' ' + unitOf(d);
    SCAN.sub = (fresh ? 'Kod kaydedildi, bir dahaki okutmada ölçüler kendiliğinden gelir. ' : '') + 'Sıradaki etiketi okutun ya da pencereyi kapatın.';
    openScan(); return;
  }
  if (again) {   // sıradaki mal çoğu zaman aynı türden, aynı firmanın ve aynı durağa gider
    var nx = defItem(d.kind, d.stop); nx.firm = d.firm;
    if (d.kind === 'rolik') nx.shape = d.shape;
    openItem(nx, true); toast('Eklendi: ' + itemName(d) + '. Sıradaki malı girin.');
  } else toast((isNew ? 'Eklendi: ' : 'Kaydedildi: ') + itemName(d) + ', ' + n0(d.qty) + ' ' + unitOf(d) + (fresh ? '. Kod hatırlanacak.' : ''));
}
function moveStop(id, d) {
  var a = ST.model.stops, i;
  for (i = 0; i < a.length; i++) if (a[i].id === id) break;
  var j = i + d;
  if (i >= a.length || j < 0 || j >= a.length) return;
  var t = a[i]; a[i] = a[j]; a[j] = t;
  ST.model.sample = false; ST.dirty = true; touch(true); renderAll();
  if (MODAL.kind === 'stop') openStop(t);
}
// Sayfayı, bölümün başı 3B'nin hemen altında görünecek yere getirir
function panelTop() {
  if (isWide()) { var p = $('panel').getBoundingClientRect().top + window.scrollY - document.querySelector('.bar').offsetHeight; if (window.scrollY > p) window.scrollTo(0, Math.max(0, p)); }
  else { var bar = document.querySelector('.bar').offsetHeight; if (window.scrollY > bar) window.scrollTo(0, bar); }
}

/* ---------- olaylar ---------- */
// Bir alandan çıkınca ("change") yapılacak yeniden çizim biraz bekletilir: hemen ardından dokunulan düğme (sekmeler, yük listesi)
// çizim sırasında yenisiyle değişip dokunuş boşa gitmesin. Bir düğmeye basılınca bekleyen çizim önce yapılır, sonra düğmenin işi.
var LATER = null;
function later(fn) {
  var prev = LATER && LATER.fn;
  if (LATER) clearTimeout(LATER.t);
  LATER = { fn: prev ? function () { prev(); fn(); } : fn, t: setTimeout(runLater, 400) };
}
function runLater() { var l = LATER; LATER = null; if (l) { clearTimeout(l.t); l.fn(); } }
function onClick(e) {
  var m = $('modal'), el = e.target.closest ? e.target.closest('[data-act]') : null;
  runLater();
  if (e.target === m) { if (MODAL.light) ACT.closeModal(); return; }
  if (!el || el.disabled) return;
  var f = ACT[el.getAttribute('data-act')];
  if (f) f(el, e);
}
var NOPLAN = { stf: 1, gross: 1, tare: 1, trTare: 1, kp: 1, ax: 1, kpMax: 1, axMax: 1, kapak: 1, baba: 1, cadir: 1 };   // yerleşimi değiştirmeyen dorse alanları
function onInput(e) {
  var el = e.target, ch = e.type === 'change', at = function (k) { return el.getAttribute ? el.getAttribute(k) : null; }, f = at('data-f'), file = ch && el.files && el.files[0];
  if (el.id === 'stRange') { if (!ch) setStep(+el.value); return; }
  if (el.id === 'camIn') { if (file) onPhoto(file); return; }
  if (el.id === 'fileIn') {
    if (!file) return;
    toast('Dosya okunuyor…');
    impReadFile(file).then(function (rows) { if ($('modal').hidden) return; impSetRows(rows); },
      function () { toast('Dosya okunamadı. Excel\'de hücreleri kopyalayıp yapıştırmayı deneyin.', 5000); });
    return;
  }
  if (el.id === 'bkIn') { if (file) readBackup(file); return; }
  if (el.id === 'logoIn') { if (file) readLogo(file); return; }
  if (el.id === 'fotoIn') { if (file) fotoAdd(el.files, FOTO.pick); return; }
  // Kutudan çıkınca gelen "change" yazılanı yineler: liste yeniden çizilirse o an dokunulan düğme boşa gider
  if (ch && (el.id === 'kSearch' || el.id === 'bSearch') && el.value === (el.id === 'kSearch' ? KQ : BQ)) return;
  if (el.id === 'kSearch') { KQ = el.value; var kp = $('kPlans'); if (kp) kp.innerHTML = planListHtml(); return; }
  if (el.id === 'bSearch') { BQ = el.value; var bl = $('bList'); if (bl) bl.innerHTML = bookListHtml(); return; }
  var fk = at('data-fk');
  // Üç ölçü tek alana yazılabilir ("60x40x35"): alandan çıkınca ya da yapıştırınca sıradaki alanlara dağıtılır
  if (IT && (fk === 'l' || fk === 'w' || fk === 'h') && /\d\s*[x×*\/\-\s]\s*\d/i.test(el.value)) {
    if (e.inputType === 'insertFromPaste') { if (spreadDims(el)) focusField('f-qty'); return; }
    if (!ch || spreadDims(el)) return;   // yazmaya devam ediyor ya da dağıtıldı
  }
  if (at('data-num') !== null) { var cl = el.value.replace(/[^0-9.,\-\s]/g, ''); if (cl !== el.value) el.value = cl; }
  // Rapor penceresi: sefer / araç bilgisi plana, firma bilgisi bu cihaza yazılır; sayfalar kısa bir beklemeden sonra yeniden çizilir
  var tk = at('data-trip');
  if (tk && TRIP_F[tk]) {
    tripOf()[tk] = String(el.value || '').slice(0, TRIP_F[tk]);
    ST.dirty = true; if (REP) REP.changed = true;
    if (ch) { tripOf()[tk] = tripOf()[tk].trim(); touch(false); }
    repSoon();
    return;
  }
  var fm = at('data-firm');
  if (fm === 'name' || fm === 'info') {
    firmGet()[fm] = String(el.value || '').slice(0, fm === 'name' ? 60 : 120);
    if (REP) REP.changed = true;
    if (ch) { firmGet()[fm] = firmGet()[fm].trim(); firmSave(); }
    repSoon();
    return;
  }
  if (fm === 'ldmKg' || fm === 'm3Kg') {   // ücret katsayısı: rapor sayfalarını değiştirmez, durak tablosunu tazeler
    var fv = inNum(el.value);
    if (fv > 0) firmGet()[fm] = Math.min(fv, fm === 'ldmKg' ? 1e5 : 1e4);
    if (ch) { if (!(fv > 0)) el.value = inFmt(firmGet()[fm]); firmSave(); renderStopTable(); }
    return;
  }
  var ip = at('data-imp');
  if (ip !== null && IMP && ch) {
    if (ip === 'unit') IMP.unit = el.value; else IMP.map[+ip] = el.value;
    var pv = $('impPrev'); if (pv) pv.innerHTML = impPreview();
    return;
  }
  var nsk = at('data-ns');
  if (nsk && IT) { IT.ns[nsk] = el.value; IT.touched = true; return; }
  if (fk && IT) {
    var nv = at('data-num') !== null ? inNum(el.value) : el.value;
    if (fk === 'code' && ch) { IT.d.code = String(nv).trim(); codeFilled(''); return; }
    // Alandan çıkınca gelen "change", yazarken işlenmiş değeri yineler: aynıysa pencereyi yeniden çizme (o an dokunulan düğme boşa gitmesin)
    if (ch && IT.d[fk] === nv) return;
    IT.d[fk] = nv; IT.touched = true;
    if (fk === 'w' && yuvarlakMi(IT.d)) IT.d.h = IT.d.w;
    if (fk === 'stop') { reItem(); return; }
    if (fk === 'name' || fk === 'firm') { IT.sug = fk; renderSug(); return; }
    if (fk === 'l' || fk === 'w' || fk === 'pay') { var y = $('f-yon'); if (y) y.innerHTML = yonHtml(IT.d); }
    if (at('data-num') !== null) { if (ch) itemCalc(); else itemCalcSoon(); }
    return;
  }
  if (f === 'stopName' || f === 'stopCode') {
    var s = stopOf(at('data-id')), sk = f === 'stopName' ? 'name' : 'code', sv = el.value.slice(0, f === 'stopName' ? 40 : 20);
    if (!s || (ch && s[sk] === sv.trim())) return;
    s[sk] = ch ? sv.trim() : sv;
    ST.model.sample = false; ST.dirty = true;
    later(function () { touch(false); renderPlan(); renderYuk(); });
    return;
  }
  if (f === 'truck') {
    var k = at('data-k'), t = ST.model.truck, tv = Math.max(0, inNum(el.value));
    if (!ch) { t[k] = tv; el.setAttribute('data-ch', '1'); truckHints(); return; }
    if (el.getAttribute('data-ch') !== '1' && t[k] === tv) return;
    el.removeAttribute('data-ch'); t[k] = tv;
    if ((k === 'L' || k === 'W' || k === 'H') && !(t[k] >= 10)) { t[k] = defTruck()[k]; el.value = inFmt(t[k]); toast('Ölçü en az 10 cm olmalı. Ölçüler santimetredir: 2,40 m için 240 yazın.', 5000); }
    else if ((k === 'L' && t[k] < 300) || ((k === 'W' || k === 'H') && t[k] < 100)) toast('Ölçüler santimetredir: ' + cm(t[k]) + ' cm yazdınız. 13,60 m için 1360 yazılır.', 6000);
    truckHints(); ST.dirty = true;
    later(NOPLAN[k] ? function () { analyze(); touch(false); renderPlan(); syncTruck(); syncViewer(); } : function () { touch(true); renderPlan(); renderYuk(); syncTruck(); syncViewer(); });
    return;
  }
  if (f === 'truckMu' && ch) { ST.model.truck.mu = parseFloat(el.value) || 0.3; ST.dirty = true; touch(false); renderPlan(); return; }
  if (f === 'truckPreset' && ch) {
    if (el.value.indexOf('__') === 0) { var pt = presetTruck(el.value); if (pt) { applyTruck(pt); toast('Dorse tipi: ' + pt.name + '. Ölçüleri kendi aracınızla karşılaştırın.', 4500); } }
    else if (el.value) { var tr = Store.get('trucks', el.value); if (tr) { applyTruck(tr); toast('Dorse ölçüleri değişti: ' + tr.name); } }
  }
}
function onKey(e) {
  var m = $('modal'), tag = (e.target.tagName || '').toLowerCase();
  if (e.key === 'Escape') {
    if (!m.hidden) ACT.closeModal(); else if (ST.ui.big) setBig(false);
    return;
  }
  if (e.key === 'Enter' && !m.hidden && e.target.id === 'askIn' && tag === 'input') { e.preventDefault(); ACT.confirmOk(); return; }
  if (e.key === 'Enter' && !m.hidden && e.target.id === 'scanIn') { e.preventDefault(); ACT.scanTyped(); return; }
  // Mal penceresi: Enter sonraki alana geçer, son alanda kaydeder; Ctrl+Enter her alanda hemen kaydeder
  if (e.key === 'Enter' && !m.hidden && IT && tag === 'input' && !e.isComposing) {
    e.preventDefault();
    if (e.ctrlKey || e.metaKey) { e.target.blur(); saveItem(false); return; }
    var id = e.target.id, list = itemInputs(), i = list.indexOf(e.target);
    if (id === 'f-code') { e.target.blur(); if ($('f-code') !== e.target) { focusField('f-qty'); return; } }   // kod kayıtlıysa alanlar doldu: adede geçilir (el okuyucusu kodun sonuna Enter basar)
    if (spreadDims(e.target)) { focusField('f-qty'); return; }
    if (i >= 0 && i < list.length - 1) focusField(list[i + 1].id); else saveItem(false);
    return;
  }
  if (!m.hidden || tag === 'input' || tag === 'textarea' || tag === 'select' || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === 'ArrowRight' && !$('stNext').disabled) { ACT.stepNext(); e.preventDefault(); }
  else if (e.key === 'ArrowLeft' && !$('stPrev').disabled) { ACT.stepPrev(); e.preventDefault(); }
}

/* ---------- başlangıç ---------- */
// 3B'nin üstünde duran düğmelerin yerleri: ad etiketleri bunların altına girmesin
var CTL = null;
function ctlRects() {
  if (CTL) return CTL;
  var h = $('viewer').getBoundingClientRect();
  CTL = Array.prototype.map.call($('viewer').querySelectorAll('.v-ctl'), function (c) { var r = c.getBoundingClientRect(); return { x: r.left - h.left - 4, y: r.top - h.top - 4, w: r.width + 8, h: r.height + 8 }; }).filter(function (r) { return r.w > 8; });
  return CTL;
}
function initViewer() {
  var v = null;
  try {
    v = Viewer3D.create({
      host: $('viewer'), gl: $('gl'), ov: $('flat'), avoid: ctlRects, onTap: onTap,
      onLabel: function (key) { tapItem(String(key).replace(/^out:/, '')); },
      dragOn: function () { return ST.ui.move && ST.ui.view === 'top' && !ST.plan.busy; }, canDrag: function (id) { var b = blockById(id); if (b && b.rl) toast(REASON.yigin, 5000); return !!b && !b.rl; }, onDrag: onDrag,
      onLost: function () { ST.viewer = null; goFlat(); syncViewer(); }
    });
  } catch (e) { v = null; }
  ST.viewer = v;
  $('flat').hidden = false;
  if (!v) { goFlat(); return; }
  v.setPalette(glPal()); v.setLabels({ names: gor().names, nums: gor().nums });
}
function goFlat() {
  ST.flat = true; ST.ui.move = false;
  $('gl').hidden = true; $('viewSeg').hidden = true; $('resetBtn').hidden = true;
  renderBanner();
}
// Telefonun durum çubuğu ve kurulu pencerenin başlığı sayfayla aynı renkte olsun
function themeColor() {
  var c = getComputedStyle(document.documentElement).getPropertyValue('--panel').trim();
  Array.prototype.forEach.call(document.querySelectorAll('meta[name="theme-color"]'), function (m) { m.setAttribute('content', c); });
}
function onTheme() {
  readPal(); themeColor();
  if (ST.viewer) ST.viewer.setPalette(glPal());
  syncViewer(); renderYuk();
}
function init() {
  try { document.documentElement.setAttribute('lang', 'tr'); } catch (e) {}
  fillIcons(document);
  applyTheme(themePref());   // seçilen görünüm renkler okunmadan önce uygulanır
  readPal(); themeColor();
  Store.init();
  $('namesBtn').setAttribute('aria-pressed', gor().names);
  var d = Store.draft(), manual = null;
  if (d && d.model && Array.isArray(d.model.stops)) { ST.model = fixModel(d.model); manual = d.plan; }
  else ST.model = sampleModel();
  var kayit = Store.get('plans', ST.model.id);
  ST.rev = d && typeof d.rev === 'number' ? d.rev : kayit ? num(kayit.updated) : 0;   // önceki sürümün taslağında rev yoktu
  initViewer();
  if (!(manual && Array.isArray(manual.blocks) && manual.blocks.length && planRestore(manual))) recalc();
  ST.dirty = !ST.model.sample && ST.model.items.length > 0 && !planSaved();   // yenilenen sayfada da kaydedilmemiş değişiklik bilinsin
  renderAll();
  // fotoğraf deposu açılabiliyorsa açık planın fotoğrafları yüklenir; açılamıyorsa fotoğraf düğmeleri gizlenir
  fotoDb().then(fotoRefresh, function () { renderStepCard(); renderOuts(); });
  // Yarım kalan yükleme: "Yüklendi" işaretleri saklanır; ekran da ilk yüklenmemiş adımda açılır.
  (function () {
    var bl = ST.plan.blocks, dn = ST.plan.done || {}, nd = 0, first = null;
    bl.forEach(function (b) { if (dn[b.id]) nd++; else if (!first || b.step < first.step) first = b; });
    if (nd > 0 && first) { goTab('yukleme', true); setStep(first.step); toast('Kaldığınız yerden devam: adım ' + first.step + ' / ' + bl.length, 4200); }
  })();
  // İndirilen dosya bazı açılış yollarında (ör. mesajdan "aç") tarayıcı belleğine yazamaz: kullanıcı kaybolacak planı baştan bilsin.
  if (!window.claude && !Store.canKeep() && !Store.full()) toast('Bu açılışta tarayıcı kayıt tutmuyor: plan sayfa kapanınca silinir. PDF alın ya da Planlar\'dan planı kendinize gönderin.', 9000);

  document.addEventListener('click', onClick);
  document.addEventListener('input', onInput);
  document.addEventListener('change', onInput);
  document.addEventListener('keydown', onKey);
  document.addEventListener('toggle', function (e) {
    var el = e.target, id = el && el.id;
    if (id === 'editFold') ST.ui.editOpen = el.open;
    else if (id === 'infoFold') ST.ui.infoOpen = el.open;
    else if (id === 'itMore' && IT) { IT.more = el.open; itemKeys(); }
    else if (id === 'repMore') REP_OPEN = el.open;
    else if (id && el.getAttribute('data-keep')) { (ST.ui.open = ST.ui.open || {})[id] = el.open; }
  }, true);
  // Bekleyen çizim ve kayıt, sayfa arka plana giderken ya da kapanırken kaybolmasın
  document.addEventListener('visibilitychange', function () { if (document.hidden) { runLater(); halfSave(); } });
  window.addEventListener('pagehide', function () { runLater(); halfSave(); });
  halfRestore();
  kurBasla();
  linkFromHash();
  window.addEventListener('hashchange', linkFromHash);
  Store.onChange(function (dis) {
    if (dis) { if (!(REP && REP.changed)) FIRM = null; planFresh(); }
    if (ST.yerYok) saveDraft();   // yer açılmış olabilir
    renderKayitlar();
    var a = document.activeElement, sd = $('sheet-dorse');
    if (!(a && sd.contains(a) && /input|select/i.test(a.tagName))) renderDorse();
  });
  function resized() { CTL = null; if (ST.viewer) ST.viewer.resize(); else drawFlat(); }
  if (window.ResizeObserver) new ResizeObserver(resized).observe($('viewer')); else window.addEventListener('resize', resized);
  try {
    var mq = window.matchMedia('(prefers-color-scheme: dark)');
    if (mq.addEventListener) mq.addEventListener('change', onTheme); else if (mq.addListener) mq.addListener(onTheme);
    new MutationObserver(onTheme).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  } catch (e) {}
  try { if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (ST.viewer) ST.viewer.fontsReady(); syncViewer(); }); } catch (e) {}
  window.__tir = { ST: ST, E: E, Store: Store, recalc: recalc, renderAll: renderAll, setStep: setStep, reportData: reportData, rep: function () { return REP; }, code: planCode, link: planLink, check: listCheck, sabit: sabitleme };
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();

})();
