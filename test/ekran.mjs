/* Ekran denetimi: sayfayı gerçek tarayıcıda açar, düğmelere basar ve her adımda "listede ne varsa 3B'de o var mı" diye bakar.
   Kullanım: node derle.mjs && node test/ekran.mjs [senaryo …]      (Playwright ve Chromium gerekir)
   Sayım, ekran kartına gönderilen bloklardan yapılır (viewer.drawn); çakışma, taşma ve boşluk ayrıca denetle.cjs ile baştan ölçülür. */
import { createRequire } from 'node:module';
import http from 'node:http';
import { readFileSync, writeFileSync, existsSync, statSync, mkdirSync } from 'node:fs';
import { dirname, join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
let pw; try { pw = require('playwright'); } catch (e) { pw = createRequire('/')('playwright'); }
const { check, sabitDenet, dorse, koseler, dokme, DENEME } = require('./denetle.cjs');
const kok = join(dirname(fileURLToPath(import.meta.url)), '..'), CEK = process.env.EKRAN_RESIM || '';
if (CEK) mkdirSync(CEK, { recursive: true });

const TIP = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.wasm': 'application/wasm', '.webmanifest': 'application/manifest+json', '.png': 'image/png' };
// swEk: sw.js'in sonuna eklenecek yazı (yeni sürüm yayınlanmış gibi denemek için)
async function sunucuAc() {
  const o = { swEk: '' }, s = http.createServer((q, r) => {
    let y = decodeURIComponent(q.url.split('?')[0]); if (y.endsWith('/')) y += 'index.html';
    const f = join(kok, normalize(y));
    if (!f.startsWith(kok) || !existsSync(f) || statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
    r.writeHead(200, { 'content-type': TIP[extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' }); r.end(y === '/sw.js' ? readFileSync(f, 'utf8') + o.swEk : readFileSync(f));
  });
  await new Promise((ok) => s.listen(0, '127.0.0.1', ok));
  o.adres = 'http://127.0.0.1:' + s.address().port + '/'; o.kapat = () => new Promise((ok) => { s.close(ok); s.closeAllConnections(); });
  return o;
}
const anaSunucu = await sunucuAc(), ADRES = anaSunucu.adres;
const tarayici = await pw.chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
const TEL = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'tr-TR', serviceWorkers: 'block' }, PC = { viewport: { width: 1440, height: 900 }, locale: 'tr-TR', serviceWorkers: 'block' };

class Ekran {
  constructor(ad) { this.ad = ad; this.hata = []; this.n = 0; }
  async ac(cihaz = TEL, bellek, webglYok, adres = ADRES) {
    if (this.c) await this.c.close();
    this.c = await tarayici.newContext({ ...cihaz, acceptDownloads: true });
    this.c.setDefaultTimeout(12000);
    if (webglYok) await this.c.addInitScript(() => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, ...a) { return /webgl/.test(t) ? null : g.call(this, t, ...a); }; });
    if (bellek) await this.c.addInitScript((m) => { if (!localStorage.getItem('test.kuruldu')) { localStorage.setItem('test.kuruldu', '1'); for (const k in m) localStorage.setItem(k, m[k]); } }, bellek);
    this.p = await this.pencere(adres);
  }
  // Aynı tarayıcıda bir pencere daha: kayıtlar ortaktır
  async pencere(adres = ADRES) {
    const p = await this.c.newPage();
    p.on('pageerror', (e) => this.hata.push('sayfa hatası: ' + (e.stack || e)));
    p.on('console', (m) => { if (m.type() === 'error') this.hata.push('konsol: ' + m.text()); });
    await p.goto(adres, { waitUntil: 'load' });
    await p.waitForFunction(() => window.__tir && window.__tir.ST.plan);
    return p;
  }
  ol(kosul, ne) { this.n++; if (!kosul) this.hata.push(ne); }
  bas(s) { return this.p.locator(s).first().click(); }
  // sayfadaki düğmeye kaydırmadan, doğrudan basar (görünürlüğü ayrıca denetlenen düğmeler için)
  bas0(s) { return this.p.evaluate((q) => { const e = document.querySelector(q); if (!e) throw new Error('yok: ' + q); e.click(); }, s); }
  yaz(s, v) { return this.p.fill(s, String(v)); }
  kat(id) { return this.p.evaluate((i) => { document.getElementById(i).open = true; }, id); }
  async bekleHesap() { await this.p.waitForFunction(() => !window.__tir.ST.plan.busy, null, { timeout: 30000 }); }
  async resim(ad) { if (CEK) await this.p.screenshot({ path: join(CEK, this.ad + '-' + ad + '.png') }); }
  // Örnek yüklerden birini (denetle.cjs, DENEME) açık plana koyar
  async yukle(ad) {
    await this.p.evaluate(([D, ad]) => {
      const M = window.__tir.ST.model, bos = { code: '', name: '', firm: '', note: '', adrUn: '', adrCls: '' }; M.name = ad; M.sample = false; Object.keys(M.truck).forEach((k) => { if (D.truck[k] !== undefined) M.truck[k] = D.truck[k]; });
      M.stops = D.stops.map((s, i) => ({ code: '', c: i, ...s })); M.items = D.items.map((x) => ({ ...bos, ...x })); M.rules = { ...D.rules }; window.__tir.recalc(); window.__tir.renderAll();
    }, [JSON.parse(JSON.stringify(DENEME[ad])), ad]);
    await this.bekleHesap();
  }
  async mal(o, ek = {}) {
    if (ek.durak !== undefined) await this.p.evaluate((i) => { const s = window.__tir.ST.model.stops[i]; document.querySelector('[data-act="addItem"][data-stop="' + s.id + '"]').click(); }, ek.durak);
    else if (!ek.acik) await this.bas0('[data-act="addItemNew"]');
    if (o.tur) await this.bas('[data-act="itKind"][data-k="' + o.tur + '"]');
    if (o.sekil) await this.bas('[data-act="itShape"][data-k="' + o.sekil + '"]');
    for (const [k, v] of Object.entries({ code: o.kod, name: o.ad, firm: o.firma, l: o.l, w: o.w, h: o.h, qty: o.adet, kg: o.kg, pay: o.pay, cik: o.cik })) if (v !== undefined) await this.yaz('#f-' + k, v);
    if (o.yeniDurak !== undefined) { await this.yaz('#f-nsn', o.yeniDurak); }
    if (!ek.birak) { await this.bas('[data-act="' + (ek.tekrar ? 'itSaveMore' : 'itSave') + '"]'); await this.bekleHesap(); }
  }
  // Listedeki her mal, adedi, ölçüsü, rengi ve adım numarasıyla 3B'de mi?
  async bir(nerede, o = {}) {
    await this.bekleHesap();
    const d = await this.p.evaluate(() => {
      const { ST, check } = window.__tir, el = {};
      document.querySelectorAll('#sheet-mallar .good').forEach((g) => { const b = g.querySelector('.sw'), id = b.getAttribute('data-id'); el[id] = { renk: b.style.getPropertyValue('--c').trim(), no: (b.querySelector('.no') || {}).textContent || '', q: g.querySelector('.g-q b').textContent }; });
      return { model: JSON.parse(JSON.stringify(ST.model)), plan: JSON.parse(JSON.stringify(ST.plan)), cizim: ST.viewer.drawn(), gizli: Object.keys(ST.ui.hidden), upTo: ST.ui.upTo, ozet: check(), liste: el, serit: document.getElementById('line').innerText, sab: JSON.parse(JSON.stringify(window.__tir.sabit())) };
    });
    const yaz = (s) => this.hata.push(nerede + ': ' + s), hex = (c) => '#' + c.map((v) => ('0' + Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16)).slice(-2)).join('');
    this.n++;
    if (d.ozet.err) yaz('program listeyle 3B\'yi tutmuyor görüyor ' + JSON.stringify(d.ozet));
    const kose = koseler(d.cizim.blocks);
    if (d.cizim.verts !== kose) yaz('ekran kartında ' + d.cizim.verts + ' köşe var, ' + d.cizim.blocks.length + ' blok için ' + kose + ' olmalı');
    for (const it of d.model.items) {
      if (d.gizli.includes(it.stop)) continue;
      const tam = it.l > 0 && it.w > 0 && it.h > 0 && it.qty >= 1, B = d.cizim.blocks.filter((b) => String(b.key).replace('out:', '') === it.id);
      const n = B.reduce((a, b) => a + b.n, 0), L = d.liste[it.id];
      if (!L) { yaz('listede satırı yok: ' + it.name); continue; }
      if (L.q.replace(/\D/g, '') !== String(Math.floor(it.qty))) yaz(it.name + ' adedi listede yanlış: ' + L.q);
      if (!tam) { if (n) yaz(it.name + ' ölçüsüz ama çizilmiş'); continue; }
      if (!d.upTo && n !== Math.floor(it.qty)) yaz(it.name + ': listede ' + it.qty + ', 3B\'de ' + n);
      const p = Math.max(0, it.pay || 0), m = [it.l + p, it.w + p, it.h + p].sort((a, b) => a - b);
      for (const b of B) {
        if ((b.rnd !== null) !== (it.shape === 'silindir' || dokme(it)) || !!b.rl !== dokme(it) || (b.rl && b.rl.length !== 2 * b.n) || (b.tur || '') !== (dokme(it) ? (it.shape === 'paket' ? 'paket' : 'rolik') : it.kind === 'rolik' ? 'paletli' : it.kind === 'cuval' ? 'cuval' : '')) yaz(it.name + ' yanlış şekilde çizilmiş');
        const u = (b.rl ? [b.dx, b.D, b.D] : [b.dx / b.nx, b.dy / b.ny, b.dz / b.nz]).sort((a, c) => a - c), tol = d.model.truck.tol || 0;
        if (m.some((v, i) => u[i] > v + 0.05 || u[i] < v - tol - 0.05)) yaz(it.name + ' parça ölçüsü farklı: ' + u.map((x) => x.toFixed(1)) + ' / ' + m);
        if (hex(b.col) !== L.renk) yaz(it.name + ' rengi listede ' + L.renk + ', 3B\'de ' + hex(b.col));
      }
      const ad = B.filter((b) => !b.out).map((b) => b.label).sort((a, b) => a - b);
      if (ad.length && !d.upTo) { const w = ad.length === 1 ? String(ad[0]) : ad[0] + (ad[ad.length - 1] - ad[0] + 1 === ad.length ? '–' : '…') + ad[ad.length - 1]; if (L.no !== w) yaz(it.name + ' adım no listede "' + L.no + '", 3B\'de "' + w + '"'); }
    }
    const t = dorse(d.model.truck);
    check({ truck: t, stops: d.model.stops, items: d.model.items }, d.plan.blocks, d.plan.unplaced, { order: o.sira === undefined ? !d.plan.manual : o.sira, turned: d.plan.manual, done: d.plan.done, fresh: {} }).forEach((e) => yaz(e));
    if (d.sab) sabitDenet({ truck: t, stops: d.model.stops, items: d.model.items }, d.plan.blocks, d.sab, d.plan.done).forEach((e) => yaz('sabitleme: ' + e));
    if (o.serit && !o.serit.test(d.serit)) yaz('3B altındaki satır beklenen gibi değil: "' + d.serit + '"');
    await this.resim(nerede.replace(/[^a-z0-9ğüşıöç]+/gi, '-'));
    return d;
  }
}
const YENI = { kod: 'YNI-1', ad: 'Yeni mal', firma: 'Deneme AŞ', l: 50, w: 40, h: 40, adet: 20, kg: 8 };

const SENARYO = {
  async ornek(e) { await e.ac(); await e.bir('örnek açılış', { serit: /546 parçanın hepsi tırda/ }); await e.ac(PC); await e.bir('örnek açılış pc'); },

  async ekleme(e) {
    await e.ac(); await e.mal(YENI, { durak: 0 }); await e.bir('düz ekleme', { serit: /566/ });
    await e.ac(); await e.bas('[data-tab="yukleme"]'); await e.p.evaluate(() => { __tir.setStep(1); }); await e.bas('[data-act="done"]'); await e.bas('[data-tab="mallar"]');
    await e.mal(YENI, { durak: 0 }); const d = await e.bir('yüklemeye başladıktan sonra ekleme', { sira: false }); e.ol(d.plan.done.b1 === 1, 'yüklendi işareti kayboldu');
    await e.ac(); await e.p.evaluate(() => { __tir.setStep(8); document.querySelector('[data-act="slide"][data-d="1,0"]').click(); __tir.setStep(0); }); await e.mal(YENI, { durak: 0 }); await e.bir('elle kaydırdıktan sonra ekleme', { sira: false });
    await e.ac(); await e.bas('[data-act="toggleStop"]'); await e.mal(YENI, { durak: 0 }); const g = await e.bir('gizli durağa ekleme'); e.ol(!g.gizli.length, 'mal gizli durağa eklendi, durak açılmadı');
    await e.ac(); await e.p.evaluate(() => __tir.setStep(3)); await e.mal(YENI, { durak: 0 }); const k = await e.bir('adım süzgeci açıkken ekleme'); e.ol(!k.upTo, 'adım süzgeci kalkmadı');
    await e.ac(); await e.mal({ ...YENI, adet: 3000 }, { durak: 0 }); const c = await e.bir('sığmayacak kadar çok mal', { serit: /sığmadı|dışarıda/ }); e.ol(c.cizim.blocks.some((b) => b.out), 'sığmayan mal 3B\'de yok');
  },

  async bosPlan(e) {
    await e.ac(); await e.bas('[data-act="addItemNew"]'); await e.bas('[data-act="sampleNew"]');
    await e.mal({ kod: 'KZK-9', ad: 'Kazak', firma: 'Birinci Tekstil', l: 60, w: 40, h: 40, adet: 120, kg: 12, yeniDurak: 'Almanya' }, { acik: true, tekrar: true });
    e.ol(await e.p.inputValue('#f-firm') === 'Birinci Tekstil', 'sıradaki malda firma dolu gelmedi');
    await e.mal({ tur: 'palet', kod: 'PLT-1', ad: 'Halı', l: 120, w: 80, h: 150, adet: 6, kg: 300 }, { acik: true, tekrar: true });
    await e.mal({ tur: 'diger', sekil: 'uzun', ad: 'Profil demir', l: 600, w: 20, h: 20, adet: 6, kg: 80 }, { acik: true, tekrar: true });
    await e.mal({ tur: 'diger', sekil: 'silindir', ad: 'Kumaş topu', l: 150, w: 35, adet: 14, kg: 22 }, { acik: true, tekrar: true });
    await e.mal({ tur: 'ozel', ad: 'Makine', l: 220, w: 150, h: 170, adet: 1, kg: 2100 }, { acik: true });
    const d = await e.bir('boş plana beş tür mal'); e.ol(d.model.items.length === 5, 'mal sayısı ' + d.model.items.length); e.ol(d.model.stops.length === 1 && d.model.stops[0].name === 'Almanya', 'durak yanlış');
    e.ol(!d.model.sample, 'örnek işareti kaldı');
    await e.p.reload(); await e.p.waitForFunction(() => window.__tir); const r = await e.bir('sayfa yenilenince'); e.ol(JSON.stringify(r.plan.blocks) === JSON.stringify(d.plan.blocks), 'yenileyince düzen değişti');
  },

  async duzenleme(e) {
    await e.ac(); const duz = async (i, alan) => { await e.p.evaluate((k) => document.querySelector('.g-main[data-id="' + __tir.ST.model.items[k].id + '"]').click(), i); for (const k in alan) await e.yaz('#f-' + k, alan[k]); await e.bas('[data-act="itSave"]'); await e.bekleHesap(); };
    await duz(0, { qty: 100 }); await e.bir('adet azaldı');
    const once = await e.bir('ad değişmeden önce'); await duz(1, { name: 'Banyo havlusu', firm: 'Başka Firma' }); const son = await e.bir('yalnız ad ve firma değişti'); e.ol(JSON.stringify(once.plan.blocks) === JSON.stringify(son.plan.blocks), 'ad değişince düzen bozuldu');
    await duz(2, { l: '70x50x45' }); const u = await e.bir('üç ölçü tek alana'); e.ol(u.model.items[2].l === 70 && u.model.items[2].w === 50 && u.model.items[2].h === 45, '"70x50x45" bölünmedi: ' + [u.model.items[2].l, u.model.items[2].w, u.model.items[2].h]);
    await duz(3, { pay: 2 }); await e.bir('şişme payı');
    await e.p.evaluate(() => document.querySelector('.g-main[data-id="' + __tir.ST.model.items[1].id + '"]').click()); await e.bas('[data-act="itDel"]'); const s = await e.bir('silindi'); e.ol(s.model.items.length === 4, 'silinmedi');
    await e.bas('#toast button'); const g = await e.bir('silme geri alındı'); e.ol(g.model.items.length === 5 && g.model.items[1].name === 'Banyo havlusu', 'geri alınmadı');
    // yükleme başlamışken adet azaltma, silme ve ölçü değiştirme
    await e.ac(); await e.p.evaluate(() => { __tir.setStep(1); document.querySelector('[data-act="done"]').click(); document.querySelector('[data-act="done"]').click(); });
    await duz(0, { qty: 90 }); const a = await e.bir('yükleme başlamışken adet 252 → 90', { sira: false }); e.ol(Object.keys(a.plan.done).length === 2, 'yüklendi işaretleri değişti');
    await duz(4, { h: 150 }); await e.bir('yükleme başlamışken ölçü değişti', { sira: false });
    await e.p.evaluate(() => document.querySelector('.g-main[data-id="' + __tir.ST.model.items[2].id + '"]').click()); await e.bas('[data-act="itDel"]'); await e.bir('yükleme başlamışken silindi', { sira: false });
  },

  async durak(e) {
    await e.ac(); await e.bas('[data-act="stopEdit"]'); await e.bas('[data-act="stopDown"]'); await e.bekleHesap(); await e.bas('.dlg-f [data-act="closeModal"]'); const d = await e.bir('durak sırası değişti'); e.ol(d.model.stops[1].name === 'Belgrad', 'sıra değişmedi');
    await e.bas0('[data-act="addStop"]'); await e.p.fill('.dlg input[data-f="stopName"]', 'Paris'); await e.bas('.dlg-f [data-act="closeModal"]'); await e.mal(YENI, { durak: 3 }); const y = await e.bir('yeni durağa mal'); e.ol(y.model.stops[3].name === 'Paris', 'durak adı yazılmadı: ' + y.model.stops[3].name);
    await e.p.evaluate(() => document.querySelectorAll('.stop .ib[data-act="stopEdit"]')[0].click()); await e.bas('[data-act="stopDel"]'); await e.bas('[data-act="confirmOk"]'); const s = await e.bir('durak silindi'); e.ol(s.model.stops.length === 3, 'silinmedi');
    await e.bas('#toast button'); const g = await e.bir('durak geri geldi'); e.ol(g.model.stops.length === 4, 'geri gelmedi');
    await e.p.evaluate(() => document.querySelectorAll('[data-act="toggleStop"]')[1].click()); const h = await e.bir('durak gizli', { serit: /gizli/ }); const gizli = h.model.items.filter((i) => i.stop === h.gizli[0]).map((i) => i.id); e.ol(!h.cizim.blocks.some((b) => gizli.includes(b.key)), 'gizlenen durağın malı çiziliyor');
    await e.bas('#line button'); const w = await e.bir('hepsi yeniden göründü'); e.ol(!w.gizli.length, 'gizli kaldı');
  },

  async yukleme(e) {
    await e.ac(); await e.bas('[data-tab="yukleme"]'); await e.bas('#sheet-yukleme .btn.primary'); let d = await e.bir('yükleme başladı'); e.ol(d.upTo === 1 && d.cizim.blocks.length === 1, 'ilk adım tek görünmeli: ' + d.cizim.blocks.length);
    for (let i = 0; i < 3; i++) await e.bas('[data-act="done"]'); d = await e.bir('üç adım yüklendi'); e.ol(Object.keys(d.plan.done).length === 3 && d.upTo === 4, 'adım ilerlemedi ' + d.upTo);
    await e.p.reload(); await e.p.waitForFunction(() => window.__tir); d = await e.bir('yarım yükleme geri geldi'); e.ol(d.upTo === 4 && Object.keys(d.plan.done).length === 3, 'kaldığı yerden açılmadı ' + d.upTo);
    e.ol(await e.p.locator('#sheet-yukleme').isVisible(), 'Yükleme bölümü açık değil');
    await e.bas('[data-tab="mallar"]'); await e.mal({ ...YENI, adet: 40 }, { durak: 2 }); d = await e.bir('yarıda mal geldi', { sira: false }); e.ol(Object.keys(d.plan.done).length === 3, 'işaretler bozuldu');
    const yer = {}; d.plan.blocks.forEach((b) => { if (d.plan.done[b.id]) yer[b.id] = [b.x, b.y, b.z].join(); }); await e.mal({ ...YENI, kod: '', ad: 'Bir mal daha', adet: 300, l: 30, w: 30, h: 30 }, { durak: 0 }); d = await e.bir('yarıda ikinci mal', { sira: false });
    d.plan.blocks.forEach((b) => { if (yer[b.id]) e.ol(yer[b.id] === [b.x, b.y, b.z].join(), 'yüklenmiş blok yerinden oynadı ' + b.id); });
  },

  async elle(e) {
    await e.ac(PC); await e.bas('[data-tab="yukleme"]');
    const son = await e.p.evaluate(() => __tir.ST.plan.blocks.length); await e.p.evaluate((k) => __tir.setStep(k), son);
    await e.p.evaluate(() => { const d = document.querySelector('#editFold'); if (d) d.open = true; });
    const once = await e.bir('elle düzenlemeden önce'); await e.bas0('[data-act="slide"][data-d="1,0"]'); let d = await e.bir('kapıya kaydırıldı', { sira: false }); e.ol(JSON.stringify(d.plan.blocks) !== JSON.stringify(once.plan.blocks), 'kaymadı');
    await e.bas0('[data-act="undo"]'); d = await e.bir('geri alındı', { sira: false }); e.ol(JSON.stringify(d.plan.blocks.map((b) => [b.id, b.x, b.y, b.z])) === JSON.stringify(once.plan.blocks.map((b) => [b.id, b.x, b.y, b.z])), 'eski düzen gelmedi');
    await e.p.evaluate((k) => { __tir.setStep(k); }, son); await e.bas0('[data-act="cut"]'); d = await e.bir('blok ayrıldı', { sira: false }); e.ol(d.plan.blocks.length > once.plan.blocks.length, 'ayrılmadı');
    // sürükleme: üstten görünüşte seçili bloğu başka malın üstüne bırak
    await e.p.evaluate(() => { __tir.setStep(0); document.querySelector('[data-act="recalc"]') && 0; });
    await e.p.evaluate(() => { __tir.recalc(); __tir.renderAll(); __tir.setStep(__tir.ST.plan.blocks.length); }); await e.bas0('[data-act="moveMode"]'); await e.p.waitForTimeout(700);
    const kutu = await e.p.locator('#viewer').boundingBox();
    // bloğun ekrandaki yeri: tıklayınca o blok seçilen ilk nokta aranır
    const nokta = await e.p.evaluate(() => { const v = __tir.ST.viewer, r = document.getElementById('viewer').getBoundingClientRect(), id = __tir.ST.ui.sel; let sx = 0, sy = 0, n = 0; for (let y = 60; y < r.height - 60; y += 6) for (let x = 10; x < r.width - 10; x += 6) if (v.pick(x, y) === id) { sx += x; sy += y; n++; } return n ? [sx / n, sy / n] : null; });
    e.ol(!!nokta, 'taşınacak blok üstten bulunamadı');
    if (nokta) {
      await e.p.mouse.move(kutu.x + nokta[0], kutu.y + nokta[1]); await e.p.mouse.down(); await e.p.mouse.move(kutu.x + nokta[0] - 60, kutu.y + nokta[1], { steps: 6 }); await e.p.mouse.move(kutu.x + nokta[0] - 260, kutu.y + nokta[1], { steps: 10 }); await e.p.mouse.up(); await e.p.waitForTimeout(200);
      const soru = await e.p.locator('#modal').isVisible(); await e.resim('yerini-al'); e.ol(soru, 'dolu yere bırakınca "Yerini alsın mı?" sorulmadı');
      if (soru) { await e.bas('[data-act="confirmOk"]'); await e.bir('yerini aldı', { sira: false }); }
    }
  },

  async isim(e) {
    await e.ac(); const et = async () => { await e.p.waitForFunction(() => { __tir.ST.viewer.render(); return __tir.ST.viewer.labelled(); }); return e.p.evaluate(() => __tir.ST.viewer.labelled()); };
    let a = await et(); e.ol(a.on.length + a.calls.length > 0, 'isimler başta kapalı'); const yazi = JSON.stringify(a); ['Kazak', 'KZK-41', 'Havlu', 'Numune Ev Tekstili', 'Kitap'].forEach((s) => e.ol(yazi.includes(s), 'etikette yok: ' + s));
    const mal = await e.p.evaluate(() => __tir.ST.model.items.map((i) => i.id)); mal.forEach((id) => e.ol(a.on.some((x) => x.key === id) || a.calls.some((x) => x.key === id), 'hiç etiketi olmayan mal ' + id));
    await e.bas('#namesBtn'); a = await et(); e.ol(!a.on.length && !a.calls.length, 'isimler kapanmadı'); e.ol(await e.p.getAttribute('#namesBtn', 'aria-pressed') === 'false', 'düğme kapalı görünmüyor'); await e.resim('kapali');
    await e.p.reload(); await e.p.waitForFunction(() => window.__tir); a = await et(); e.ol(!a.on.length && !a.calls.length, 'yenileyince isimler kendiliğinden açıldı');
    await e.bas('#namesBtn'); a = await et(); e.ol(a.on.length > 0, 'isimler açılmadı');
    await e.bas('[data-act="gorOpen"]'); await e.bas('[data-act="gorF"][data-k="firm"]'); await e.bas('[data-act="gorF"][data-k="code"]'); a = await et(); e.ol(!JSON.stringify(a).includes('Numune') && !JSON.stringify(a).includes('KZK-41') && JSON.stringify(a).includes('Kazak'), 'alan seçimi işlemedi ' + JSON.stringify(a).slice(0, 200));
    await e.bas('[data-act="gorF"][data-k="qty"]'); a = await et(); e.ol(/koli|palet/.test(JSON.stringify(a)), 'adet yazmıyor');
    for (const k of ['firma', 'mal', 'durak']) { await e.bas('[data-act="gorCol"][data-k="' + k + '"]'); await e.bir('renk ' + k); }
  },

  async excel(e) {
    await e.ac(); await e.bas('[data-act="import"]'); await e.bas('[data-act="sampleNew"]');
    await e.yaz('#impText', ['Mal kodu\tMal adı\tFirma\tBoy\tEn\tYükseklik\tAdet\tKg\tDurak\tDurak kodu', 'A-1\tKazak\tBirinci\t60\t40\t40\t80\t12,5\tAlmanya\tDE1', 'B-2\tHalı\tMelis\t120\t80\t150\t4\t300\tAvusturya\tAT1', 'A-1\t\t\t\t\t\t30\t\tAvusturya\tAT1', '\tÖlçüsüz mal\tBirinci\t\t\t\t5\t\tAlmanya\tDE1'].join('\n'));
    await e.bas('[data-act="impParse"]'); const on = await e.p.textContent('#impPrev'); e.ol(/Kazak.*A-1.*Birinci.*60 × 40 × 40.*80.*12,5/.test(on), 'önizleme: ' + on); await e.resim('eslestir');
    await e.bas('[data-act="impApply"]'); const d = await e.bir('Excel\'den yapıştırma'); const it = d.model.items;
    e.ol(it.length === 4 && it[0].code === 'A-1' && it[0].name === 'Kazak' && it[0].firm === 'Birinci' && it[0].kg === 12.5, 'ilk satır ' + JSON.stringify(it[0]));
    e.ol(it[2].l === 60 && it[2].name === 'Kazak' && it[2].qty === 30 && it[2].kg === 12.5, 'kodu bilinen malın ölçüsü gelmedi ' + JSON.stringify(it[2])); e.ol(d.model.stops.length === 2 && d.model.stops[1].code === 'AT1', 'duraklar'); e.ol(/eksik/.test(d.serit), 'ölçüsü eksik mal söylenmiyor: ' + d.serit);
    // dışa aktar, boş plana geri al
    await e.bas('[data-act="report"]'); const [f] = await Promise.all([e.p.waitForEvent('download', { timeout: 30000 }), e.bas('.dlg [data-act="repXlsx"]')]); const dosya = readFileSync(await f.path()); e.ol(/\.xlsx$/.test(f.suggestedFilename()), 'dosya adı ' + f.suggestedFilename());
    const eski = d.model; await e.ac(); await e.bas('[data-act="import"]'); await e.bas('[data-act="sampleNew"]'); await e.p.setInputFiles('#fileIn', { name: 'liste.xlsx', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', buffer: dosya }); await e.p.waitForSelector('#impPrev', { timeout: 20000 }); await e.bas('[data-act="impApply"]'); const g = await e.bir('Excel gidiş dönüş');
    // satırlar durak sırasına göre yazılır
    const sirali = eski.stops.flatMap((s) => eski.items.filter((i) => i.stop === s.id)); const sade = (m) => (i) => [i.code, i.name, i.firm, i.kind, i.l, i.w, i.h, i.qty, i.kg, m.stops.find((s) => s.id === i.stop).name].join('|');
    e.ol(JSON.stringify(sirali.map(sade(eski))) === JSON.stringify(g.model.items.map(sade(g.model))), 'gidiş dönüşte liste değişti:\n' + sirali.map(sade(eski)).join('\n') + '\n→\n' + g.model.items.map(sade(g.model)).join('\n'));
  },

  // Excel'in gerçek listelerinde görülenler: hücre içinde satır sonu, birleştirilmiş durak hücresi, binlik noktalı milimetre
  async excelHucre(e) {
    const al = async (t, birim) => { await e.bas('[data-act="import"]'); if (await e.p.locator('[data-act="sampleNew"]').count()) await e.bas('[data-act="sampleNew"]'); await e.yaz('#impText', t); await e.bas('[data-act="impParse"]'); if (birim) await e.p.selectOption('#impUnit', birim); await e.bas('[data-act="impApply"]'); return e.bir('excel ' + (birim || 'cm')); };
    await e.ac(); let d = await al('Durak\t"Mal\nadı"\t"Boy\n(cm)"\tEn\tYükseklik\tAdet\nAlmanya\t"Kazak\nerkek"\t60\t40\t40\t5\n\tHalı\t100\t40\t40\t2\nAvusturya\tBoru 5"\t120\t20\t20\t3\n\tTop\t150\t30\t30\t4');
    const oz = (m) => m.items.map((i) => m.stops.find((s) => s.id === i.stop).name + ':' + i.name + ' ' + [i.l, i.w, i.h, i.qty].join('x')).join(' | ');
    e.ol(oz(d.model) === 'Almanya:Kazak erkek 60x40x40x5 | Almanya:Halı 100x40x40x2 | Avusturya:Boru 5" 120x20x20x3 | Avusturya:Top 150x30x30x4', oz(d.model));
    await e.ac(); d = await al('Mal\tÖlçü\tAdet\nDolap\t1.200x800x1.500\t2\nKutu\t400x300x250,5\t3', 'mm'); e.ol(/Dolap 120x80x150x2 \| .*Kutu 40x30x25.1x3/.test(oz(d.model)), oz(d.model));
    await e.ac(); d = await al('Mal\tBoy\tEn\tYükseklik\tAdet\nDolap\t1.200\t0.800\t1,5\t2', 'm'); e.ol(/Dolap 120x80x150x2/.test(oz(d.model)), oz(d.model));
    // programın verdiği dosyada adsız durak "Adsız durak" yazar: üstündeki satırın durağına karışmaz, ayrı durak kalır
    await e.ac(); d = await al('Durak\tMal\tBoy\tEn\tYükseklik\tAdet\nAlmanya\tKazak\t60\t40\t40\t5\nAdsız durak\tHalı\t100\t40\t40\t2\nAdsız durak\tTop\t150\t30\t30\t4');
    e.ol(oz(d.model) === 'Almanya:Kazak 60x40x40x5 | :Halı 100x40x40x2 | :Top 150x30x30x4' && d.model.stops.length === 2, d.model.stops.length + ' durak, ' + oz(d.model));
  },

  // Plan bağlantıyla ve karekodla başka telefona gider; orada aynı listeyle, aynı yerleşimle açılır
  async baglanti(e) {
    const sirali = (o) => JSON.stringify(o, (k, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.keys(v).sort().map((a) => [a, v[a]])) : v));
    const oz = (d) => { const no = (id, l) => l.findIndex((x) => x.id === id), m = d.model;
      return sirali({ ad: m.name, dorse: m.truck, sefer: m.trip, kural: m.rules, durak: m.stops.map((x) => [x.name, x.code, x.c]), mal: m.items.map((x) => ({ ...x, id: 0, stop: no(x.stop, m.stops) })),
        blok: d.plan.blocks.map((b) => ({ ...b, id: d.plan.done[b.id] ? 'yüklendi' : 0, item: no(b.item, m.items) })), sigmayan: d.plan.unplaced.map((u) => [no(u.item, m.items), u.qty]), elle: !!d.plan.manual }); };
    const link = () => e.p.evaluate(() => __tir.link().then((r) => ({ url: r.url, v: r.kare && r.kare.v }))), toast = () => e.p.textContent('#toast');
    await e.ac(); await e.mal({ ...YENI, ad: 'Şişe "cam" & kapak İĞÜ', pay: 1 }, { durak: 1 });
    await e.p.evaluate(() => { const m = __tir.ST.model; m.name = 'Ekim çıkışı'; m.truck.W = 248; m.truck.side = true; m.trip.plaka = '20 ABC 123'; m.trip.surucu = 'Deneme Sürücü'; m.items[0].note = 'Üstü ıslanmasın'; m.items[1].adrUn = '1950'; m.items[1].adrCls = '3'; m.items[2].kat = 3; __tir.recalc(); __tir.renderAll(); });
    let d = await e.bir('gönderilecek plan'), l = await link(); e.ol(l.url.startsWith(ADRES + '#p=1') && l.url.length < 1200, 'bağlantı ' + l.url.length + ' karakter: ' + l.url.slice(0, 60)); e.ol(l.v > 0 && l.v < 20, 'karekod sürümü ' + l.v);
    // ekrandaki karekodu, uygulamanın kendi okuyucusu ekran görüntüsünden okur
    await e.bas('[data-act="records"]'); await e.bas('[data-act="sharePlan"]'); await e.p.waitForSelector('svg.qr'); await e.resim('gonder');
    const png = await e.p.locator('svg.qr').screenshot(), foto = { name: 'kare.png', mimeType: 'image/png', buffer: png };
    e.ol(await e.p.locator('.dlg-f .btn.primary').count() === 1, 'gönderme düğmesi yok');
    // kare başka telefonda barkod penceresinden okutulur: etiket sanılmaz, plan açılır
    await e.ac(); await e.bas('[data-act="scan"]'); await e.bas('[data-act="sampleKeep"]'); const [sec] = await Promise.all([e.p.waitForEvent('filechooser'), e.bas('[data-act="scanGal"]')]); await sec.setFiles(foto);
    await e.p.waitForFunction(() => __tir.ST.model.name === 'Ekim çıkışı', null, { timeout: 40000 }); let g = await e.bir('karekodla gelen plan'); e.ol(oz(g) === oz(d), 'karekodla gelen plan aynı değil');
    // bağlantıya dokunulur
    await e.ac(TEL, null, false, l.url); await e.p.waitForFunction(() => __tir.ST.model.name === 'Ekim çıkışı'); g = await e.bir('bağlantıyla gelen plan'); e.ol(oz(g) === oz(d), 'bağlantıyla gelen plan aynı değil'); await e.resim('geldi');
    e.ol(await e.p.evaluate(() => location.hash) === '', 'bağlantı adreste kaldı'); e.ol(/Plan açıldı: Ekim çıkışı/.test(await toast()) && await e.p.evaluate(() => document.getElementById('saveBtn').classList.contains('dirty')), 'kaydedilmesi gerektiği görünmüyor');
    await e.p.reload(); await e.p.waitForFunction(() => window.__tir && __tir.ST.plan && __tir.ST.model.name === 'Ekim çıkışı'); g = await e.bir('yenilenince'); e.ol(oz(g) === oz(d), 'yenilenince plan değişti');
    // kaydedilmemiş plan açıkken ikinci bağlantı: önce soru, sonra eski plan kaydedilip yenisi açılır
    const kare = await e.p.evaluate(() => { const m = __tir.ST.model; m.name = 'İkinci plan'; m.id = 'pikinci'; __tir.renderAll(); return __tir.link(); }); await e.p.evaluate(() => { __tir.ST.model.name = 'Ekim çıkışı'; __tir.ST.model.id = 'pilk'; __tir.renderAll(); });
    await e.p.evaluate((u) => { location.hash = u.split('#')[1]; }, kare.url); await e.p.waitForSelector('[data-act="confirmOk"]'); e.ol(/"İkinci plan" açılmadan önce ekrandaki "Ekim çıkışı" planı kaydedilir/.test(await e.p.textContent('#modal')), 'soru yazısı'); await e.resim('soru');
    await e.bas('[data-act="confirmOk"]'); await e.p.waitForFunction(() => __tir.ST.model.name === 'İkinci plan'); e.ol(await e.p.evaluate(() => __tir.Store.list('plans').map((x) => x.name).join()) === 'Ekim çıkışı', 'önceki plan kaydedilmedi');
    await e.bas('[data-act="save"]'); await e.p.evaluate((u) => { location.hash = u.split('#')[1]; }, l.url); await e.p.waitForFunction(() => __tir.ST.model.name === 'Ekim çıkışı'); e.ol(await e.p.locator('#modal').isHidden(), 'kayıtlı plan için gereksiz soru');
    // elle düzeltilmiş, yüklemesi başlamış plan: yeri değişen blok ve "yüklendi" işareti de gider
    await e.ac(PC); await e.mal({ ...YENI, adet: 900 }, { durak: 2 }); await e.p.evaluate(() => { __tir.setStep(1); document.querySelector('[data-act="done"]').click(); __tir.setStep(__tir.ST.plan.blocks.length); document.querySelector('[data-act="slide"][data-d="1,0"]').click(); __tir.setStep(0); });
    d = await e.bir('yarısı yüklenmiş plan', { sira: false }); e.ol(d.plan.manual && Object.keys(d.plan.done).length === 1 && d.plan.unplaced.length > 0, 'deneme planı beklendiği gibi değil'); l = await link();
    await e.ac(PC, null, false, l.url); await e.p.waitForFunction(() => __tir.ST.plan.manual); g = await e.bir('yarısı yüklenmiş plan geldi', { sira: false }); e.ol(oz(g) === oz(d), 'elle düzen ya da yüklendi işareti gelmedi');
    // sıkıştırma payıyla dizilmiş koli
    await e.ac(); await e.p.evaluate(() => { const m = __tir.ST.model; m.name = 'Sıkışık'; m.truck.tol = 5; m.items = [Object.assign(m.items[0], { l: 61, w: 61, h: 48, qty: 200 })]; __tir.recalc(); __tir.renderAll(); }); d = await e.bir('sıkışık plan'); e.ol(d.plan.blocks.some((b) => b.sq), 'sıkışık blok yok'); l = await link();
    await e.ac(TEL, null, false, l.url); await e.p.waitForFunction(() => __tir.ST.model.name === 'Sıkışık'); g = await e.bir('sıkışık plan geldi'); e.ol(oz(g) === oz(d), 'sıkışık yerleşim aynı gelmedi');
    // mesajın içinden yapıştırma: çevresinde yazı var, satıra bölünmüş
    const yapistir = async (k) => { await e.bas('[data-act="records"]'); await e.kat('kAkt'); await e.bas('[data-act="pasteCode"]'); await e.yaz('#askIn', k); await e.bas('[data-act="confirmOk"]'); };
    await e.ac(); await yapistir('Merhaba, plan: ' + l.url + ' kolay gelsin.'); await e.p.waitForFunction(() => __tir.ST.model.name === 'Sıkışık'); await e.ac(); await yapistir(l.url.replace(/(.{70})/g, '$1\n')); await e.p.waitForFunction(() => __tir.ST.model.name === 'Sıkışık'); e.ol(true, '');
    // yarım ve bozuk bağlantı: açıklama çıkar, ekrandaki plan durur
    for (const u of [l.url.slice(0, -40), ADRES + '#p=1bozuk', ADRES + '#p=0' + Buffer.from('[2,1]').toString('base64url'), ADRES + '#P=1ZZZZ']) { await e.ac(TEL, null, false, u); await e.p.waitForFunction(() => /bağlantısı okunamadı/.test(document.getElementById('toast').textContent)); e.ol(await e.p.evaluate(() => __tir.ST.model.sample), 'bozuk bağlantı planı değiştirdi'); }
    // sıkıştırması olmayan eski tarayıcı düz yazı gönderir
    await e.ac(); await e.p.evaluate(() => { window.CompressionStream = undefined; }); l = await link(); e.ol(/#p=0/.test(l.url), 'düz bağlantı'); await e.ac(TEL, null, false, l.url); await e.p.waitForFunction(() => /Plan açıldı/.test(document.getElementById('toast').textContent)); await e.bir('sıkıştırmasız plan');
    // her alan taşınıyor mu: yeni alan eklenip bağlantıya yazılmazsa burada yakalanır
    const alan = await e.p.evaluate(() => { const m = __tir.ST.model, o = {}; m.items.forEach((i) => Object.keys(i).forEach((k) => { o[k] = 1; })); return [Object.keys(o).sort().join(), Object.keys(m.truck).sort().join(), Object.keys(m.trip).sort().join()]; });
    e.ol(alan[0] === 'adrCls,adrUn,cik,code,dik,firm,h,id,kat,kg,kind,l,name,note,pay,qty,shape,stop,ters,ustKg,ustYok,w,yan,yanMax,yon,zemin', 'mal alanları değişmiş, bağlantıya da ekleyin (src/app/16b-paylas.js): ' + alan[0]);
    e.ol(alan[1] === 'H,L,W,ax,axMax,axOn,baba,cadir,destek,direk,doorH,doorW,gapF,gapR,gapS,gapT,gross,kademe,kademeCm,kapak,kp,kpMax,lashOn,mu,name,rolH,side,stf,tare,tente,tol,trTare' && alan[2] === 'dplaka,karne,muhur,plaka,sefer,surucu,tarih,tel', 'dorse ya da sefer alanları değişmiş, bağlantıya da ekleyin: ' + alan[1] + ' | ' + alan[2]);
  },

  // Karekod çizimi: her boyda örnek, uygulamadaki okuyucuyla geri okunur
  async karekod(e) {
    await e.ac(); await e.p.addScriptTag({ url: ADRES + 'zxing/reader.js' });
    const r = await e.p.evaluate(async () => {
      const w = new Uint8Array(await (await fetch('zxing/reader.wasm')).arrayBuffer()); await ZXingWASM.prepareZXingModule({ overrides: { wasmBinary: w }, fireImmediately: true });
      const A = '0123456789ABCDEFGHIJKLMNOPQRSTUV', kotu = [], v = {}; let s = 7; const rn = () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff, c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true });
      for (let n = 0; n < 2400; n = Math.ceil(n * 1.13) + 3) {
        const duz = 'https://ornek.example/#P=', h = Array.from({ length: n }, () => A[Math.floor(rn() * 32)]).join(''), q = Karekod.yap(duz, h, 40), B = (q.n + 8) * 3; v[q.v] = 1; c.width = c.height = B; x.fillStyle = '#fff'; x.fillRect(0, 0, B, B); x.fillStyle = '#000';
        q.m.forEach((k, i) => { if (k) x.fillRect((i % q.n + 4) * 3, (Math.floor(i / q.n) + 4) * 3, 3, 3); }); const o = await ZXingWASM.readBarcodes(x.getImageData(0, 0, B, B), { formats: ['QRCode'], maxNumberOfSymbols: 1 }); if (!o[0] || o[0].text !== duz + h) kotu.push(q.v + '/' + n);
      }
      return { kotu, say: Object.keys(v).length, siniri: Karekod.yap('a', 'A'.repeat(5000), 32) };
    });
    e.ol(!r.kotu.length, 'okunamayan karekod (sürüm/uzunluk): ' + r.kotu.join(' ')); e.ol(r.say > 20, 'yalnız ' + r.say + ' boy denendi'); e.ol(r.siniri === null, 'sığmayan yazı için boş dönmeli');
    // çok kalemli plan: karekod yerine yazı, bağlantı yine çalışır
    const satir = ['Durak;Mal kodu;Mal adı;Firma;Boy;En;Yükseklik;Adet;Kg']; for (let i = 0; i < 140; i++) satir.push(['Durak ' + (i % 6), 'K' + (i * 7919 % 100000), 'Mal ' + (i * 104729 % 99991).toString(36), 'Firma ' + i % 9, 20 + i * 7 % 60, 20 + i * 11 % 40, 20 + i * 13 % 50, 1 + i % 4, 1 + i % 23].join(';'));
    await e.bas('[data-act="import"]'); await e.bas('[data-act="sampleNew"]'); await e.yaz('#impText', satir.join('\n')); await e.bas('[data-act="impParse"]'); await e.bas('[data-act="impApply"]'); const d = await e.bir('140 kalem');
    await e.bas('[data-act="records"]'); await e.bas('[data-act="sharePlan"]'); await e.p.waitForSelector('[data-act="copyLink"]'); e.ol(await e.p.locator('svg.qr').count() === 0 && /karekoda sığmayacak kadar çok mal/.test(await e.p.textContent('#dlgB')), 'büyük planda açıklama yok');
    const u = (await e.p.evaluate(() => __tir.link())).url; await e.ac(TEL, null, false, u); await e.p.waitForFunction(() => __tir.ST.model.items.length === 140); const g = await e.bir('140 kalem bağlantıyla geldi'); e.ol(JSON.stringify(g.plan.blocks.map((b) => [b.x, b.y, b.z, b.n])) === JSON.stringify(d.plan.blocks.map((b) => [b.x, b.y, b.z, b.n])), 'büyük planın yerleşimi aynı değil');
  },

  // Telefona eklenince internetsiz açılır, Excel ve barkod da çalışır; yeni sürüm gelince haber verir; öbür uygulamaların önbelleğine dokunmaz
  async internetsiz(e) {
    const s = await sunucuAc(), SW = { ...TEL, serviceWorkers: 'allow' }, adlar = () => e.p.evaluate(async () => (await caches.keys()).sort());
    try {
      await e.ac(SW, null, false, s.adres); await e.p.evaluate(() => navigator.serviceWorker.ready); await e.p.waitForFunction(() => navigator.serviceWorker.controller);
      const m = await e.p.evaluate(async () => { const m = await (await fetch(document.querySelector('link[rel=manifest]').href)).json(), o = []; for (const i of m.icons) { const b = await createImageBitmap(await (await fetch(i.src)).blob()); o.push(b.width + 'x' + b.height === i.sizes); } return { ok: o.every(Boolean) && o.length === 3, ad: m.short_name, ekran: m.display }; }); e.ol(m.ok && m.ad === 'Tır Planı' && m.ekran === 'standalone', 'kurulum bilgisi ' + JSON.stringify(m));
      const ilk = await adlar(); e.ol(ilk.length === 2 && ilk.every((a) => a.startsWith('tir-plani-')), 'önbellek ' + ilk);
      await e.p.evaluate(async () => { for (const a of ['tir-plani-eski', 'gaz-takip-v9']) await (await caches.open(a)).put('x', new Response('x')); });
      await e.mal(YENI, { durak: 1 }); const d = await e.bir('internet varken');
      s.swEk = '\n// yeni sürüm'; await e.p.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); await r.update(); }); await e.p.waitForFunction(() => /yeni sürümü geldi/.test(document.getElementById('toast').textContent), null, { timeout: 15000 }); await e.resim('yeni-surum');
      let son = await adlar(); for (let i = 0; i < 40 && son.includes('tir-plani-eski'); i++) { await e.p.waitForTimeout(200); son = await adlar(); } e.ol(son.join() === ['gaz-takip-v9', ...ilk].join(), 'eski önbellek kaldı ya da başkasınınki silindi: ' + son);
      await s.kapat(); await e.p.reload({ waitUntil: 'load' }); await e.p.waitForFunction(() => window.__tir && __tir.ST.plan); const g = await e.bir('internetsiz açıldı'); e.ol(JSON.stringify(g.plan.blocks) === JSON.stringify(d.plan.blocks), 'internetsiz açılınca plan değişti');
      const [ind] = await Promise.all([e.p.waitForEvent('download', { timeout: 20000 }), e.bas('[data-act="report"]').then(() => e.p.locator('[data-act="repXlsx"]:visible').first().click())]); e.ol(/\.xlsx$/.test(ind.suggestedFilename()), 'internetsiz Excel ' + ind.suggestedFilename());
      const zx = await e.p.evaluate(async () => { const a = await fetch('zxing/reader.js'), b = await fetch('zxing/reader.wasm'); return a.ok && b.ok && (await b.arrayBuffer()).byteLength > 9e5; }); e.ol(zx, 'internetsiz barkod okuyucu yok');
      await e.p.goto(s.adres + 'index.html'); await e.p.waitForFunction(() => window.__tir && __tir.ST.plan); e.ol(true, '');
    } finally { await s.kapat().catch(() => {}); }
  },

  async kod(e) {
    await e.ac(); await e.mal(YENI, { durak: 1 }); const d = await e.bir('kod gönderilecek plan'), kod = await e.p.evaluate(() => __tir.code());
    const yapistir = async (k) => { await e.bas('[data-act="records"]'); await e.kat('kAkt'); await e.bas('[data-act="pasteCode"]'); await e.yaz('#askIn', k); await e.bas('[data-act="confirmOk"]'); await e.bekleHesap(); };
    await e.ac(); await yapistir('Merhaba, plan burada: ' + kod + ' iyi çalışmalar'); const g = await e.bir('plan kodu açıldı'); e.ol(JSON.stringify(g.plan.blocks.map((b) => [b.item, b.x, b.y, b.z, b.n])) === JSON.stringify(d.plan.blocks.map((b) => [b.item, b.x, b.y, b.z, b.n])), 'düzen aynı gelmedi'); e.ol(g.model.items.some((i) => i.code === 'YNI-1' && i.firm === 'Deneme AŞ'), 'kod ve firma gelmedi');
    // kayıtlı malların kodu
    await e.ac(); await e.mal(YENI, { durak: 0 }); await e.c.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: ADRES }); await e.bas('[data-act="goodsBook"]').catch(() => {}); if (await e.p.locator('[data-act="sampleKeep"]').count()) await e.bas('[data-act="sampleKeep"]'); await e.bas('[data-act="copyTpls"]'); await e.p.waitForTimeout(200); const tk = await e.p.evaluate(() => navigator.clipboard.readText()); e.ol(/^TIRK1\./.test(tk), 'kayıtlı mal kodu ' + tk.slice(0, 20));
    await e.ac(); await yapistir(tk); await e.bas('[data-act="confirmOk"]'); e.ol(await e.p.locator('.goodsl li').count() === 1, 'kayıtlı mal gelmedi'); await e.bas('.goodsl .pk'); e.ol(await e.p.inputValue('#f-l') === '50' && await e.p.inputValue('#f-firm') === 'Deneme AŞ', 'kayıtlı malın bilgisi dolmadı');
  },

  // Yarıda gelen ve son durakta inecek mal: boş yer var ama indirme sırası izin vermiyor. Sebep yazılır, istenirse yine de konur.
  async siraDisi(e) {
    await e.ac(); await e.bas('[data-tab="yukleme"]'); await e.bas('#sheet-yukleme .btn.primary'); for (let i = 0; i < 3; i++) await e.bas('[data-act="done"]'); await e.bas('[data-tab="mallar"]');
    await e.mal({ ...YENI, adet: 40 }, { durak: 2 }); let d = await e.bir('sıraya uymayan mal dışarıda', { sira: false, serit: /40 parça sığmadı/ }); const once = JSON.stringify(d.plan.blocks.map((b) => [b.id, b.x, b.y, b.z, b.n]));
    await e.bas('#line button'); e.ol(/boş yer var, ama/.test(await e.p.textContent('#alerts')), 'sebep yazmıyor'); const kutu = await e.p.locator('#alerts .al.bad').first().boundingBox(); e.ol(kutu && kutu.y > 200 && kutu.y < 500, '"Çöz" uyarının başına götürmedi ' + JSON.stringify(kutu)); await e.resim('sebep');
    await e.bas('[data-act="fillAny"]'); await e.bas('[data-act="confirmOk"]'); d = await e.bir('yine de boş yere kondu', { sira: false, serit: /hepsi tırda/ }); e.ol(!d.plan.unplaced.length, 'dışarıda mal kaldı'); e.ol(JSON.stringify(d.plan.blocks.filter((b) => once.includes('"' + b.id + '"')).map((b) => [b.id, b.x, b.y, b.z, b.n]).sort()) === JSON.stringify(JSON.parse(once).sort()), 'duran mallar oynadı'); e.ol(/ulaşılamıyor/.test(await e.p.textContent('#alerts')), 'önünü kapattığı söylenmiyor'); await e.resim('sonra');
    await e.bas('#toast button'); d = await e.bir('boş yere koyma geri alındı', { sira: false }); e.ol(d.plan.unplaced.length === 1 && d.plan.unplaced[0].qty === 40, 'geri alınmadı');
  },

  // Önceki iki sürümde (2 ve 3) kaydedilmiş planlar, kodlar, yedek dosyası ve Excel çıktısı aynen açılır
  async eskiKayit(e) {
    const yer = (b) => b.map((x) => (Array.isArray(x) ? x : [x.id, x.item, x.x, x.y, x.z, x.n, x.step]).join()).sort().join('\n'), kimliksiz = (b) => b.map((x) => (Array.isArray(x) ? x.slice(2, 6) : [x.x, x.y, x.z, x.n]).join()).sort().join('\n');
    const mal = (l) => l.map((i) => [i.name, i.code || '', i.kind, i.l, i.w, i.h, i.qty, i.kg].join('|')).join('\n');
    const kodla = async (k) => { await e.bas('[data-act="records"]'); await e.kat('kAkt'); await e.bas('[data-act="pasteCode"]'); await e.yaz('#askIn', k); await e.bas('[data-act="confirmOk"]'); await e.bekleHesap(); };
    for (const s of ['surum2', 'surum3']) {
      const F = JSON.parse(readFileSync(join(kok, 'test/ornek', s + '.json'), 'utf8')), D = F.durum;
      await e.ac(TEL, F.bellek); let d = await e.bir(s + ' açık plan', { sira: false }); e.ol(mal(d.model.items) === mal(D.items), s + ' mallar değişti\n' + mal(d.model.items) + '\n→\n' + mal(D.items)); e.ol(yer(d.plan.blocks) === yer(D.blocks), s + ' düzen değişti'); e.ol(Object.keys(d.plan.done).sort().join() === Object.keys(D.done).sort().join(), s + ' yüklendi işaretleri değişti'); e.ol(d.model.stops.map((x) => x.name + x.code).join() === D.stops.map((x) => x.name + x.code).join(), s + ' duraklar değişti');
      await e.bas('[data-act="records"]'); await e.bas('[data-act="openPlan"]'); if (await e.p.locator('[data-act="confirmOk"]').count()) await e.bas('[data-act="confirmOk"]'); d = await e.bir(s + ' kayıtlı plan', { sira: false }); e.ol(yer(d.plan.blocks) === yer(D.blocks), s + ' kayıtlı planın düzeni değişti');
      await e.mal(YENI, { durak: 0 }); await e.bir(s + ' planına mal ekleme', { sira: false });
      await e.ac(); await kodla(F.kodlar.plan); d = await e.bir(s + ' plan kodu', { sira: false }); e.ol(mal(d.model.items) === mal(D.items), s + ' koddan gelen mallar farklı'); e.ol(kimliksiz(d.plan.blocks) === kimliksiz(D.blocks), s + ' koddan gelen düzen farklı');
      if (F.kodlar.mal) { await e.ac(); await kodla(F.kodlar.mal); await e.bas('[data-act="confirmOk"]'); e.ol(await e.p.locator('.goodsl li').count() === 2 && /TRK-1/.test(await e.p.textContent('.goodsl')), s + ' kayıtlı mal kodu açılmadı'); }
      if (F.yedek) {
        await e.ac(); await e.bas('[data-act="records"]'); await e.p.setInputFiles('#bkIn', { name: 'yedek.json', mimeType: 'application/json', buffer: Buffer.from(F.yedek) }); await e.bas('[data-act="confirmOk"]'); await e.bas('[data-act="openPlan"]'); if (await e.p.locator('[data-act="confirmOk"]').count()) await e.bas('[data-act="confirmOk"]'); d = await e.bir(s + ' yedekten plan', { sira: false }); e.ol(yer(d.plan.blocks) === yer(D.blocks), s + ' yedekten gelen düzen farklı');
        await e.ac(); await e.bas('[data-act="import"]'); await e.bas('[data-act="sampleNew"]'); await e.p.setInputFiles('#fileIn', join(kok, 'test/ornek', s + '.xlsx')); await e.p.waitForSelector('#impPrev', { timeout: 20000 }); await e.resim(s + '-excel'); await e.bas('[data-act="impApply"]'); d = await e.bir(s + ' Excel çıktısı'); const sirali = D.stops.flatMap((q) => D.items.filter((i) => i.stop === q.id)); e.ol(mal(d.model.items) === mal(sirali), s + ' Excel\'den gelen mallar farklı\n' + mal(d.model.items) + '\n→\n' + mal(sirali));
      }
    }
  },

  async kayitliMal(e) {
    await e.ac(); await e.mal(YENI, { durak: 0 }); await e.bas('[data-act="addItemNew"]'); await e.yaz('#f-code', 'yni-1'); await e.p.locator('#f-name').focus(); await e.p.waitForTimeout(100);
    e.ol(await e.p.inputValue('#f-l') === '50' && await e.p.inputValue('#f-name') === 'Yeni mal' && await e.p.inputValue('#f-firm') === 'Deneme AŞ', 'kod yazınca bilgiler gelmedi'); await e.yaz('#f-qty', 7); await e.bas('[data-act="itSave"]'); await e.bir('koddan gelen mal');
    // yarım formdan kayıtlı mala gidip vazgeçince yazılanlar durur
    await e.bas('[data-act="addItemNew"]'); await e.yaz('#f-name', 'Yarım kalan'); await e.bas('[data-act="itFromTpl"]'); await e.bas('.dlg-h [data-act="closeModal"]'); e.ol(await e.p.inputValue('#f-name') === 'Yarım kalan', 'yarım form kayboldu');
    await e.bas('.dlg-h [data-act="closeModal"]'); await e.bas('#toast button'); e.ol(await e.p.inputValue('#f-name') === 'Yarım kalan', '"Geri aç" çalışmadı');
  },

  async barkod(e) {
    // EAN-13 çizilir, kameradan gelmiş fotoğraf gibi verilir
    const EAN = '8690000123456'.slice(0, 12), son = (10 - [...EAN].reduce((a, c, i) => a + (+c) * (i % 2 ? 3 : 1), 0) % 10) % 10, kod = EAN + son;
    await e.ac(); const png = await e.p.evaluate((s) => {
      const L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'], P = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'][+s[0]];
      const R = L.map((x) => x.replace(/./g, (c) => (c === '1' ? '0' : '1'))), G = R.map((x) => [...x].reverse().join('')); let b = '101'; for (let i = 1; i < 7; i++) b += (P[i - 1] === 'L' ? L : G)[+s[i]]; b += '01010'; for (let i = 7; i < 13; i++) b += R[+s[i]]; b += '101';
      const c = document.createElement('canvas'); c.width = 900; c.height = 600; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 900, 600); x.fillStyle = '#000'; [...b].forEach((v, i) => { if (v === '1') x.fillRect(165 + i * 6, 150, 6, 280); }); return c.toDataURL('image/png').split(',')[1];
    }, kod);
    const foto = { name: 'etiket.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') };
    await e.bas('[data-act="scan"]'); await e.bas('[data-act="sampleKeep"]'); const [sec] = await Promise.all([e.p.waitForEvent('filechooser'), e.bas('[data-act="scanGal"]')]); await sec.setFiles(foto);
    await e.p.waitForSelector('#f-code', { timeout: 40000 }); e.ol(await e.p.inputValue('#f-code') === kod, 'okunan kod ' + await e.p.inputValue('#f-code') + ' ≠ ' + kod); await e.resim('okundu');
    for (const [k, v] of Object.entries({ name: 'Barkodlu mal', l: 40, w: 30, h: 30, qty: 25, kg: 5 })) await e.yaz('#f-' + k, v); await e.bas('[data-act="itSave"]'); await e.p.waitForSelector('#scanIn'); e.ol(/Eklendi/.test(await e.p.textContent('#dlgB')), 'okutmaya dönmedi');
    await e.yaz('#scanIn', kod); await e.p.press('#scanIn', 'Enter'); e.ol(await e.p.inputValue('#f-l') === '40' && await e.p.inputValue('#f-name') === 'Barkodlu mal', 'ikinci okutmada ölçüler gelmedi'); await e.bas('.dlg-h [data-act="closeModal"]'); await e.bas('.dlg-h [data-act="closeModal"]'); await e.bir('barkodla ekleme');
  },

  async kayit(e) {
    await e.ac(); await e.mal(YENI, { durak: 0 }); await e.bas('#saveBtn'); if (await e.p.locator('#askIn').count()) await e.bas('[data-act="confirmOk"]'); const d = await e.bir('kaydedildi'); await e.bas('[data-act="records"]'); e.ol(await e.p.locator('[data-act="openPlan"]').count() === 1, 'plan listede yok'); await e.bas('[data-act="newPlan"]'); const b = await e.bir('yeni plan boş'); e.ol(!b.model.items.length && !b.cizim.blocks.length, 'boş değil');
    await e.bas('[data-act="records"]'); await e.bas('[data-act="openPlan"]'); const g = await e.bir('kayıtlı plan açıldı'); e.ol(JSON.stringify(g.plan.blocks) === JSON.stringify(d.plan.blocks), 'kayıtlı düzen değişti');
    await e.bas('[data-act="records"]'); await e.bas('[data-act="copyPlan"]'); const k = await e.bir('plan kopyası'); e.ol(k.model.id !== g.model.id && /kopya/.test(k.model.name), 'kopya ' + k.model.name);
  },

  // Arama kutusuna yazdıktan sonra ilk dokunuş boşa gitmez (kutudan çıkınca liste yeniden çizilmesin)
  async arama(e) {
    await e.ac(); await e.p.evaluate(() => { const m = JSON.parse(JSON.stringify(__tir.ST.model)); for (const [i, ad] of ['Ankara', 'Bursa', 'İzmir', 'Konya', 'Rize'].entries()) { const k = JSON.parse(JSON.stringify(m)); k.id = 'ara' + i; k.name = ad; k.sample = false; __tir.Store.put('plans', { id: k.id, name: k.name, updated: Date.now() - i, sum: '', model: k, manual: null }); } });
    await e.bas('[data-act="records"]'); await e.yaz('#kSearch', 'izmir'); e.ol(await e.p.locator('#kPlans li').count() === 1, 'plan aramada bulunmadı'); await e.bas('[data-act="openPlan"]'); await e.p.waitForFunction(() => __tir.ST.model.name === 'İzmir', null, { timeout: 2000 }).catch(async () => { e.ol(false, 'aramadan sonra "Aç" ilk dokunuşta açmadı'); await e.bas('[data-act="openPlan"]'); }); await e.bekleHesap();
    for (let i = 0; i < 9; i++) await e.p.evaluate((n) => __tir.Store.put('templates', { id: 'k' + n, updated: Date.now(), name: 'Raf malı ' + n, code: 'RAF-' + n, firm: '', l: 40, w: 30, h: 20, kg: 5, shape: 'kutu', kind: 'koli' }), i);
    await e.mal(YENI, { durak: 0 }); await e.bas('[data-act="addItemNew"]'); await e.bas('[data-act="itFromTpl"]'); await e.yaz('#bSearch', 'yeni'); e.ol(await e.p.locator('#bList li').count() === 1, 'kayıtlı mal aramada bulunmadı'); await e.bas('#bList [data-act="useTpl"]'); await e.p.waitForFunction(() => (document.getElementById('f-name') || {}).value === 'Yeni mal', null, { timeout: 2000 }).catch(() => e.ol(false, 'aramadan sonra kayıtlı mal ilk dokunuşta seçilmedi'));
  },

  // Program iki pencerede açık (uygulama ve tarayıcı sekmesi): biri öbürünün kaydettiğini silmez, sildiğini geri getirmez
  async ikiPencere(e) {
    await e.ac(); const a = e.p, b = await e.pencere(), adet = (p) => p.evaluate(() => __tir.ST.model.items[0].qty), nokta = (p) => p.evaluate(() => document.getElementById('saveBtn').classList.contains('dirty'));
    const plan = (p, ad) => p.evaluate((n) => { const m = JSON.parse(JSON.stringify(__tir.ST.model)); m.id = 'p' + n; m.name = n; m.sample = false; __tir.ST.model = m; __tir.ST.rev = 0; __tir.ST.dirty = true; __tir.recalc(); __tir.renderAll(); }, ad);
    const kaydet = (p) => p.locator('#saveBtn').click(), bellek = (k) => a.evaluate((c) => Object.values(JSON.parse(localStorage.getItem('tir.v2.c.' + c) || '{}')).map((x) => x.code || x.name).sort().join(), k);
    const degis = async (p, n) => { await p.locator('.good .g-main').first().click(); await p.fill('#f-qty', String(n)); await p.locator('[data-act="itSave"]').click(); await p.waitForFunction(() => !__tir.ST.plan.busy); };
    const ac = async (p, id) => { await p.locator('[data-act="records"]').click(); await p.locator('[data-act="openPlan"][data-id="' + id + '"]').click(); await p.waitForFunction((i) => __tir.ST.model.id === i, id); };
    await plan(a, 'Birinci'); await kaydet(a); await plan(b, 'İkinci'); await kaydet(b); e.ol(await bellek('plans') === 'Birinci,İkinci', 'öbür pencerenin planı silindi: ' + await bellek('plans'));
    await a.locator('[data-act="records"]').click(); await a.waitForFunction(() => document.querySelectorAll('#kPlans li').length === 2, null, { timeout: 3000 }).catch(() => e.ol(false, 'öbür pencerede kaydedilen plan listede görünmüyor'));
    await a.locator('[data-act="delRec"][data-id="pİkinci"]').click(); await a.locator('[data-act="confirmOk"]').click(); await a.locator('[data-act="closeModal"]').first().click(); await plan(b, 'Üçüncü'); await kaydet(b); e.ol(await bellek('plans') === 'Birinci,Üçüncü', 'silinen plan geri geldi ya da kayıt kayboldu: ' + await bellek('plans'));
    for (const [p, k] of [[a, 'KOD-A'], [b, 'KOD-B']]) { await p.locator('[data-act="addItemNew"]').first().click(); for (const [f, v] of [['code', k], ['name', 'Mal ' + k], ['l', 40], ['w', 40], ['h', 40], ['qty', 3]]) await p.fill('#f-' + f, String(v)); await p.locator('[data-act="itSave"]').click(); }
    e.ol(await bellek('templates') === 'KOD-A,KOD-B', 'öbür pencerede hatırlanan mal silindi: ' + await bellek('templates'));
    // firma bilgisi: biri adı yazar, öbürü ücret katsayısını değiştirir
    await a.evaluate(() => { __tir.Store.pref('firm', { name: 'Deneme Nakliyat', info: '', logo: '', ldmKg: 1750, m3Kg: 333 }); }); await b.waitForTimeout(80); await b.locator('[data-act="report"]').first().click(); await b.evaluate(() => document.querySelectorAll('#modal details').forEach((x) => { x.open = true; })); await b.fill('[data-firm="ldmKg"]', '1800'); await b.keyboard.press('Tab'); await b.locator('#modal [data-act="closeModal"]').first().click();
    e.ol(await a.evaluate(() => { const f = __tir.Store.pref('firm'); return f.name + f.ldmKg; }) === 'Deneme Nakliyat1800', 'öbür pencerede yazılan firma adı silindi');
    // aynı plan iki pencerede: burada değişmediyse yeni hâli gelir, değiştiyse kaydederken sorulur
    await kaydet(a); await kaydet(b); await ac(a, 'pBirinci'); await ac(b, 'pBirinci'); await degis(a, 111); await kaydet(a); await b.waitForFunction(() => __tir.ST.model.items[0].qty === 111, null, { timeout: 3000 }).catch(() => e.ol(false, 'öbür pencerede kaydedilen hâl gelmedi')); e.ol(!await nokta(b), 'gelen plan kaydedilmemiş görünüyor');
    await degis(b, 55); await degis(a, 222); await kaydet(a); await b.waitForTimeout(80); e.ol(await adet(b) === 55, 'kaydedilmemiş değişikliğin üstüne yazıldı'); await kaydet(b); e.ol(/başka bir hâli var/.test(await b.textContent('#modal')), 'sormadan üstüne yazdı'); if (CEK) await b.screenshot({ path: join(CEK, 'ikiPencere-soru.png') });
    await b.locator('[data-act="confirmOk"]').click(); const k = await a.evaluate(() => Object.values(JSON.parse(localStorage.getItem('tir.v2.c.plans'))).map((x) => x.name + '=' + x.model.items[0].qty).sort().join()); e.ol(/Birinci \(2\)=55/.test(k) && /Birinci=222/.test(k), 'iki hâl de durmuyor: ' + k);
    await ac(b, 'pBirinci'); await degis(b, 66); await degis(a, 77); await kaydet(a); await b.waitForTimeout(80); await kaydet(b); await b.locator('[data-act="confirmAlt"]').click(); e.ol(await a.evaluate(() => JSON.parse(localStorage.getItem('tir.v2.c.plans')).pBirinci.model.items[0].qty) === 66, 'üzerine yazılmadı');
    // iki pencerede iki ayrı kaydedilmemiş plan: sayfa yenilenince her pencere kendi planıyla açılır
    await plan(a, 'Burada açık'); await plan(b, 'Orada açık'); await a.reload(); await a.waitForFunction(() => window.__tir && __tir.ST.plan); e.ol(await a.evaluate(() => __tir.ST.model.name) === 'Burada açık' && await nokta(a), 'yenilenen pencere öbürünün planıyla açıldı');
  },

  // Kaydedilmemiş değişiklik, sayfa yenilense de bilinir: başka plan açılırken sorulur
  async kaydedilmemis(e) {
    const yenile = async () => { await e.p.reload(); await e.p.waitForFunction(() => window.__tir && __tir.ST.plan && !__tir.ST.plan.busy); }, nokta = () => e.p.evaluate(() => document.getElementById('saveBtn').classList.contains('dirty')), kayit = (ad) => e.p.evaluate((n) => { const r = __tir.Store.list('plans').find((x) => x.name === n); return r && r.model.items[0].qty; }, ad);
    const degis = async (n) => { await e.bas('.good .g-main'); await e.yaz('#f-qty', n); await e.bas('[data-act="itSave"]'); await e.bekleHesap(); }, ac = async (ad) => { await e.bas('[data-act="records"]'); await e.p.locator('#kPlans li', { hasText: ad }).first().locator('[data-act="openPlan"]').click(); };
    await e.ac(); await yenile(); e.ol(!await nokta(), 'örnek yük kaydedilmemiş görünüyor');
    await e.mal(YENI, { durak: 0 }); await e.p.evaluate(() => { __tir.ST.model.name = 'Kalan'; }); await e.bas('#saveBtn'); await e.p.evaluate(() => { __tir.setStep(1); document.querySelector('[data-act="done"]').click(); __tir.setStep(__tir.ST.plan.blocks.length); }); e.ol(await nokta(), '"yüklendi" işareti kaydedilmemiş sayılmadı'); await e.bas('#saveBtn'); await yenile(); e.ol(!await nokta(), 'kaydedilmiş plan yenilenince kaydedilmemiş görünüyor');
    await e.bas('[data-act="records"]'); await e.bas('[data-act="copyPlan"]'); await e.p.evaluate(() => { __tir.ST.model.name = 'Diğeri'; }); await e.bas('#saveBtn'); await degis(31); await yenile(); e.ol(await nokta(), 'yenilenince kaydedilmemiş değişiklik unutuldu');
    await ac('Kalan'); e.ol(/"Diğeri" planında kaydedilmemiş değişiklikler var/.test(await e.p.textContent('#modal')), 'başka plan açılırken sormadı'); await e.resim('soru'); await e.bas('[data-act="confirmOk"]'); await e.p.waitForFunction(() => __tir.ST.model.name === 'Kalan'); e.ol(await kayit('Diğeri') === 31, 'Kaydet ve devam et kaydetmedi'); e.ol(!await nokta(), 'açılan plan kaydedilmemiş görünüyor');
    await degis(77); await ac('Diğeri'); await e.bas('[data-act="confirmAlt"]'); await e.p.waitForFunction(() => __tir.ST.model.name === 'Diğeri'); e.ol(await kayit('Kalan') !== 77, 'Kaydetmeden devam et kaydetti');
    await e.bas('[data-act="records"]'); await e.bas('[data-act="openPlan"]'); await e.p.waitForTimeout(80); e.ol(await e.p.locator('#modal').isHidden(), 'kaydedilmiş plan için gereksiz soru');
  },

  // Tarayıcının kayıt yeri dolarsa söylenir; yer açılınca kayıt sürer
  async doluBellek(e) {
    await e.ac(); await e.mal(YENI, { durak: 0 }); await e.p.evaluate(() => { __tir.ST.model.name = 'Sığmayan'; });
    await e.p.evaluate(() => { let n = 4e6, k = 0; while (n > 0) { try { localStorage.setItem('dolgu' + k, 'x'.repeat(n)); k++; } catch (x) { n = Math.floor(n / 2); } } }); await e.mal({ ...YENI, kod: 'YER-1', ad: 'Yer yokken eklenen' }, { durak: 1 });
    await e.p.waitForFunction(() => /kayıt yeri doldu/.test(document.getElementById('banner').textContent), null, { timeout: 3000 }).catch(() => {}); e.ol(/kayıt yeri doldu/.test(await e.p.textContent('#banner')), 'yerin dolduğu söylenmedi'); await e.resim('dolu'); await e.bas('#saveBtn'); e.ol(/yazılamadı/.test(await e.p.textContent('#toast')) && await e.p.evaluate(() => document.getElementById('saveBtn').classList.contains('dirty')), 'yazılamayan plan kaydedilmiş görünüyor');
    await e.p.evaluate(() => { Object.keys(localStorage).filter((k) => /^dolgu/.test(k)).forEach((k) => localStorage.removeItem(k)); }); await e.bas('#saveBtn'); e.ol(/^Kaydedildi/.test(await e.p.textContent('#toast')) && !/kayıt yeri doldu/.test(await e.p.textContent('#banner')), 'yer açılınca kaydetmedi'); e.ol(await e.p.evaluate(() => JSON.stringify(localStorage.getItem('tir.v2.c.templates'))).then((x) => /YER-1/.test(x)), 'yer yokken hatırlanan mal sonradan yazılmadı');
    const gun = (f) => e.p.evaluate((dk) => { const d = new Date(); d.setHours(0, dk, 0, 0); __tir.Store.pref('bkLast', d.getTime()); document.querySelector('[data-act="records"]').click(); const t = document.getElementById('kYed').querySelector('summary').textContent; document.querySelector('#modal [data-act="closeModal"]').click(); return t; }, f); e.ol(/dün alındı/.test(await gun(-10)), 'dün geceki yedek: ' + await gun(-10)); e.ol(/bugün alındı/.test(await gun(0)), 'bugünkü yedek: ' + await gun(0)); e.ol(/2 gün önce/.test(await gun(-1450)), 'iki günlük yedek: ' + await gun(-1450));
  },

  async ikinciTir(e) { await e.ac(); await e.mal({ ...YENI, adet: 900 }, { durak: 0 }); const d = await e.bir('fazla mal'); const dis = d.plan.unplaced.reduce((a, u) => a + u.qty, 0); await e.bas('[data-tab="ozet"]'); await e.bas('[data-act="secondTruck"]'); await e.bas('[data-act="confirmOk"]'); const g = await e.bir('ikinci tır'); e.ol(g.model.items.reduce((a, i) => a + i.qty, 0) === dis && /2\. tır/.test(g.model.name), 'ikinci tırdaki parça ' + g.model.name); await e.bas('[data-act="records"]'); await e.p.evaluate(() => [...document.querySelectorAll('[data-act="openPlan"]')].find((b) => /1\. tır/.test(b.closest('li').textContent)).click()); await e.p.waitForTimeout(100); if (await e.p.locator('[data-act="confirmOk"]').count()) await e.bas('[data-act="confirmOk"]'); const b = await e.bir('birinci tır', { sira: false }); e.ol(!b.plan.unplaced.length, 'birinci tırda dışarıda mal var'); },

  // 3B'nin altındaki satırın ve uyarıların düğmeleri
  async satir(e) {
    await e.ac(); const satir = () => e.p.textContent('#line');
    await e.bas('[data-act="import"]'); await e.bas('[data-act="sampleKeep"]'); await e.yaz('#impText', 'Mal kodu\tMal adı\tAdet\tDurak\nOLC-1\tÖlçüsü sonra\t5\tBelgrad'); await e.bas('[data-act="impParse"]'); await e.bas('[data-act="impApply"]');
    await e.bir('ölçüsüz mal', { serit: /eksik/ }); await e.bas('#line button'); e.ol(await e.p.inputValue('#f-name') === 'Ölçüsü sonra', '"Tamamla" doğru malı açmadı'); await e.yaz('#f-l', '50x40x30'); await e.yaz('#f-kg', 5); await e.bas('[data-act="itSave"]'); await e.bir('ölçüsü tamamlandı', { serit: /hepsi tırda/ });
    await e.p.evaluate(() => document.querySelector('.good .sw').click()); let d = await e.bir('listeden 3B\'de gösterme'); e.ol(/tırda/.test(d.serit) && /Hepsi/.test(d.serit), 'odak satırı yok: ' + d.serit); await e.bas('#line button'); d = await e.bir('odak kalktı'); e.ol(/hepsi tırda/.test(d.serit), 'odak kalkmadı');
    // 3B'deki etikete dokunma
    const nokta = await e.p.evaluate(() => { const v = __tir.ST.viewer; v.render(); const r = document.getElementById('viewer').getBoundingClientRect(); for (let y = 70; y < r.height - 60; y += 4) for (let x = 20; x < r.width - 20; x += 4) { const id = v.pick(x, y); if (id) return [r.left + x, r.top + y, id]; } }); await e.p.touchscreen.tap(nokta[0], nokta[1]); await e.p.waitForTimeout(150); e.ol(/adım|tırda/.test(await satir()), '3B\'ye dokununca satır değişmedi: ' + await satir());
    if (/Ayrıntı/.test(await satir())) { await e.bas('#line button'); e.ol(await e.p.locator('#sheet-yukleme').isVisible(), '"Ayrıntı" Yükleme bölümünü açmadı'); }
    await e.p.evaluate(() => __tir.setStep(3)); await e.bas('#stAll'); d = await e.bir('tümünü göster'); e.ol(!d.upTo, 'adım süzgeci kaldı');
    await e.bas('[data-act="big"]'); await e.p.waitForTimeout(150); let k = await e.p.locator('#viewer').boundingBox(); e.ol(k.height > 600, 'büyüt ' + k.height); await e.resim('buyuk'); await e.bas('[data-act="big"]'); await e.p.waitForTimeout(100); k = await e.p.locator('#viewer').boundingBox(); e.ol(k.height < 500, 'küçülmedi ' + k.height);
    await e.bas('[data-tab="yukleme"]'); await e.p.evaluate(() => __tir.setStep(1)); await e.bas('[data-act="done"]'); await e.bas('[data-act="done"]'); await e.bas('[data-act="clearDone"]'); await e.bas('[data-act="confirmOk"]'); d = await e.bir('işaretler temizlendi'); e.ol(!Object.keys(d.plan.done).length, 'işaret kaldı');
    await e.p.evaluate(() => { __tir.setStep(__tir.ST.plan.blocks.length); document.querySelector('[data-act="slide"][data-d="1,0"]').click(); }); const elle = await e.bir('elle kaydı', { sira: false }); await e.bas('[data-tab="mallar"]'); await e.bas('#banner [data-act="recalc"]'); await e.bir('baştan dizildi'); await e.bas('#toast button'); d = await e.bir('elle düzen geri geldi', { sira: false }); e.ol(JSON.stringify(d.plan.blocks) === JSON.stringify(elle.plan.blocks), 'elle yapılan düzen aynen gelmedi');
  },

  async uyari(e) {
    await e.ac(PC); await e.bas('[data-act="addItemNew"]'); await e.bas('[data-act="sampleNew"]'); await e.mal({ tur: 'palet', ad: 'Demir levha', l: 120, w: 80, h: 60, adet: 18, kg: 1150, yeniDurak: 'Köln' }, { acik: true }); let d = await e.bir('ağır yük kabinde');
    await e.bas('[data-tab="ozet"]'); e.ol(/Çekiciye fazla yük biniyor/.test(await e.p.textContent('#alerts')), 'çeki pimi uyarısı yok'); await e.resim('ceki-pimi'); const x0 = Math.min(...d.plan.blocks.map((b) => b.x)); await e.bas('[data-act="fixShift"]'); d = await e.bir('yük kapıya kaydı', { sira: false }); e.ol(Math.min(...d.plan.blocks.map((b) => b.x)) > x0 + 1, 'kaymadı'); e.ol(!/Çekiciye fazla/.test(await e.p.textContent('#alerts')), 'uyarı kalkmadı');
    await e.ac(PC); await e.bas('[data-act="addItemNew"]'); await e.bas('[data-act="sampleNew"]'); await e.mal({ tur: 'palet', ad: 'Mermer', l: 120, w: 80, h: 90, adet: 1, kg: 1800, yeniDurak: 'Köln' }, { acik: true }); await e.bir('tek palet'); await e.bas('[data-tab="ozet"]'); if (await e.p.locator('[data-act="fixCenter"]').count()) { await e.bas('[data-act="fixCenter"]'); d = await e.bir('yük ortalandı', { sira: false }); const b = d.plan.blocks[0]; e.ol(Math.abs(b.y + b.dy / 2 - 120) < 3, 'ortada değil ' + b.y); } else e.ol(false, '"Yükü ortala" yok');
  },

  // Sayfa kendiliğinden yenilenirse yarım kalan pencere yazılanlarla geri gelir
  async yarim(e) {
    const yenile = async () => { await e.p.reload(); await e.p.waitForFunction(() => window.__tir && window.__tir.ST.plan && !window.__tir.ST.plan.busy); };
    await e.ac(); await e.mal({ kod: 'YRM-1', ad: 'Yarım kalan', firma: 'Deneme AŞ', l: 55, w: 45, h: 35, adet: 12 }, { durak: 1, birak: true }); await yenile();
    e.ol(await e.p.inputValue('#f-name') === 'Yarım kalan' && await e.p.inputValue('#f-code') === 'YRM-1' && await e.p.inputValue('#f-l') === '55' && await e.p.inputValue('#f-qty') === '12', 'yazılanlar geri gelmedi'); await e.resim('geri-geldi');
    await e.yaz('#f-kg', 9); await e.bas('[data-act="itSave"]'); const d = await e.bir('yarım kalan mal eklendi', { serit: /558/ }); const it = d.model.items.find((x) => x.code === 'YRM-1'); e.ol(it && it.kg === 9 && it.stop === d.model.stops[1].id, 'mal başka durağa ya da eksik eklendi');
    await yenile(); e.ol(await e.p.locator('#modal').isHidden(), 'kapatılan pencere geri açıldı');
    await e.bas('.good .g-main'); await e.yaz('#f-qty', 77); await yenile(); e.ol(await e.p.inputValue('#f-qty') === '77', 'düzenlenen adet geri gelmedi'); await e.bas('[data-act="itSave"]'); await e.bir('yenileme sonrası adet değişti');
    await e.bas('[data-act="import"]'); await e.yaz('#impText', 'Mal\tÖlçü\tAdet\nKutu\t40x40x40\t10'); await yenile(); e.ol(/Kutu\t40x40x40/.test(await e.p.inputValue('#impText')), 'yapıştırılan liste geri gelmedi');
    await e.bas('[data-act="impParse"]'); await yenile(); await e.bas('[data-act="impApply"]'); await e.bir('eşleştirme penceresi geri geldi');
    // Claude'da yayınlanan sayfa: durumu sayfa değil, görüntüleyici taşır
    await e.p.addInitScript(() => { const g = JSON.parse(localStorage.getItem('sina') || 'null'); sessionStorage.clear(); window.claude = { use: async () => null, hot: { snapshot(f) { window.__al = f; }, ready(f) { setTimeout(() => f(g || {}), 50); } } }; });
    await yenile(); await e.bas('[data-act="addItem"]'); await e.yaz('#f-name', 'Sürüm değişti'); await e.p.evaluate(() => localStorage.setItem('sina', JSON.stringify(window.__al()))); await yenile(); await e.p.waitForSelector('#f-name', { timeout: 5000 }); e.ol(await e.p.inputValue('#f-name') === 'Sürüm değişti', 'yeni sürüme geçerken form boşaldı');
  },

  // Yuvarlak mal kutu değil silindir çizilir; parçalar tek tek sayılır
  async yuvarlak(e) {
    await e.ac(); await e.bas('[data-act="addItemNew"]'); await e.bas('[data-act="sampleNew"]');
    await e.mal({ tur: 'diger', sekil: 'silindir', kod: 'TOP-1', ad: 'Kumaş topu', firma: 'Birinci Tekstil', l: 150, w: 35, adet: 60, kg: 22, yeniDurak: 'Köln' }, { acik: true }); let d = await e.bir('kumaş topu', { serit: /60 parçanın hepsi tırda/ });
    e.ol(d.cizim.blocks.every((b) => b.rnd !== null), 'rulo kutu çizildi');
    await e.mal({ tur: 'diger', sekil: 'silindir', ad: 'Halı rulosu', l: 230, w: 30, adet: 40, kg: 35 }, { durak: 0 }); d = await e.bir('iki çeşit rulo');
    e.ol(d.cizim.blocks.some((b) => b.rnd === 1), 'enine yatan rulo yok, eksen denenmedi'); await e.p.waitForTimeout(2600); await e.resim('sade');
    await e.bas('[data-act="view"][data-v="side"]'); await e.p.waitForTimeout(500); await e.resim('yandan'); await e.bas('[data-act="view"][data-v="3d"]');
    await e.p.evaluate(() => __tir.setStep(1)); await e.p.waitForTimeout(400); await e.resim('adim'); await e.p.evaluate(() => __tir.setStep(0));
    await e.mal(YENI, { durak: 0 }); await e.bir('rulo ve koli birlikte'); await e.p.waitForTimeout(2600); await e.resim('karisik');
    await e.bas('[data-act="report"]'); await e.p.waitForFunction(() => { const r = __tir.rep(); return r && r.jpgs && !document.getElementById('repBtn').disabled; }, null, { timeout: 30000 });
    if (CEK) writeFileSync(join(CEK, 'yuvarlak-rapor.jpg'), Buffer.from((await e.p.evaluate(() => __tir.rep().jpgs[0].url)).split(',')[1], 'base64'));
    await e.bas('.dlg-h [data-act="closeModal"]');
    await e.mal({ tur: 'diger', sekil: 'silindir', ad: 'İnce boru', l: 100, w: 10, adet: 420, kg: 2 }, { durak: 0 }); await e.bir('500 rulo');
    await e.mal({ tur: 'diger', sekil: 'silindir', ad: 'Bobin', l: 40, w: 20, adet: 700, kg: 2 }, { durak: 0 }); d = await e.bir('1200 rulo kutu çizilir');
  },

  async foto(e) {
    await e.ac(); const png = Buffer.from(await e.p.evaluate(() => { const c = document.createElement('canvas'); c.width = 640; c.height = 480; const x = c.getContext('2d'); x.fillStyle = '#3a7'; x.fillRect(0, 0, 640, 480); x.fillStyle = '#fff'; x.fillRect(200, 150, 240, 180); return c.toDataURL('image/png').split(',')[1]; }), 'base64'), dosya = { name: 'yuk.png', mimeType: 'image/png', buffer: png };
    await e.bas('[data-tab="yukleme"]'); await e.p.evaluate(() => __tir.setStep(2)); await e.bas('#stepCard [data-act="fotoAdd"]'); await e.p.setInputFiles('#fotoIn', dosya); await e.p.waitForFunction(() => /1 fotoğraf/.test(document.getElementById('stepCard').textContent), null, { timeout: 8000 }); await e.resim('adimda');
    await e.p.reload(); await e.p.waitForFunction(() => window.__tir); await e.bas('[data-tab="ozet"]'); await e.p.waitForFunction(() => /Fotoğraflar \(1\)/.test(document.querySelector('#sheet-ozet [data-act="fotoOpen"]').textContent), null, { timeout: 3000 }).catch(() => e.ol(false, 'sayfa yenilenince Özet\'te fotoğraf sayısı yok')); await e.bas('#sheet-ozet [data-act="fotoOpen"]'); await e.p.waitForFunction(() => document.querySelectorAll('.dlg img').length === 1, null, { timeout: 8000 }); e.ol(/Adım 2/.test(await e.p.textContent('.dlg')), 'fotoğrafın adımı yazmıyor'); await e.bas('.dlg-h [data-act="closeModal"]');
    await e.bas('[data-act="report"]'); await e.p.waitForFunction(() => { const r = __tir.rep(); return r && r.jpgs && !document.getElementById('repBtn').disabled; }, null, { timeout: 30000 }); const boy = () => e.p.evaluate(() => __tir.rep().jpgs.reduce((a, j) => a + j.url.length, 0)), n0 = await boy(); await e.bas('[data-act="repFoto"]'); await e.p.waitForFunction((n) => { const r = __tir.rep(); return r && r.jpgs && !document.getElementById('repBtn').disabled && r.jpgs.reduce((a, j) => a + j.url.length, 0) < n; }, n0, { timeout: 10000 }); e.ol(true, ''); await e.bas('.dlg-h [data-act="closeModal"]');
    await e.bas('#sheet-ozet [data-act="fotoOpen"]'); await e.bas('[data-act="fotoDel"]'); await e.bas('[data-act="confirmOk"]'); await e.p.waitForFunction(() => !document.querySelectorAll('.dlg img').length, null, { timeout: 8000 }); e.ol(true, '');
  },

  async yedek(e) {
    await e.ac(); await e.mal(YENI, { durak: 0 }); await e.bas('#saveBtn'); if (await e.p.locator('#askIn').count()) await e.bas('[data-act="confirmOk"]');
    await e.bas('[data-tab="dorse"]'); await e.p.fill('#sheet-dorse input[data-f="L"], #sheet-dorse input[data-k="L"], #t-L', '1340'); await e.p.keyboard.press('Tab'); await e.p.waitForTimeout(500); let d = await e.bir('dorse boyu 1340'); e.ol(d.model.truck.L === 1340, 'dorse boyu işlemedi ' + d.model.truck.L); await e.bas('[data-act="saveTruck"]'); await e.yaz('#askIn', 'Bizim dorse'); await e.bas('[data-act="confirmOk"]'); await e.bas('#saveBtn'); if (await e.p.locator('#askIn').count()) await e.bas('[data-act="confirmOk"]');
    await e.bas('[data-act="records"]'); await e.p.evaluate(() => document.querySelectorAll('.dlg details').forEach((x) => { x.open = true; })); const [f] = await Promise.all([e.p.waitForEvent('download'), e.bas('[data-act="backup"]')]); const y = readFileSync(await f.path(), 'utf8'), o = JSON.parse(y); e.ol(o.plans.length === 1 && o.trucks.length === 1 && o.templates.length === 1, 'yedekte eksik kayıt ' + [o.plans.length, o.trucks.length, o.templates.length]);
    await e.ac(); await e.bas('[data-act="records"]'); await e.p.setInputFiles('#bkIn', { name: 'y.json', mimeType: 'application/json', buffer: Buffer.from(y) }); await e.bas('[data-act="confirmOk"]'); await e.p.evaluate(() => document.querySelectorAll('.dlg details').forEach((x) => { x.open = true; })); await e.resim('geri-yuklendi'); await e.bas('[data-act="useTruck"]'); d = await e.bir('yedekten dorse'); e.ol(d.model.truck.L === 1340 && d.model.truck.name === 'Bizim dorse', 'dorse gelmedi'); await e.bas('[data-act="goodsBook"]'); if (await e.p.locator('[data-act="sampleKeep"]').count()) await e.bas('[data-act="sampleKeep"]'); await e.bas('.goodsl .pk'); e.ol(await e.p.inputValue('#f-code') === 'YNI-1', 'yedekten mal gelmedi');
    await e.p.setInputFiles('#bkIn', { name: 'bozuk.json', mimeType: 'application/json', buffer: Buffer.from('{"a":1}') }); await e.p.waitForTimeout(150); e.ol(/yedeği değil/.test(await e.p.textContent('#toast')), 'bozuk yedek uyarısı yok');
  },

  // 3 boyutlu görünüm açılamayan cihaz: üstten ve yandan çizim, liste ve hesap yine çalışır
  async uc3bYok(e) {
    await e.ac(TEL, null, true); await e.p.waitForTimeout(200); e.ol(/3 boyutlu görünüm açılamadı/.test(await e.p.textContent('#banner')), 'açıklama yok'); await e.resim('duz'); await e.mal(YENI, { durak: 0 }); const k = await e.p.evaluate(() => ({ c: __tir.check(), s: document.getElementById('line').innerText })); e.ol(!k.c.err && /566/.test(k.s), 'düz görünümde ' + JSON.stringify(k)); await e.bas('#namesBtn'); await e.p.waitForTimeout(150); await e.resim('duz-isimsiz'); await e.bas('[data-act="report"]'); await e.p.waitForFunction(() => { const r = __tir.rep(); return r && r.jpgs && !document.getElementById('repBtn').disabled; }, null, { timeout: 30000 }); e.ol(await e.p.evaluate(() => __tir.rep().jpgs.length) >= 2, 'rapor çıkmadı');
  },

  async buyukListe(e) {
    const satir = ['Mal kodu\tMal adı\tFirma\tBoy\tEn\tYükseklik\tAdet\tKg\tDurak']; let s = 7; const r = (a, b) => { s = (s * 1103515245 + 12345) & 0x7fffffff; return a + s % (b - a + 1); }; for (let i = 0; i < 70; i++) satir.push(['K-' + i, 'Mal ' + i, 'Firma ' + r(1, 9), r(30, 70), r(25, 50), r(20, 50), r(2, 14), r(3, 20), 'Durak ' + r(1, 6)].join('\t'));
    await e.ac(); await e.bas('[data-act="import"]'); await e.bas('[data-act="sampleNew"]'); await e.yaz('#impText', satir.join('\n')); await e.bas('[data-act="impParse"]'); await e.bas('[data-act="impApply"]'); await e.bir('70 kalem');
    await e.mal(YENI, { durak: 2 }); await e.bir('70 kalemden sonra bir mal'); await e.p.evaluate(() => { __tir.setStep(1); document.querySelector('[data-act="done"]').click(); __tir.setStep(0); }); await e.mal({ ...YENI, kod: 'YNI-2', ad: 'Sonradan gelen' }, { durak: 0 }); await e.bir('büyük listede yükleme başlamışken ekleme', { sira: false });
  },

  // Kumaş topu (tek, paket, paletli), çuval ve demir formdan eklenir: ölçü alanları türe göre değişir, 3B'de rolikler tek tek görünür
  async rolikEkle(e) {
    await e.ac(); await e.bas('text=Kendi yükümü gir'); const alan = () => e.p.evaluate(() => ['f-l', 'f-w', 'f-h', 'f-cik'].filter((k) => document.getElementById(k)).join());
    const ekle = async (o, alanlar, hesap, ek = {}) => {
      await e.mal(o, { birak: true, ...ek }); e.ol(await alan() === alanlar, o.ad + ' formundaki ölçüler: ' + await alan()); await e.p.waitForFunction((r) => new RegExp(r).test(document.getElementById('f-calc').textContent), hesap, { timeout: 4000 }).catch(() => {});
      const y = await e.p.textContent('#f-calc'); e.ol(new RegExp(hesap).test(y), o.ad + ' hesabı: ' + y); await e.bas('[data-act="itSave"]'); return e.bir(o.ad + ' eklendi', { serit: /hepsi tırda/ });
    };
    await ekle({ tur: 'demir', ad: 'Kutu profil', l: 600, w: 20, h: 20, adet: 12, kg: 150, cik: 5 }, 'f-l,f-w,f-h,f-cik', '12 yan yana', { acik: await e.p.locator('#f-qty').count() > 0 });
    let d = await e.bir('demir yerde'); e.ol(d.plan.blocks.length === 1 && d.plan.blocks[0].nz === 1 && d.plan.blocks[0].ny === 12, 'demir yere yan yana serilmedi: ' + JSON.stringify(d.plan.blocks.map((b) => [b.nx, b.ny, b.nz])));
    await ekle({ tur: 'palet', ad: 'Paletli mal', l: 120, w: 80, h: 100, adet: 8, kg: 250 }, 'f-l,f-w,f-h', '2 kat'); d = await e.bir('palet demirin üstünde'); e.ol(d.plan.blocks.some((b) => b.z === 20) && d.sab.takoz.some((t) => t.tur === 'altlik' && t.dz === 5), 'palet demirin üstüne konmadı ya da çıkıntı için altlık yok');
    await ekle({ tur: 'rolik', sekil: 'tek', ad: 'Kumaş topu', kod: 'TOP-28', l: 160, w: 28, adet: 60, kg: 30 }, 'f-l,f-w', 'Birbirinin arasına oturtunca 160 cm boya \\d+ rolik sığar');
    await ekle({ tur: 'rolik', sekil: 'paket', ad: 'Streçli top', l: 150, w: 45, adet: 10, kg: 60 }, 'f-l,f-w', '\\d+ paket sığar');
    await ekle({ tur: 'rolik', sekil: 'paletli', ad: 'Paletli top', l: 160, w: 120, h: 130, adet: 4, kg: 600 }, 'f-l,f-w,f-h', '2 yan yana × 2 kat = 4 palet');
    await ekle({ tur: 'cuval', ad: 'Kırpıntı', l: 90, w: 60, h: 40, adet: 20, kg: 25 }, 'f-l,f-w,f-h', '\\d+ çuval'); await e.resim('hepsi');
    d = await e.bir('altı tür bir arada'); e.ol(d.model.items.map((i) => i.kind + ':' + i.shape).join() === 'demir:uzun,palet:kutu,rolik:tek,rolik:paket,rolik:paletli,cuval:kutu', d.model.items.map((i) => i.kind + ':' + i.shape).join()); e.ol(d.model.items[2].h === 28 && d.model.items[0].cik === 5, 'çap ya da çıkıntı yazılmadı');
    const l = await e.p.evaluate(() => [...document.querySelectorAll('#sheet-mallar .good')].map((g) => g.innerText).join('\n')); e.ol(/160 cm, çap 28 cm/.test(l) && /ucunda 5 cm çıkıntı/.test(l) && /10\s*paket/.test(l) && /20\s*çuval/.test(l), 'liste yazıları: ' + l);
    // tekten pakete, paketten palete geçince ölçü alanları değişir; başka türe dönünce koli olur
    await e.bas('.g-main >> nth=2'); await e.bas('[data-act="itShape"][data-k="paletli"]'); e.ol(await alan() === 'f-l,f-w,f-h', 'paletliye geçince yükseklik sorulmuyor'); await e.yaz('#f-w', 100); await e.yaz('#f-h', 120); await e.yaz('#f-qty', 3); await e.bas('[data-act="itSave"]'); d = await e.bir('top paletli yapıldı'); e.ol(d.model.items[2].shape === 'paletli' && d.model.items[2].h === 120, 'biçim değişmedi');
    await e.bas('.g-main >> nth=2'); await e.bas('[data-act="itKind"][data-k="koli"]'); await e.bas('[data-act="itSave"]'); d = await e.bir('rolik koliye çevrildi'); e.ol(d.model.items[2].shape === 'kutu' && d.model.items[2].kind === 'koli', 'koliye dönmedi: ' + d.model.items[2].shape);
  },

  // Sabitleme bölümü: satırlar hesabın aynısıdır, dokununca yalnız o parçalar 3B'de kalır ve kabinden kaç cm olduğu yazar; adıma göre konmuş olanlar görünür
  async sabitleme(e) {
    const TUR = ['direk', 'girgir', 'stanga', 'takoz', 'altlik'], ciz = () => e.p.evaluate(() => { __tir.ST.viewer.render(); return __tir.ST.viewer.sabitler(); });
    const say = (S, up) => { const n = {}, var_mi = (s) => !up || s <= up, ekle = (t) => { n[t] = (n[t] || 0) + 1; }; S.direk.forEach((q) => var_mi(q.once) && ekle('direk')); S.girgir.forEach((q) => var_mi(q.sonra) && ekle('girgir')); S.stanga.forEach((q) => var_mi(q.once || q.sonra) && ekle('stanga')); S.takoz.forEach((q) => var_mi(q.once) && ekle(q.tur)); return n; }, ayni = (a, b) => TUR.every((t) => (a[t] || 0) === (b[t] || 0));
    for (const ad of Object.keys(DENEME)) {
      await e.ac(ad === 'karisik' ? PC : TEL); await e.yukle(ad); const d = await e.bir(ad, { serit: /hepsi tırda/ }), S = d.sab, hep = say(S); await e.bas('[data-tab="sabit"]'); let c = await ciz(); e.ol(ayni(c.n, hep) && c.cati, ad + ' 3B: ' + JSON.stringify(c.n) + ' / ' + JSON.stringify(hep)); await e.resim(ad);
      const R = await e.p.evaluate(() => [...document.querySelectorAll('.sbr')].map((r) => ({ k: r.getAttribute('data-k'), n: +r.querySelector('.n').textContent.replace(/\D/g, ''), y: r.innerText }))), top = {}; R.forEach((r) => { const t = r.k.split('-')[1]; top[t] = (top[t] || 0) + r.n; }); e.ol(ayni(top, hep), ad + ' satırların toplamı ' + JSON.stringify(top) + ' / ' + JSON.stringify(hep)); e.ol(!/undefined|NaN|\[object/.test(R.map((r) => r.y).join()), 'bozuk yazı');
      for (const r of R) {
        await e.bas0('.sbr[data-k="' + r.k + '"]'); c = await ciz(); const t = r.k.split('-')[1], up = await e.p.evaluate(() => __tir.ST.ui.upTo); e.ol(c.on && Object.keys(c.n).join() === t && c.n[t] === r.n && up === parseInt(r.k, 10), ad + ' ' + r.k + ' öne çıkmadı ' + JSON.stringify(c.n));
        if (!/takoz|altlik/.test(t)) { const y = [...new Set((r.y.match(/kabinden ([\d., ve]+) cm/) || ['', ''])[1].split(/, | ve /))].sort().join(); e.ol(y && [...new Set(c.uzak.map((x) => String(x).replace(/[^\d.,]/g, '')))].sort().join() === y, ad + ' ' + r.k + ' uzaklık 3B\'de ' + JSON.stringify(c.uzak) + ', satırda ' + y); }
      }
      await e.resim(ad + '-satir'); await e.bas0('[data-act="sabAll"]'); c = await ciz(); e.ol(ayni(c.n, hep) && !c.on, ad + ' "Hepsi" geri getirmedi');
      for (const k of [1, Math.ceil(d.plan.blocks.length / 2)]) { await e.p.evaluate((i) => { document.querySelector('[data-tab="yukleme"]').click(); __tir.setStep(i); }, k); c = await ciz(); e.ol(ayni(c.n, say(S, k)), ad + ' adım ' + k + ': ' + JSON.stringify(c.n) + ' / ' + JSON.stringify(say(S, k))); } await e.p.evaluate(() => __tir.setStep(0));
    }
    // dorse ayarı değişince yeniden hesaplanır: tek direk yetsin, çadır demiri kaydedilsin, kapalı kasada direk olmaz
    await e.yukle('karisik'); let d = await e.bir('iki direk'); const iki = d.sab.direk.length; await e.bas('[data-tab="dorse"]'); await e.kat('fCadir'); await e.bas('[data-act="destek"][data-k="1"]'); d = await e.bir('tek direk'); e.ol(d.sab.direk.length < iki && d.sab.direk.length > 0, 'direk sayısı ' + iki + ' → ' + d.sab.direk.length);
    await e.bas('#fCadir [data-act="truckToggle"][data-k="tente"]'); d = await e.bir('kapalı kasa'); e.ol(!d.model.truck.tente && !d.sab.direk.length && d.sab.girgir.length > 0, 'kapalı kasada direk var'); await e.bas('[data-tab="sabit"]'); e.ol(!(await ciz()).cati && !/Direk,/.test(await e.p.textContent('#sheet-sabit')), 'kapalı kasada çadır iskeleti ya da direk satırı var');
    // "3B'de göster" kapanınca parçalar gider, açılınca gelir; rolik ve demir yokken bölüm bunu söyler
    await e.bas('[data-act="sabGoster"]'); e.ol(!Object.keys((await ciz()).n).length, 'kapatınca parçalar duruyor'); await e.bas('[data-act="sabGoster"]'); e.ol((await ciz()).n.girgir > 0, 'açınca parçalar gelmedi');
    await e.p.evaluate(() => { const m = __tir.ST.model; m.items = [Object.assign(m.items[0], { kind: 'koli', shape: 'kutu', l: 60, w: 40, h: 40, qty: 2 })]; __tir.recalc(); __tir.renderAll(); }); await e.bir('iki koli'); e.ol(/Konacak bir şey çıkmadı/.test(await e.p.textContent('#sheet-sabit')), 'boş yazısı yok');
  },

  // Rolik elle taşınmaz, kutu taşınınca rolikler yeniden oturur; yüklenmiş rolik yerinden oynamaz
  async rolikElle(e) {
    const iz = (d, f) => d.plan.blocks.filter(f || (() => true)).map((b) => [b.item, b.x, b.y, b.z, b.n, b.rl || 0].join()).sort().join('\n'), adim = (d, f) => d.plan.blocks.filter(f).map((b) => b.step).sort((a, b) => a - b);
    await e.ac(PC); await e.yukle('paletli'); let d = await e.bir('başlangıç'); const once = d, rol = adim(d, (b) => b.rl), kutu = adim(d, (b) => !b.rl); e.ol(rol.length > 1 && kutu.length > 0, 'deneme yükü beklendiği gibi değil');
    await e.p.evaluate((k) => { document.querySelector('[data-tab="yukleme"]').click(); __tir.setStep(k); }, rol[0]); let y = await e.p.innerText('#sheet-yukleme'); e.ol(/elle taşınmaz/.test(y) && !await e.p.locator('[data-act="slide"],[data-act="cut"],[data-act="rotate"]').count(), 'rolik adımında taşıma düğmesi var'); await e.resim('rolik-adimi');
    // son palet kapıya doğru kaydırılır: yanındaki rolikler yeni duruma göre baştan yığılır, geri alınca eskisi gelir
    await e.p.evaluate((k) => __tir.setStep(k), kutu[kutu.length - 1]); await e.bas0('[data-act="slide"][data-d="1,0"]'); d = await e.bir('palet kaydı', { sira: false }); e.ol(d.plan.manual && iz(d) !== iz(once), 'palet kaymadı'); await e.resim('palet-kaydi');
    await e.p.evaluate(() => { const b = document.querySelector('[data-act="undo"]'); b.click(); }); d = await e.bir('geri alındı', { sira: false }); e.ol(iz(d) === iz(once), 'geri alınca eski düzen gelmedi');
    // ilk adımlar yüklenir (içinde rolik de var), sonra adet değişir ve yeni mal gelir: yüklenmiş olanlar yerinde kalır
    const son = rol[1]; await e.p.evaluate((n) => { for (let i = 1; i <= n; i++) { __tir.setStep(i); document.querySelector('[data-act="done"]').click(); } __tir.setStep(0); }, son); d = await e.bir('yarısı yüklendi', { sira: false }); const yuklu = (x) => iz(x, (b) => x.plan.done[b.id]), ilk = yuklu(d); e.ol(Object.keys(d.plan.done).length === son, 'yüklenen adım sayısı ' + Object.keys(d.plan.done).length);
    await e.bas('[data-tab="mallar"]'); await e.mal({ tur: 'rolik', sekil: 'tek', ad: 'Sonradan gelen top', l: 170, w: 22, adet: 25, kg: 20 }, { durak: 0 }); d = await e.bir('sonradan rolik geldi', { sira: false }); e.ol(yuklu(d) === ilk, 'yüklenmiş mal oynadı'); e.ol(d.plan.blocks.filter((b) => b.item === d.model.items[3].id).reduce((a, b) => a + b.n, 0) === 25, 'yeni rolik konmadı'); await e.resim('sonradan');
    await e.p.evaluate(() => { const m = __tir.ST.model; document.querySelectorAll('.g-main')[1].click(); }); await e.yaz('#f-qty', 20); await e.bas('[data-act="itSave"]'); d = await e.bir('adet azaldı', { sira: false }); e.ol(yuklu(d) === ilk || d.plan.blocks.filter((b) => b.item === d.model.items[1].id).reduce((a, b) => a + b.n, 0) === 20, 'azalan adet tutmuyor');
    // yeniden hesaplat: yüklenmişler yine yerinde
    await e.p.reload(); await e.p.waitForFunction(() => window.__tir && __tir.ST.plan && __tir.ST.model.name === 'paletli'); const g = await e.bir('yenilenince', { sira: false }); e.ol(iz(g) === iz(d) && JSON.stringify(g.plan.done) === JSON.stringify(d.plan.done), 'yenilenince düzen değişti');
  },

  // Rolikli plan bağlantıyla, karekodla, plan koduyla, Excel'le, kayıtla ve yedekle gidip gelir
  async rolikGider(e) {
    const fark = (a, b, ne) => { let i = 0; while (i < a.length && a[i] === b[i]) i++; e.ol(a === b, ne + ': …' + a.slice(Math.max(0, i - 40), i + 80) + '… → …' + b.slice(Math.max(0, i - 40), i + 80)); }, oz = (d) => { const no = (id, l) => l.findIndex((x) => x.id === id), m = d.model, s = (k, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.keys(v).sort().map((a) => [a, v[a]])) : v); return JSON.stringify({ dorse: m.truck, kural: m.rules, durak: m.stops.map((x) => [x.name, x.code]), mal: m.items.map((x) => ({ ...x, id: 0, stop: no(x.stop, m.stops) })), blok: d.plan.blocks.map((b) => ({ ...b, id: d.plan.done[b.id] ? 'yüklendi' : 0, item: no(b.item, m.items) })), sab: { ...d.sab, stanga: d.sab.stanga.map((q) => ({ ...q, kim: no(q.kim, m.items) })) }, elle: !!d.plan.manual }, s); };
    const link = () => e.p.evaluate(() => __tir.link().then((r) => ({ url: r.url, v: r.kare && r.kare.v }))), geldi = (ad) => e.p.waitForFunction((a) => window.__tir && __tir.ST.plan && __tir.ST.model.name === a, ad);
    for (const ad of Object.keys(DENEME)) {
      await e.ac(); await e.yukle(ad); let d = await e.bir(ad + ' gönderilecek'), l = await link(), kod = await e.p.evaluate(() => __tir.code()); e.ol(l.url.length < 500 && l.v > 0 && l.v < 15, ad + ' bağlantısı ' + l.url.length + ' karakter, karekod ' + l.v);
      await e.ac(TEL, null, false, l.url); await geldi(ad); fark(oz(d), oz(await e.bir(ad + ' bağlantıyla geldi')), ad + ' bağlantıyla aynı gelmedi');
      await e.ac(); await e.bas('[data-act="records"]'); await e.kat('kAkt'); await e.bas('[data-act="pasteCode"]'); await e.yaz('#askIn', kod); await e.bas('[data-act="confirmOk"]'); await geldi(ad); fark(oz(d), oz(await e.bir(ad + ' kodla geldi')), ad + ' plan koduyla aynı gelmedi');
      // yarısı yüklenmiş: roliklerin yeri tek tek yazılır
      await e.p.evaluate(() => { const n = Math.ceil(__tir.ST.plan.blocks.length / 2); for (let i = 1; i <= n; i++) { __tir.setStep(i); document.querySelector('[data-act="done"]').click(); } __tir.setStep(0); }); d = await e.bir(ad + ' yarısı yüklü', { sira: false }); l = await link(); await e.ac(TEL, null, false, l.url); await geldi(ad); fark(oz(d), oz(await e.bir(ad + ' yarısı yüklü geldi', { sira: false })), ad + ' yarısı yüklü plan aynı gelmedi');
      // kaydet, sil baştan aç; yedekle, boş telefona yükle
      await e.bas('[data-act="save"]'); const yedek = await e.p.evaluate(() => __tir.Store.list('plans').length); e.ol(yedek === 1, 'kaydedilmedi'); await e.p.reload(); await geldi(ad); fark(oz(d), oz(await e.bir(ad + ' kayıttan', { sira: false })), ad + ' kayıttan aynı gelmedi');
    }
    // Excel: tür, biçim, çap ve çıkıntı da gider; "Sabitleme" sayfası da vardır
    for (const ad of Object.keys(DENEME)) {
      await e.ac(PC); await e.yukle(ad); const d = await e.bir(ad + ' Excel\'e'); await e.bas('[data-act="report"]'); const [f] = await Promise.all([e.p.waitForEvent('download', { timeout: 30000 }), e.bas('.dlg [data-act="repXlsx"]')]), dosya = readFileSync(await f.path()); e.ol(await e.p.evaluate(() => __tir.ST.model.items.length) === d.model.items.length, 'rapor listeyi değiştirdi');
      await e.ac(); await e.bas('[data-act="import"]'); await e.bas('[data-act="sampleNew"]'); await e.p.setInputFiles('#fileIn', { name: 'liste.xlsx', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', buffer: dosya }); await e.p.waitForSelector('#impPrev', { timeout: 20000 }); await e.bas('[data-act="impApply"]'); const g = await e.bir(ad + ' Excel\'den');
      const sade = (m) => m.stops.flatMap((s) => m.items.filter((i) => i.stop === s.id).map((i) => [i.name, i.kind, i.shape, i.l, i.w, i.h, i.qty, i.kg, i.cik, s.name].join('|'))).join('\n'); e.ol(sade(d.model) === sade(g.model), ad + ' Excel gidiş dönüşü:\n' + sade(d.model) + '\n→\n' + sade(g.model));
    }
    // elle yazılmış liste: rolik çapla, çuval ve demir türüyle; tür yazmıyorsa çapı olan mal roliktir
    await e.ac(); await e.bas('[data-act="import"]'); await e.bas('[data-act="sampleNew"]'); await e.yaz('#impText', 'Mal\tTür\tBoy\tEn\tYükseklik\tÇap\tÇıkıntı\tAdet\tKg\nKumaş\tRolik\t160\t\t\t28\t\t40\t30\nStreçli\tRolik paketi\t150\t\t\t45\t\t6\t60\nPaletli top\tPaletli rolik\t160\t120\t130\t\t\t2\t600\nTürsüz top\t\t170\t\t\t22\t\t10\t20\nKırpıntı\tÇuval\t90\t60\t40\t\t\t12\t25\nProfil\tDemir\t600\t20\t30\t\t5\t8\t100\nBoru\tBoru\t300\t20\t20\t\t\t4\t40');
    await e.bas('[data-act="impParse"]'); e.ol(/Rolik 160 × Ø28|160 cm, çap 28/.test(await e.p.textContent('#impPrev')), 'önizleme: ' + await e.p.textContent('#impPrev')); await e.bas('[data-act="impApply"]'); const d = await e.bir('elle yazılmış liste');
    const oku = d.model.items.map((i) => [i.name, i.kind, i.shape, i.l, i.w, i.h, i.cik].join(' ')).join(' | '); e.ol(oku === 'Kumaş rolik tek 160 28 28 0 | Streçli rolik paket 150 45 45 0 | Paletli top rolik paletli 160 120 130 0 | Türsüz top rolik tek 170 22 22 0 | Kırpıntı cuval kutu 90 60 40 0 | Profil demir uzun 600 20 30 5 | Boru diger kutu 300 20 20 0', oku);
  },

  // Yükleme raporu: her adımın altında sabitleme işi üç dilde de yazar
  async rolikRapor(e) {
    await e.ac(PC); await e.yukle('demirli'); const S = (await e.bir('rapor')).sab; await e.bas('[data-act="report"]'); const AD = { tr: ['direk', 'gırgır', 'ştanga', 'takoz'], en: ['board', 'strap', 'load bar', 'block'], ru: ['стоек', 'ремн', 'штанг', 'подклад'] };
    for (const dil of ['tr', 'en', 'ru']) {
      await e.bas('[data-act="repLang"][data-k="' + dil + '"]'); await e.p.waitForFunction(() => { const r = __tir.rep(); return r && r.jpgs && !document.getElementById('repBtn').disabled; }, null, { timeout: 30000 });
      const D = await e.p.evaluate((d) => { const R = __tir.reportData(null, d); return { say: R.sabitSay, adim: R.steps.map((s) => [s.once, s.sonra]), uyari: R.alerts, sayfa: __tir.rep().jpgs.length }; }, dil), y = JSON.stringify(D.adim).toLowerCase() + JSON.stringify(D.say).toLowerCase();
      e.ol(D.sayfa >= 3, dil + ' raporu ' + D.sayfa + ' sayfa'); e.ol(!/undefined|nan[^a-z]|\[object/i.test(y), dil + ' raporunda bozuk yazı'); AD[dil].forEach((a) => e.ol(y.includes(a), dil + ' raporunda "' + a + '" yok: ' + JSON.stringify(D.say))); e.ol(JSON.stringify(D.say).includes(String(S.direk.length)), dil + ' raporunda direk sayısı yok');
      if (CEK) { const j = await e.p.evaluate(() => __tir.rep().jpgs.map((x) => x.url)); j.forEach((u, i) => writeFileSync(join(CEK, 'rolikrapor-' + dil + '-' + (i + 1) + '.jpg'), Buffer.from(u.split(',')[1], 'base64'))); }
    }
    const [f] = await Promise.all([e.p.waitForEvent('download'), e.bas('[data-act="repPdf"]')]); e.ol(readFileSync(await f.path()).subarray(0, 5).toString() === '%PDF-', 'PDF değil');
  },

  async rapor(e) {
    await e.ac(PC); await e.mal({ tur: 'ozel', ad: 'Makine', kod: 'MK-1', firma: 'Deneme AŞ', l: 200, w: 120, h: 150, adet: 1, kg: 1500 }, { durak: 2 }); await e.bas('[data-act="report"]');
    for (const dil of ['tr', 'en', 'ru']) { await e.bas('[data-act="repLang"][data-k="' + dil + '"]'); await e.p.waitForFunction(() => { const r = __tir.rep(); return r && r.jpgs && !document.getElementById('repBtn').disabled; }, null, { timeout: 30000 }); const n = await e.p.evaluate(() => { const D = __tir.reportData(null, document.querySelector('[data-act="repLang"][aria-pressed="true"]').getAttribute('data-k')); return { s: __tir.rep().jpgs.length, adim: D.steps.length, yazi: JSON.stringify([D.steps.map((x) => [x.name, x.ids, x.spec]), D.notes, D.alerts]) }; }); e.ol(n.s >= 2 && n.yazi.includes('KZK-41') && n.yazi.includes('Örnek Triko'), dil + ' raporunda kod/firma yok'); e.ol(!/undefined|NaN|\[object/.test(n.yazi), dil + ' raporunda bozuk yazı'); if (CEK) { const j = await e.p.evaluate(() => __tir.rep().jpgs.map((x) => x.url)); const { writeFileSync } = await import('node:fs'); j.forEach((u, i) => writeFileSync(join(CEK, 'rapor-' + dil + '-' + (i + 1) + '.jpg'), Buffer.from(u.split(',')[1], 'base64'))); } }
    const [f] = await Promise.all([e.p.waitForEvent('download'), e.bas('[data-act="repPdf"]')]); e.ol(readFileSync(await f.path()).subarray(0, 5).toString() === '%PDF-', 'PDF değil');
    await e.bas('#labFold > summary'); const [g] = await Promise.all([e.p.waitForEvent('download'), e.bas('[data-act="labPdf"]')]); e.ol(readFileSync(await g.path()).subarray(0, 5).toString() === '%PDF-', 'etiket PDF değil');
  }
};

const istenen = process.argv.slice(2), isler = Object.keys(SENARYO).filter((k) => !istenen.length || istenen.includes(k)), sonuc = {};
async function kos() { while (isler.length) { const k = isler.shift(), e = new Ekran(k), t = Date.now(); try { await SENARYO[k](e); } catch (x) { e.hata.push('durdu: ' + String(x.stack || x).split('\n').slice(0, 6).join('\n')); try { await e.resim('DURDU'); } catch (y) {} } if (e.c) await e.c.close(); sonuc[k] = e; console.log((e.hata.length ? '✗ ' : '✓ ') + k + ' (' + e.n + ' denetim, ' + ((Date.now() - t) / 1000).toFixed(1) + ' sn)' + (e.hata.length ? '\n    ' + [...new Set(e.hata)].slice(0, 12).join('\n    ') : '')); } }
await Promise.all([kos(), kos(), kos(), kos()]);
await tarayici.close(); await anaSunucu.kapat();
const kotu = Object.values(sonuc).filter((e) => e.hata.length).length, top = Object.values(sonuc).reduce((a, e) => a + e.n, 0);
console.log(kotu ? kotu + ' senaryoda hata var' : 'Hepsi tamam: ' + Object.keys(sonuc).length + ' senaryo, ' + top + ' denetim');
process.exit(kotu ? 1 : 0);
