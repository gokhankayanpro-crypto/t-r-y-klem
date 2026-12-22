// Kaynak dosyalardan tek sayfayı (index.html) kurar.  Kullanım: node derle.mjs [çıktı dosyası]
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const kok = dirname(fileURLToPath(import.meta.url));
const oku = (yol) => readFileSync(join(kok, 'src', yol), 'utf8').replace(/\s+$/, '') + '\n';

const fontlar = oku('yazitipi.css').split('\n').filter(Boolean).join('');
const uygulama = readdirSync(join(kok, 'src/app')).filter((d) => d.endsWith('.js')).sort().map((d) => oku('app/' + d)).join('\n');
const betik = (kod, ek = '') => `<script${ek}>\n${kod}</script>\n`;

for (const [ad, kod] of [['uygulama', uygulama], ['motor', oku('motor.js')]]) {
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
<!-- Üçüncü taraf parçalar ve lisansları LISANSLAR.md dosyasındadır: Barlow yazı tipi (SIL OFL 1.1), SheetJS 0.18.5 (Apache 2.0), zxing-wasm 3.1.6 (MIT) ve ZXing-C++ (Apache 2.0). -->
<style>${fontlar}</style>
<style>
${oku('stil.css')}</style>
</head>
<body>
${oku('govde.html')}
${betik(oku('motor.js'), ' id="tir-engine"')}${betik(oku('cizim2d.js'))}${betik(oku('sahne3d.js'))}${betik(oku('rapor.js'))}${betik(oku('depo.js'))}${betik(uygulama)}</body>
</html>
`;

const cikti = process.argv[2] || join(kok, 'index.html');
writeFileSync(cikti, html);
console.log(cikti + ' yazıldı: ' + Math.round(Buffer.byteLength(html) / 1024) + ' KB');
