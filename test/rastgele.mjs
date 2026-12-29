/* Rastgele kullanım denetimi: ekranda görünen düğmelere ve alanlara gelişigüzel basar, her adımdan sonra 3B'nin listeyle birebir
   kaldığına, düzenin geçerli olduğuna ve sayfanın hata vermediğine bakar.
   Kullanım: node derle.mjs && node test/rastgele.mjs [ilk tohum] [tohum sayısı] [adım sayısı] */
import { createRequire } from 'node:module';
import http from 'node:http';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { dirname, join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
let pw; try { pw = require('playwright'); } catch (e) { pw = createRequire('/')('playwright'); }
const { check, sabitDenet, dorse, koseler, rng, DENEME } = require('./denetle.cjs');
const kok = join(dirname(fileURLToPath(import.meta.url)), '..'), S0 = +process.argv[2] || 1, NS = +process.argv[3] || 8, NA = +process.argv[4] || 120;
const TIP = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.wasm': 'application/wasm' };
const sunucu = http.createServer((q, r) => { let y = decodeURIComponent(q.url.split('?')[0]); if (y.endsWith('/')) y += 'index.html'; const f = join(kok, normalize(y)); if (!f.startsWith(kok) || !existsSync(f) || statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': TIP[extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' }); r.end(readFileSync(f)); });
await new Promise((ok) => sunucu.listen(0, '127.0.0.1', ok));
const ADRES = 'http://127.0.0.1:' + sunucu.address().port + '/', br = await pw.chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
// Dosya seçtiren, indiren ya da pencere açan düğmeler bu denetimin dışında (onlar ekran.mjs'de)
const ATLA = ['repPdf', 'repXlsx', 'repPrint', 'labPdf', 'labPrint', 'backup', 'restore', 'logoPick', 'fotoAdd', 'fotoOpen', 'impFile', 'scanCam', 'scanGal', 'archGo', 'big', 'report'];
const ADLAR = ['Kazak', 'Havlu', 'Halı 160x230', 'Profil demir', 'Kumaş topu', 'Çanta', 'Şişe "cam"', '<b>Kutu</b>', ''], FIRMA = ['Birinci Tekstil', 'Melis AŞ', '', 'Deneme & Oğulları'], KOD = ['KZK-1', 'HVL-2', '8690000123457', '', 'A/B-3'];
const sonuc = [], isler = [], sayim = {}; for (let i = 0; i < NS; i++) isler.push(S0 + i);
async function bir(tohum) {
  const r = rng(tohum * 7919), ri = (a, b) => a + Math.floor(r() * (b - a + 1)), sec = (a) => a[ri(0, a.length - 1)], hata = [], iz = [], tel = tohum % 3 !== 0;
  const c = await br.newContext(tel ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'tr-TR' } : { viewport: { width: 1440, height: 900 }, locale: 'tr-TR' }), p = await c.newPage();
  p.on('pageerror', (e) => hata.push('sayfa hatası: ' + String(e.stack || e).slice(0, 400))); p.on('console', (m) => { if (m.type() === 'error') hata.push('konsol: ' + m.text().slice(0, 200)); });
  await p.goto(ADRES, { waitUntil: 'load' }); await p.waitForFunction(() => window.__tir && window.__tir.ST.plan); let denetim = 0, once = null;
  // her ikinci tohum rolikli bir yükle başlar: dört örnek yükten biri, dorse ayarları da değişik
  if (tohum % 2 === 0) { const ad = Object.keys(DENEME)[(tohum / 2) % 4], m = DENEME[ad]; iz.push(ad); await p.evaluate(([d, tente, tek]) => { const M = __tir.ST.model; M.sample = false; M.stops = d.stops.map((s, i) => Object.assign({}, M.stops[i % M.stops.length], s)); M.items = d.items.map((x) => Object.assign({}, M.items[0], { note: '', firm: '', code: '', adrUn: '', adrCls: '' }, x)); Object.assign(M.rules, d.rules); M.truck.tente = tente; if (tek) M.truck.destek = 1; __tir.recalc(); __tir.renderAll(); }, [m, r() < 0.8, r() < 0.3]); await p.waitForFunction(() => !window.__tir.ST.plan.busy, null, { timeout: 20000 }); }
  for (let i = 0; i < NA && !hata.length; i++) {
    const zar = r(); let ne = '';
    if (zar < 0.34) {   // işe yarayan bir iş baştan sona: mal ekle/değiştir, adım yükle, elle taşı, geri al, listeyi yapıştır
      ne = await p.evaluate(([w, q, metin]) => {
        const $$ = (x) => [...document.querySelectorAll(x)].filter((e) => !e.disabled), bas = (x, k) => { const l = $$(x); if (!l.length) return false; l[Math.floor(k * l.length)].click(); return true; }, yaz = (id, v) => { const e = document.getElementById(id); if (e) { e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); } };
        const kapat = () => { for (let n = 0; n < 5 && !document.querySelector('#modal').hidden; n++) document.querySelector('.dlg-h [data-act="closeModal"]').click(); }, T = window.__tir, N = T.ST.plan.blocks.length;
        kapat();
        if (w < 0.4 || !N) {
          const yeni = w < 0.28 || !T.ST.model.items.length;
          if (!bas(yeni ? '[data-act="addItemNew"]' : '.g-main', q[0])) return 'boş'; if (document.querySelector('[data-act="sampleKeep"]')) bas(q[1] < 0.5 ? '[data-act="sampleKeep"]' : '[data-act="sampleNew"]', 0);
          bas('[data-act="itKind"]', q[2]); if (q[3] < 0.5) bas('[data-act="itShape"]', q[4]);
          for (const k in metin) if (k !== 'f-nsn') yaz(k, metin[k]); yaz('f-l', Math.round(20 + q[5] * (q[6] < 0.1 ? 580 : 120))); yaz('f-w', Math.round(20 + q[7] * 90)); yaz('f-h', Math.round(15 + q[8] * 120)); yaz('f-qty', Math.round(1 + q[9] * (q[10] < 0.08 ? 900 : 70))); yaz('f-kg', Math.round(q[11] * 60));
          document.querySelectorAll('.dlg details').forEach((d) => { d.open = true; }); if (q[12] < 0.4) bas('[data-act="itFlag"]', q[13]); if (q[14] < 0.3) bas('[data-act="itYon"]', q[15]);
          if (!yeni && w > 0.36) { bas('[data-act="itDel"]', 0); return 'itDel'; } bas('[data-act="itSave"]', 0); return yeni ? 'itSave' : 'editItem';
        }
        if (w < 0.6) { T.setStep(1 + Math.floor(q[0] * N)); bas('[data-act="done"]', 0); if (q[1] < 0.5) T.setStep(0); return 'done'; }
        if (w < 0.85) { document.querySelector('[data-tab="yukleme"]').click(); T.setStep(1 + Math.floor(q[0] * N)); const a = ['slide', 'slide', 'slide', 'rotate', 'cut', 'cutStep'][Math.floor(q[1] * 6)]; return bas('[data-act="' + a + '"]', q[2]) ? a : 'boş'; }
        if (w < 0.94) { T.setStep(1 + Math.floor(q[0] * N)); return bas('[data-act="undo"]', 0) ? 'undo' : 'boş'; }
        if (w < 0.97) { document.querySelector('[data-tab="ozet"]').click(); const a = ['fixShift', 'fixCenter', 'fillAny', 'recalc'][Math.floor(q[0] * 4)]; if (!bas('[data-act="' + a + '"]', 0)) return 'boş'; bas('[data-act="confirmOk"]', 0); return a; }
        bas('[data-act="import"]', 0); if (document.querySelector('[data-act="sampleKeep"]')) bas('[data-act="sampleKeep"]', 0); yaz('impText', 'Mal\tÖlçü\tAdet\tKg\nKutu A\t' + Math.round(30 + q[0] * 40) + 'x40x30\t' + Math.round(5 + q[1] * 40) + '\t7\nKutu B\t60x40x' + Math.round(20 + q[2] * 40) + '\t12\t11'); bas('[data-act="impParse"]', 0); bas('[data-act="impApply"]', 0); return 'impApply';
      }, [r(), Array.from({ length: 16 }, () => r()), { 'f-name': sec(ADLAR), 'f-firm': sec(FIRMA), 'f-code': sec(KOD), 'f-nsn': '' }]);
    } else ne = await p.evaluate(([atla, z, z2, metin, w]) => {
      const gor = (e) => { const q = e.getBoundingClientRect(); return q.width > 4 && q.height > 4 && !e.disabled; }, kap = document.querySelector('#modal') && !document.querySelector('#modal').hidden ? document.querySelector('#modal') : document;
      if (w < 0.3) {   // bir alanı doldur
        const al = [...kap.querySelectorAll('input:not([type=file]):not([type=checkbox]):not([type=range]),select')].filter(gor), a = al[Math.floor(z * al.length)];
        if (a) {
          if (a.tagName === 'SELECT') a.selectedIndex = Math.floor(z2 * a.options.length);
          else { const f = a.id, say = { 'f-l': 20 + z2 * 140, 'f-w': 20 + z2 * 90, 'f-h': 15 + z2 * 120, 'f-qty': 1 + z2 * 90, 'f-kg': z2 * 60, 'f-pay': z2 * 3 }; a.value = say[f] !== undefined ? String(Math.round(say[f])) : a.type === 'number' || a.inputMode === 'decimal' || a.inputMode === 'numeric' ? a.value : metin[f] !== undefined ? metin[f] : a.id === 'askIn' ? 'Deneme' : a.value; }
          a.dispatchEvent(new Event('input', { bubbles: true })); a.dispatchEvent(new Event('change', { bubbles: true })); return 'alan ' + (a.id || a.getAttribute('data-f') || a.tagName) + '=' + a.value;
        }
      }
      const l = [...kap.querySelectorAll('[data-act]')].filter((e) => gor(e) && !atla.includes(e.getAttribute('data-act')) && e.tagName !== 'INPUT'), e = l[Math.floor(z * l.length)];
      if (!e) return 'yok'; const ad = e.getAttribute('data-act') + (e.getAttribute('data-k') ? ':' + e.getAttribute('data-k') : '') + (e.getAttribute('data-d') ? ':' + e.getAttribute('data-d') : ''); e.click(); return ad;
    }, [ATLA, r(), r(), { 'f-name': sec(ADLAR), 'f-firm': sec(FIRMA), 'f-code': sec(KOD), 'f-nsn': sec(['Paris', 'Roma', '']), 'f-nsc': '' }, r()]);
    iz.push(ne); if (!ne.startsWith('alan ')) sayim[ne.split(':')[0]] = (sayim[ne.split(':')[0]] || 0) + 1;
    if (r() < 0.05) { await p.evaluate(([x, y]) => { const v = __tir.ST.viewer, b = document.getElementById('viewer').getBoundingClientRect(), id = v && v.pick(x * b.width, y * b.height); if (id && !String(id).startsWith('out:')) document.getElementById('flat').dispatchEvent(new Event('noop')); }, [r(), r()]); }
    if (r() < 0.04) { await p.reload(); await p.waitForFunction(() => window.__tir && window.__tir.ST.plan); iz.push('(yenile)'); }
    await p.waitForFunction(() => !window.__tir.ST.plan.busy, null, { timeout: 20000 });
    const d = await p.evaluate(() => { const { ST, check } = __tir; __tir.ST.viewer.render(); return { m: ST.model, b: ST.plan.blocks, u: ST.plan.unplaced, dn: ST.plan.done, s: __tir.sabit(), k: check(), c: ST.viewer.drawn(), g: Object.keys(ST.ui.hidden), up: ST.ui.upTo, arka: ST.viewer.view() === 'rear' }; });
    denetim++;
    if (d.k.err) hata.push('liste ile 3B tutmuyor ' + JSON.stringify(d.k));
    const by = {}; d.c.blocks.forEach((b) => { const k = String(b.key).replace('out:', ''); by[k] = (by[k] || 0) + b.n; });
    const dis = {}; d.u.forEach((u) => { dis[u.item] = (dis[u.item] || 0) + u.qty; });   // arkadan bakışta sığmayanlar çizilmez, dorsenin önünü kapatırlardı
    if (!d.up) d.m.items.forEach((it) => { const tam = it.l > 0 && it.w > 0 && it.h > 0 && it.qty >= 1; if (!d.g.includes(it.stop) && (by[it.id] || 0) !== (tam ? Math.floor(it.qty) - (d.arka ? dis[it.id] || 0 : 0) : 0)) hata.push(it.name + ': listede ' + it.qty + ', çizilen ' + (by[it.id] || 0)); });
    const m = { truck: dorse(d.m.truck), stops: d.m.stops, items: d.m.items };
    check(m, d.b, d.u, { order: false, turned: true, done: d.dn, fresh: {}, once }).slice(0, 3).forEach((x) => hata.push(x)); once = d.b;
    sabitDenet(m, d.b, d.s, d.dn).slice(0, 2).forEach((x) => hata.push('sabitleme: ' + x));
    if (d.c.verts !== koseler(d.c.blocks)) hata.push('köşe sayısı ' + d.c.verts + ', olması gereken ' + koseler(d.c.blocks));
  }
  if (hata.length) await p.screenshot({ path: (process.env.EKRAN_RESIM || '/tmp') + '/rastgele-' + tohum + '.png' }).catch(() => {});
  await c.close(); sonuc.push(hata.length); console.log((hata.length ? '✗' : '✓') + ' tohum ' + tohum + ', ' + denetim + ' adım' + (hata.length ? '\n   ' + [...new Set(hata)].slice(0, 5).join('\n   ') + '\n   son basılanlar: ' + iz.slice(-14).join(' > ') : ''));
}
async function kos() { while (isler.length) { const t = isler.shift(); try { await bir(t); } catch (e) { sonuc.push(1); console.log('✗ tohum ' + t + ' durdu: ' + String(e).slice(0, 500)); } } }
await Promise.all([kos(), kos(), kos(), kos()]); await br.close(); sunucu.close();
if (process.env.SAYIM) console.log(Object.entries(sayim).sort((a, b) => b[1] - a[1]).map((x) => x.join(' ')).join(', '));
const k = sonuc.filter(Boolean).length; console.log(k ? k + ' / ' + sonuc.length + ' tohumda hata var' : 'Hepsi tamam: ' + sonuc.length + ' tohum'); process.exit(k ? 1 : 0);
