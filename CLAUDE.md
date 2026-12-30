# Tır Yükleme Planı

Tır ve konteyner yükünü dizip 3 boyutlu gösteren tek sayfalık uygulama. Telefonda ve bilgisayarda, sunucusuz çalışır. Neler yaptığı ve dosya haritası `README.md` içinde.

## Kotayı boşa harcama

- `index.html` üretilen dosyadır: okuma, aramalarda dışarıda bırak, elle değiştirme. Bir satırı 249 KB yazı tipi taşır, tamamı kabaca 190 bin token tutar.
- `src/yazitipi.css`, `lib/` ve `zxing/` hazır parçalardır; açma.
- Aramayı `src/` ve `test/` içinde yap. Büyük dosyalarda (`src/motor.js`, `src/sahne3d.js`, `src/app/19-olaylar.js`, `test/ekran.mjs`) önce ara, sonra yalnız gereken satırları oku.

## Çalışma biçimi

- Büyük ya da belirsiz işte kod yazmadan önce kısa bir plan yaz; sonucu değiştirecek bir eksik varsa sor. Küçük işi doğrudan yap.
- Yalnız isteneni değiştir. İstenmeyen özellik, ayar ve yeniden düzenleme ekleme.
- İşi denetimle bitir ve hangi testin geçtiğini söyle.

## Kod

- `src/` → `node derle.mjs` → `index.html` ve `sw.js`. Değişiklikten sonra derle, ikisini de aynı commit'e koy.
- Site https://gokhankayanpro-crypto.github.io/tir-yukleme-plani/ `gh-pages` dalından çıkar; yayınlamak için `git push origin main:gh-pages`.
- Mal, dorse ya da sefer alanı eklenince `src/app/16b-paylas.js` içindeki bağlantı biçiminin sonuna da ekle; `baglanti` senaryosu unutulanı yakalar.
- `src/istif.js` (rolik yığını, sabitleme) derlemede `src/motor.js` ile aynı betiğe girer, arka plandaki hesap da onu kullanır. Yığın hesabında yalnız dört işlem ve karekök vardır: aynı kutular için rolikler her cihazda aynı yere oturmalı, çünkü bağlantı roliklerin yerini yazmaz.
- `src/app/` dosyaları ad sırasıyla tek işlevin içinde birleşir (01 açar, 19 kapatır). `import`/`export` yoktur; yeni dosyanın adı ikisinin arasında kalmalı.
- Ekran Türkçedir. Raporun kendi yazıları `src/app/07-diller.js` içinde Türkçe, İngilizce ve Rusça durur; yeni yazıyı üçüne de ekle.
- Eski kayıtlar ve yedekler açılmaya devam etmeli. Onları `src/app/04-kayit-duzelt.js` içindeki `fixModel` tamamlar; örnekleri `test/ornek/` içinde.
- Yorumlar ve commit mesajları Türkçedir.

## Denetim

```
node derle.mjs
node test/motor.cjs 1 60          # yerleştirme hesabı, ~30 sn
node test/motor.cjs 1 100 rolik   # yalnız rolik yığını ve sabitleme, ~30 sn
node test/ekran.mjs               # 38 ekran senaryosu, ~50 sn
node test/ekran.mjs excel barkod  # yalnız ilgili senaryolar
node test/rastgele.mjs            # gelişigüzel kullanım, ~30 sn
```

- Çalışırken yalnız ilgili testi, iş bitince hepsini çalıştır.
- Görünüm değiştiyse `EKRAN_RESIM=<depo dışında bir klasör> node test/ekran.mjs <senaryo>` ile ekran görüntüsü al ve bak. Senaryolar telefon (390×844) ve bilgisayar (1440×900) boyutundadır.
