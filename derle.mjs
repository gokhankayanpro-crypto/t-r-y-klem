// Kaynak dosyalardan tek sayfayı (index.html) ve internetsiz açılma betiğini (sw.js) kurar.  Kullanım: node derle.mjs [çıktı dosyası]
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const kok = dirname(fileURLToPath(import.meta.url));
const oku = (yol) => readFileSync(join(kok, 'src', yol), 'utf8').replace(/\s+$/, '') + '\n';

const fontlar = oku('yazitipi.css').split('\n').filter(Boolean).join('');
const uygulama = readdirSync(join(kok, 'src/app')).filter((d) => d.endsWith('.js')).sort().map((d) => oku('app/' + d)).join('\n');
const betik = (kod, ek = '') => `<script${ek}>\n${kod}</script>\n`;

const motor = oku('istif.js') + oku('motor.js');   // aynı etikette: arka plan işçisi motorun metnini bu etiketten alır
for (const [ad, kod] of [['uygulama', uygulama], ['motor', motor]]) {
  if (/<\/script/i.test(kod)) throw new Error(ad + ' içinde kapanan script etiketi var; sayfa bozulur.');
}

const html = `<!doctype html>
<html lang="tr">
<head>
<meta charset="utf-8">
<title>Tır Yükleme Planı</title>
<meta name="claude:search" content="Tır ve konteyner yükleme planı. Malların kodunu, adını, firmasını, ölçüsünü ve adedini girersiniz; program indirme sırasına göre dorseye dizer ve 3 boyutlu gösterir. Yükleme adımları, ağırlık ve aks kontrolü, PDF rapor ve Excel aktarımı vardır.">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="claude:viewport-fit-sides" content="cover">
<meta name="description" content="Tır ve konteyner yükünü indirme sırasına göre dizen ve 3 boyutlu gösteren yükleme planı.">
<meta name="theme-color" content="#ffffff" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#101010" media="(prefers-color-scheme: dark)">
<meta name="apple-mobile-web-app-title" content="Tır Planı">
<link rel="manifest" href="manifest.webmanifest">
<link rel="icon" type="image/png" sizes="192x192" href="simge/192.png">
<link rel="apple-touch-icon" href="simge/apple-180.png">
<!-- Üçüncü taraf parçalar ve lisansları LISANSLAR.md dosyasındadır: Barlow yazı tipi (SIL OFL 1.1), SheetJS 0.18.5 (Apache 2.0), zxing-wasm 3.1.6 (MIT) ve ZXing-C++ (Apache 2.0). -->
<style>${fontlar}</style>
<style>
${oku('stil.css')}</style>
</head>
<body>
${oku('govde.html')}
${betik(motor, ' id="tir-engine"')}${betik(oku('cizim2d.js'))}${betik(oku('sahne3d.js'))}${betik(oku('rapor.js'))}${betik(oku('depo.js'))}${betik(oku('karekod.js'))}${betik(uygulama)}</body>
</html>
`;

const cikti = process.argv[2] || join(kok, 'index.html');
writeFileSync(cikti, html);
console.log(cikti + ' yazıldı: ' + Math.round(Buffer.byteLength(html) / 1024) + ' KB');

// sw.js: önbellek adları içeriğin özetinden çıkar, sürüm numarasını elle artırmak gerekmez
if (!process.argv[2]) {
  const ozet = (...b) => { const h = createHash('sha256'); b.forEach((x) => h.update(x)); return h.digest('hex').slice(0, 10); }, dosya = (y) => readFileSync(join(kok, y));
  const simgeler = readdirSync(join(kok, 'simge')).sort().map((d) => dosya('simge/' + d));
  writeFileSync(join(kok, 'sw.js'), oku('sw.js').replace('__SAYFA__', ozet(html, dosya('manifest.webmanifest'), ...simgeler)).replace('__EK__', ozet(dosya('lib/xlsx.full.min.js'), dosya('zxing/reader.js'), dosya('zxing/reader.wasm'))));
}
