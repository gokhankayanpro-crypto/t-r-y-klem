/* ---------- bölümler ---------- */
var TABS = [['mallar', 'Mallar', 'layers'], ['yukleme', 'Yükleme', 'list'], ['sabit', 'Sabitleme', 'kayis'], ['ozet', 'Özet', 'gauge'], ['dorse', 'Dorse', 'truck']];
var WIDE = '(min-width:1040px), (min-width:640px) and (max-height:560px)';
// Geniş ekranda (bilgisayar, yan çevrilmiş telefon) 3B solda, bölümler sağda durur
function isWide() { try { return window.matchMedia(WIDE).matches; } catch (e) { return window.innerWidth >= 1040; } }
function sbadge(stop, order) {
  // renkler durağa göre değilse durak numarası da renksizdir: renk iki ayrı şey anlatmasın
  var c = ((stop && stop.c) || 0) % 8, on = gor().col === 'durak';
  return '<span class="sb"' + (on ? ' style="--sc:var(--s' + (c + 1) + ');--sc-i:var(--s' + (c + 1) + '-i)"' : '') + '>' + order + '</span>';
}
function renderTabs() {
  var bad = (ST.alerts || []).filter(function (a) { return a.lvl === 'bad'; }).length;
  $('app').setAttribute('data-tab', ST.ui.tab);
  $('tabs').innerHTML = TABS.map(function (t) {
    return '<button data-act="tab" data-tab="' + t[0] + '"' + (ST.ui.tab === t[0] ? ' aria-current="true"' : '') + '>' + ic(t[2]) + '<span>' + t[1] + '</span>' +
      (t[0] === 'ozet' && bad ? '<span class="dot" title="Bakılacak sorun">' + bad + '</span>' : '') + '</button>';
  }).join('');
  TABS.forEach(function (t) { $('sheet-' + t[0]).hidden = t[0] !== ST.ui.tab; });
}
// Bölüm değiştirir. Telefonda sayfa, 3B'nin altından yeni bölümün başı görünecek yere gelir.
function goTab(name, calm) {
  if (ST.ui.big) setBig(false);
  if (ST.ui.tab === name) { if (!calm) panelTop(); return; }
  // Telefonda Yükleme bölümünden çıkınca adım süzgeci kalkar (adım düğmeleri orada): 3B yeniden bütün yükü gösterir
  if (ST.ui.tab === 'yukleme' && ST.ui.upTo && !isWide()) { ST.ui.upTo = 0; ST.ui.sel = null; ST.ui.move = false; renderStepUI(); syncViewer(); }
  var ciz = name === 'sabit' || ST.ui.tab === 'sabit';   // sabitleme parçaları kendi bölümünde her yükte çizilir
  sabBirak();
  ST.ui.tab = name;
  if (name === 'yukleme' && ST.ui.focus) { ST.ui.focus = null; renderYuk(); ciz = true; }
  if (name === 'sabit') renderSabit();
  if (ciz) syncViewer();
  renderTabs(); renderLine();
  if (!calm) panelTop();
}

/* ---------- 3B'nin altındaki satır ---------- */
// Tek satırda şu an ne görüldüğü ya da ne eksik olduğu yazar. Listedeki her parçanın 3B'de olup olmadığını da burası denetler.
function lineState() {
  var p = ST.plan, m = ST.model, c = listCheck(), N = p.blocks.length, b = ST.ui.sel && blockById(ST.ui.sel), it, hid;
  function L(cls, icn, t, act, actT, keep) { return { cls: cls, ic: icn, t: t, act: act, actT: actT, keep: keep }; }
  if (p.busy) return L('', 'spin', 'Plan hesaplanıyor…', '', '', true);
  if (ST.ui.move) return L('', 'move', 'Bloğu parmağınızla sürükleyin', 'moveMode', 'Bitti', true);
  if ((it = sabSec())) return L('', '', '<b>' + LANG.tr.al.sabitAd(it.tur, it.n) + '</b>, adım ' + it.step + (it.once ? ' yüklenmeden önce' : ' yüklenince') + (it.x.length ? '. Üstünde kabinden kaç cm olduğu yazıyor' : ''), 'sabAll', 'Hepsi');
  if (ST.ui.upTo) { it = b && itemOf(b.item); return L('', '', '<b>Adım ' + ST.ui.upTo + ' / ' + N + '</b>' + (it ? ' ' + esc(itemName(it)) : ''), 'stepAll', 'Tümünü göster'); }
  if (b) { it = itemOf(b.item); return L('', '', '<b>' + esc(itemName(it)) + '</b>, adım ' + b.step + ', ' + n0(b.n) + ' ' + unitOf(it), 'blockInfo', 'Ayrıntı'); }
  if (ST.ui.focus && (it = itemOf(ST.ui.focus))) {
    var inn = placedOf(it.id), out = 0;
    p.unplaced.forEach(function (u) { if (u.item === it.id) out += u.qty; });
    return L('', '', '<b>' + esc(itemName(it)) + '</b> ' + (inn ? n0(inn) + ' ' + unitOf(it) + ' tırda' : '') + (inn && out ? ', ' : '') + (out ? n0(out) + ' dışarıda' : '') + (!inn && !out ? 'ölçüsü eksik, 3B\'de yok' : ''), 'unfocus', 'Hepsi');
  }
  hid = m.stops.filter(function (s) { return ST.ui.hidden[s.id] && m.items.some(function (x) { return x.stop === s.id; }); });
  if (hid.length) return L('', 'eyeoff', (hid.length === 1 ? '<b>' + esc(stopLabel(hid[0])) + '</b> gizli' : '<b>' + hid.length + ' durak</b> gizli'), 'showAll', 'Göster');
  if (!m.items.length) return L('', 'truck', 'Dorse boş. Eklediğiniz mal burada görünür.');
  if (c.err) return L('bad', 'bad', '3B görünüm listeyle tutmuyor', 'recalc', 'Yeniden diz');
  if (c.miss) return L('warn', 'warn', '<b>' + c.miss + ' malın</b> ölçüsü ya da adedi eksik, 3B\'de yok', 'fixMiss', 'Tamamla');
  if (c.out) return L('bad', 'bad', '<b>' + n0(c.out) + ' parça sığmadı</b>, tırın arkasında duruyor', 'goOzet', 'Çöz');
  return L('ok', 'ok', '<b>' + n0(c.inn) + ' parçanın hepsi tırda</b>, %' + Math.round(ST.an.fill * 100) + ' dolu');
}
function renderLine() {
  var s = lineState(), el = $('line');
  el.className = 'line' + (s.cls ? ' ' + s.cls : '') + (s.keep ? ' keep' : '');
  el.innerHTML = (s.ic === 'spin' ? '<span class="spin"></span>' : s.ic ? ic(s.ic) : '') + '<span class="ln-t">' + s.t + '</span>' + (s.act ? '<button class="btn" data-act="' + s.act + '">' + s.actT + '</button>' : '');
}
function renderBanner() {
  var h = '', nt = ST.plan.note;
  function strip(t, act, actT, cls) { return '<div class="strip' + (cls || '') + '"><span>' + t + '</span><button class="btn sm" data-act="' + act + '">' + actT + '</button></div>'; }
  if (ST.plan.busy) h = '';
  else if (nt && nt.better) h = strip('<b>Baştan dizilirse ' + (nt.better.out ? n0(unplacedTotal() - nt.better.out) + ' parça daha' : 'hepsi') + ' sığıyor.</b> Elle yaptığınız düzen gider.', 'recalc', 'Baştan diz');
  else if (ST.plan.manual) h = strip('<b>Düzeni elle değiştirdiniz.</b> Yeni mallar boş yerlere eklenir, düzen bozulmaz.', 'recalc', 'Baştan diz');
  else if (ST.model.sample) h = strip('<b>Örnek yük.</b> Mallar ve sayılar uydurmadır.', 'newPlan', 'Kendi yükümü gir', ' ornek');
  if (ST.yerYok) h = strip('<b>Tarayıcının kayıt yeri doldu.</b> Son değişiklikler saklanmıyor, sayfa kapanınca kaybolur. Eski planları dosyaya taşıyıp yer açın.', 'archive', 'Yer aç') + h;
  if (ST.flat) h = '<div class="strip"><span>Bu cihazda 3 boyutlu görünüm açılamadı. Üstten ve yandan çizim gösteriliyor.</span></div>' + h;
  $('banner').innerHTML = h;
}

/* ---------- adım adım yükleme ---------- */
function curStep() { var b = ST.ui.sel && blockById(ST.ui.sel); return ST.ui.upTo || (b ? b.step : 0); }
function renderStepper() {
  var N = ST.plan.blocks.length, k = curStep(), r = $('stRange');
  $('stepper').hidden = N === 0;
  r.max = Math.max(1, N); r.value = ST.ui.upTo || N;
  $('stLab').textContent = k ? 'Adım ' + k + ' / ' + N : N + ' adım, bütün yük';
  $('stPrev').disabled = k === 1; $('stNext').disabled = ST.ui.upTo ? ST.ui.upTo >= N : (k >= N && k > 0);
  $('stAll').hidden = !ST.ui.upTo && !ST.ui.sel;
}
// Bloktan ayrılacak miktar: kapı tarafındaki sıralar × sağ taraftan × üst katlar
function cutOf(b) {
  var c = ST.ui.cut;
  // başta bir sıra seçilidir; blok tek sıraysa bir dizi, tek diziyse bir kat (hiçbir zaman bloğun tamamı değil)
  if (!c || c.id !== b.id) c = ST.ui.cut = { id: b.id, a: 1, b: b.nx > 1 ? b.ny : 1, c: b.nx > 1 || b.ny > 1 ? b.nz : 1 };
  c.a = Math.max(1, Math.min(b.nx, c.a)); c.b = Math.max(1, Math.min(b.ny, c.b)); c.c = Math.max(1, Math.min(b.nz, c.c));
  return c;
}
function cutStepper(k, label, v, max) {
  return '<div class="fld"><span class="lb">' + label + '</span><div class="cnt"><button type="button" data-act="cutStep" data-k="' + k + '" data-d="-1" aria-label="' + label + ' azalt"' + (v <= 1 ? ' disabled' : '') + '>−</button><b>' + v +
    '</b><button type="button" data-act="cutStep" data-k="' + k + '" data-d="1" aria-label="' + label + ' artır"' + (v >= max ? ' disabled' : '') + '>+</button></div><div class="hint">en çok ' + max + '</div></div>';
}
function cutHtml(b, it) {
  if (b.n < 2) return '';
  var c = cutOf(b), all = c.a === b.nx && c.b === b.ny && c.c === b.nz;
  return '<span class="h-sub">Bir kısmını ayır</span><div class="cutg">' + cutStepper('a', 'Sıra', c.a, b.nx) + cutStepper('b', 'Yan yana', c.b, b.ny) + cutStepper('c', 'Kat', c.c, b.nz) + '</div>' +
    '<div class="calc"><b>' + n0(c.a * c.b * c.c) + ' ' + unitOf(it) + '</b> ayrılır. Kapı tarafından, sağdan ve üstten alınır; ayrılan parça ayrı bir adım olur, tek başına taşınabilir.</div>' +
    '<button class="btn wide" data-act="cut"' + (all ? ' disabled' : '') + '>Ayır</button>';
}
function stepFacts(b, it) {
  var k = konum(b), alt = altinda(b), f = [['Diziliş', dizilis(b)], ['Duruş', durus(b, it) + ', ' + durusOlcu(b)], ['Yeri', k.x + ', ' + k.y + ', ' + k.z]], lp = lashPlan(), lb = lp.on ? lp.by[b.id] : null, warn = [];
  if (ST.model.truck.side) f.push(['Yükleme', dirText(loadDirs(b))]);
  if (alt) f.push(['Altında', esc(alt)]);
  if (lb && lb.up) { var base = blockById(lb.up); f.push(['Bağlama', 'Altındaki adım ' + (base ? base.step : '?') + ' ile birlikte bağlanır']); }
  else if (lb && lb.n > 0) f.push(['Bağlama', 'yaklaşık ' + lb.n + ' kayış, ' + lb.dirs.map(function (d) { return LANG.tr.lashDirs[d]; }).join(', ') + ' kaymaya karşı' + (lb.tip ? '; devrilmeye karşı da bağlayın' : '')]);
  else if (lb) f.push(['Bağlama', (lb.open ? 'Sürtünme yeterli görünüyor' : 'Önü, arkası ve yanları dayalı') + ', kaymaya karşı kayış gerekmiyor (tahmini)' + (lb.tip ? '; devrilmeye karşı bağlayın' : '')]);
  if (sabitAdim(b.step, true)) f.push(['Yüklemeden önce', sabitAdim(b.step, true)]);
  if (sabitAdim(b.step, false)) f.push(['Yükleyince', sabitAdim(b.step, false)]);
  if (it && it.shape === 'silindir') warn.push('Yuvarlak mal: altına kama ya da takoz koyun');
  if (it && it.kind === 'ozel') warn.push('Özel yük: ayrıca sabitleyin, üstüne mal konmaz');
  else if (it && it.ustYok) warn.push('Üstüne mal konmaz');
  if (it && num(it.ustKg) > 0) warn.push('Bir parçanın üstüne en fazla ' + n0(num(it.ustKg)) + ' kg');
  if (it && (it.adrCls || it.adrUn)) warn.push('Tehlikeli madde' + (it.adrUn ? ' UN ' + esc(it.adrUn) : '') + (it.adrCls ? ', sınıf ' + esc(it.adrCls) : ''));
  if (warn.length) f.push(['Dikkat', '<b>' + warn.join('<br>') + '</b>']);
  if (it && it.note) f.push(['Not', esc(it.note)]);
  return '<dl class="sc-facts">' + f.map(function (r) { return '<dt>' + r[0] + '</dt><dd>' + r[1] + '</dd>'; }).join('') + '</dl>';
}
function renderStepCard() {
  var el = $('stepCard'), b = ST.ui.sel && blockById(ST.ui.sel), N = ST.plan.blocks.length;
  if (!N) { el.innerHTML = '<div class="empty-st"><b>Yüklenecek mal yok</b><p>Malları ekleyince yükleme sırası burada adım adım çıkar.</p><button class="btn primary" data-act="addItemNew">' + ic('plus') + 'Mal ekle</button></div>'; return; }
  if (!b) {
    var dc = doneCount(), next = null;
    ST.plan.blocks.forEach(function (q) { if (!ST.plan.done[q.id] && (!next || q.step < next.step)) next = q; });
    el.innerHTML = '<div class="stack"><p class="help">Mallar kabinden kapıya doğru bu sırayla yüklenir. Bir adımı açınca 3B o ana kadar yüklenenleri gösterir.</p>' +
      (next ? '<button class="btn primary wide" data-act="gotoStep" data-step="' + next.step + '">' + (dc ? 'Kaldığın yerden sürdür: adım ' + next.step : 'Yüklemeye başla') + '</button>' : '<p><b>Bütün adımlar yüklendi.</b></p>') + '</div>';
    return;
  }
  var it = itemOf(b.item), st = it && stopOf(it.stop), mv = ST.ui.move, dn = !!ST.plan.done[b.id], ids = itemIds(it).map(esc).join(', ');
  var nF = FOTO.list.filter(function (p) { return p.step === b.step && p.item === b.item; }).length;
  var foto = FOTO.ok === false ? '' : '<div class="row"><button class="btn sm" data-act="fotoAdd" data-id="' + b.id + '">' + ic('camera') + 'Fotoğraf ekle</button>' + (nF ? '<button class="btn sm ghost" data-act="fotoOpen">Bu adımın ' + nF + ' fotoğrafı</button>' : '') + '</div>';
  el.innerHTML = '<div class="sc-top"><span class="no">' + b.step + '</span><div class="sc-name">' + esc(itemName(it)) + '<small>' + (ids ? ids + '<br>' : '') + esc(itemSpec(it)) + '</small></div></div>' +
    '<div class="sc-big">' + n0(b.n) + ' <small>' + unitOf(it) + ', ' + m3(blockVol(b)) + ' m³' + (blockKg(b) > 0 ? ', ' + n0(blockKg(b)) + ' kg' : '') + '</small></div>' +
    '<div class="sc-to">' + sbadge(st, stopOrder(it && it.stop)) + '<span>' + esc(stopLabel(st)) + (st && st.code ? ' ' + esc(st.code) : '') + '</span></div>' + stepFacts(b, it) +
    '<div class="sc-acts"><button class="btn wide ' + (dn ? 'done' : 'primary') + '" data-act="done" aria-pressed="' + dn + '">' + ic('check') + (dn ? 'Yüklendi, işareti kaldır' : 'Yüklendi') + '</button>' + foto + '</div>' +
    (b.rl ? '<p class="help">Rolikler yığın hâlinde kendiliğinden oturur, elle taşınmaz. Altındaki ya da yanındaki kutuyu, paleti, demiri taşırsanız rolikler yeniden dizilir.</p>' :
    '<details class="fold" id="editFold"' + (ST.ui.editOpen ? ' open' : '') + '><summary>' + ic('right') + 'Yerini elle değiştir</summary><div class="fold-b">' +
    '<button class="btn wide' + (mv ? ' primary' : '') + '" data-act="moveMode" aria-pressed="' + mv + '">' + ic('move') + (mv ? 'Taşımayı bitir' : 'Parmakla sürükle') + '</button><div class="tools">' +
    '<button class="btn" data-act="slide" data-d="-1,0">Kabine yasla</button><button class="btn" data-act="slide" data-d="1,0">Kapıya yasla</button>' +
    '<button class="btn" data-act="slide" data-d="0,-1">Sola yasla</button><button class="btn" data-act="slide" data-d="0,1">Sağa yasla</button>' +
    '<button class="btn" data-act="rotate">' + ic('rotate') + '90° çevir</button><button class="btn" data-act="undo"' + (ST.hist.length ? '' : ' disabled') + '>' + ic('reset') + 'Geri al</button></div>' +
    '<p class="help">Üstündeki mallar blokla birlikte taşınır. Dolu bir yere bırakırsanız program oradakileri çıkarıp boş yerlere dizmeyi önerir.</p>' + cutHtml(b, it) + '</div></details>');
}

/* ---------- özet satırları ---------- */
function kpi(l, v, s, pct, cls) {
  return '<div class="kpi"><div><span class="k-l">' + l + '</span><span class="k-v">' + v + '</span><span class="k-s' + (cls ? ' ' + cls : '') + '">' + s + '</span></div>' +
    (pct === null ? '' : '<div class="meter' + (cls === 'b' ? ' bad' : '') + '"><i style="width:' + Math.max(0, Math.min(100, pct)).toFixed(1) + '%"></i></div>') + '</div>';
}
function renderKpis() {
  var an = ST.an, T = truckIn(ST.model), c = listCheck(), used = an.usedLen + T.offX, lim = an.payloadMax !== null && an.payloadMax > 0, over = lim && an.kg > an.payloadMax + 0.5;
  $('kpis').innerHTML =
    kpi('Parça', n0(c.inn) + ' <small>/ ' + n0(c.list) + '</small>', c.out ? n0(c.out) + ' sığmadı' : c.list ? 'hepsi tırda' : '', c.list ? c.inn / c.list * 100 : 0, c.out ? 'b' : '') +
    kpi('Hacim', m3(an.vol) + ' <small>/ ' + m3(an.truckVol) + ' m³</small>', '%' + Math.round(an.fill * 100) + ' dolu', an.fill * 100) +
    // boy ön duvardan ölçülür (ön pay dahil); arkadaki boşluk kapıya kadar
    kpi('Boy', mt(used) + ' <small>/ ' + mt(T.L0) + ' m</small>', mt(Math.max(0, T.L0 - used)) + ' m boş', used / T.L0 * 100) +
    kpi('Ağırlık', n0(an.kg) + ' <small>' + (lim ? '/ ' + n0(an.payloadMax) + ' ' : '') + 'kg</small>', over ? n0(an.kg - an.payloadMax) + ' kg fazla' : lim ? n0(an.payloadMax - an.kg) + ' kg daha' : 'limit girilmedi', lim ? an.kg / an.payloadMax * 100 : null, over ? 'b' : '');
}
function renderOuts() {
  $('outs').innerHTML = '<div class="outs"><button class="btn" data-act="report">' + ic('doc') + 'Rapor, PDF</button><button class="btn" data-act="repXlsx">' + ic('table') + 'Excel dosyası</button>' +
    '<button class="btn" data-act="copyCode">' + ic('copy') + 'Plan kodunu kopyala</button>' + (FOTO.ok === false ? '' : '<button class="btn" data-act="fotoOpen">' + ic('camera') + 'Fotoğraflar' + (FOTO.list.length ? ' (' + FOTO.list.length + ')' : '') + '</button>') + '</div>';
}

/* ---------- 3B'de ne görünsün penceresi ---------- */
function gorHtml() {
  var g = gor();
  function chip(k, on, t) { return chipBtn('gorF', 'data-k="' + k + '"', on, t); }
  return '<div class="fld"><span class="lb">Etikette yazsın</span><div class="chips">' + chip('name', g.f.name, 'Mal adı') + chip('code', g.f.code, 'Kod') + chip('firm', g.f.firm, 'Firma') + chip('qty', g.f.qty, 'Adet') + '</div>' +
    '<div class="hint">Yer darsa önce ad yazılır. Yaklaştırdıkça kod ve firma da görünür.</div></div>' +
    '<div class="fld"><span class="lb">Adım numarası</span><div class="chips">' + chip('nums', g.nums, 'Kutuda adım numarası yazsın') + '</div></div>' +
    '<div class="fld"><span class="lb">Sabitleme</span><div class="chips">' + chip('sab', g.sab, 'Direk, gırgır, ştanga ve takoz görünsün') + '</div></div>' +
    '<div class="fld"><span class="lb">Renkler neye göre</span><div class="seg full" role="group" aria-label="Renkler neye göre">' +
    [['durak', 'Durak'], ['firma', 'Firma'], ['mal', 'Mal']].map(function (o) { return '<button type="button" data-act="gorCol" data-k="' + o[0] + '" aria-pressed="' + (g.col === o[0]) + '">' + o[1] + '</button>'; }).join('') +
    '</div><div class="hint">Listede ve 3B\'de aynı renk kullanılır. Rapor her zaman durağa göre renklenir.</div></div>';
}
function openGor() { openModal(dlg('Etiketler ve renkler', gorHtml(), '<button class="btn primary" data-act="closeModal">Tamam</button>'), { light: true, kind: 'gor' }); }
function setBig(on) {
  ST.ui.big = !!on;
  $('app').classList.toggle('big', ST.ui.big);
  var b = $('bigBtn'); b.setAttribute('aria-pressed', ST.ui.big); b.innerHTML = ic(ST.ui.big ? 'shrink' : 'expand');
  b.title = ST.ui.big ? 'Küçült' : 'Görünümü büyüt'; b.setAttribute('aria-label', b.title);
  if (ST.viewer) { ST.viewer.resize(); ST.viewer.setView(ST.ui.view, false); } else drawFlat();
}
