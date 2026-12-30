# Tır Yükleme Planı

Tır ve konteyner yükünü planlayan, telefonda ve bilgisayarda çalışan tek sayfalık uygulama. Malların kodunu, adını, firmasını, ölçüsünü ve adedini girersiniz; program indirme sırasına göre dorseye dizer ve 3 boyutlu gösterir.

## Neler yapar

- **Listede ne varsa 3 boyutluda o var.** Eklenen, silinen, adedi değişen mal anında çizime işlenir. Sığmayan mal kaybolmaz, tırın arkasında kırmızı yazıyla durur ve neden sığmadığı söylenir. Rolik, boru, varil gibi yuvarlak mallar yuvarlak çizilir.
- **Mal adları istenince görünür.** Üstteki "İsimler" düğmesi malların üstündeki etiketleri açıp kapatır. Etikette ad, kod, firma ve adet yazabilir; hangilerinin yazacağını siz seçersiniz.
- **Renkler** durağa, firmaya ya da mala göre verilir. Listedeki renkle çizimdeki renk aynıdır.
- **Adım adım yükleme.** Hangi mal hangi sırayla, nereye, kaç yan yana ve kaç kat dizilecek; yüklenen adım işaretlenir, fotoğrafı eklenir.
- **Rolik, demir, çuval.** Kumaş topu tek tek, streçli paket ya da paletli gelir. Dökme rolikler, kalınlıkları ve boyları karışık olsa da birbirinin arasına oturtulur; paletin ya da demirin üstüne de atılır. Demir yere serilir, üstüne palet konur.
- **Sabitleme.** Direk, gırgır, ştanga ve takozun kabinden kaç santime, hangi adımdan önce ya da sonra konacağı yazar; 3 boyutluda ve raporda görünür. Yan kapak, baba arası, çadır demiri ve direk kalınlığı Dorse bölümünden değişir.
- **Yükleme başladıktan sonra liste değişirse** yüklenen mallar yerinde kalır, yeni mal kalan boşluğa dizilir.
- **Denetimler.** Yük limiti, çeki pimi ve aks yükü, sağ-sol denge, ezilme, devrilme, indirme sırası, kapıdan geçme, arkada kalan boşluk, tahmini kayış sayısı.
- **Plan bağlantıyla ya da karekodla gider.** "Planlar › Planı gönder" açık planın karekodunu gösterir: karşıdaki telefonun kamerası kareye tutulunca plan orada aynı yerleşimle açılır. Aynı bağlantı mesajla da gönderilir. Planın tamamı bağlantının içindedir, hiçbir yere yüklenmez; bağlantıyı alan planı görür.
- **Telefona eklenir, internetsiz açılır.** Excel ve barkod okuma da internetsiz çalışır.
- **Barkod, Excel, PDF.** Koddan malın ölçüleri kendiliğinden gelir. Excel listesi okunur, Excel ve PDF çıkar. Rapor Türkçe, İngilizce ve Rusçadır.

Kayıtlar cihazda, tarayıcının belleğinde durur; tarayıcı verisi silinirse kaybolur. Ara ara Planlar penceresinden yedek dosyası alın. Program aynı anda iki pencerede açık olabilir: biri öbürünün kaydettiğini silmez, aynı plan iki yerde değiştiyse kaydederken hangisinin kalacağı sorulur. Uygulama Claude içinde açılırsa ve izin varsa kayıtlar hesaptaki kopyayla da eşitlenir.

## Açmak

**https://gokhankayanpro-crypto.github.io/tir-yukleme-plani/**

Telefonda bu adresi açıp "Planlar › Telefona ekle" bölümünden ana ekrana ekleyin. İnternetsiz kullanmak için sayfanın internet varken bir kez açılmış olması yeter. Yeni sürüm gelince ekranda "Yenile" düğmesi çıkar; kayıtlar yerinde kalır.

Sitesiz kullanmak için `index.html` dosyasını tarayıcıda açın. Excel ve barkod için `lib` ve `zxing` klasörleri aynı yerde durmalıdır.

## Geliştirmek

Sayfa `src` klasöründeki parçalardan kurulur; `index.html` ve `sw.js` elle değiştirilmez.

```
node derle.mjs              # src → index.html, sw.js
node test/motor.cjs 1 60    # yerleştirme hesabı: rastgele yükler, bağımsız denetleyici
node test/ekran.mjs         # gerçek tarayıcıda senaryolar (Playwright ve Chromium ister)
node test/rastgele.mjs      # gelişigüzel basışlar, her adımda liste ile 3 boyutlu karşılaştırılır
git push origin main:gh-pages   # yayınlar: site gh-pages dalından çıkar
```

| Dosya | İçindeki |
| --- | --- |
| `src/motor.js` | Yerleştirme hesabı ve denetimler. Ekrandan bağımsızdır. |
| `src/istif.js` | Dökme rolik yığını; direk, gırgır, ştanga ve takozun yeri. Motorla aynı betiğe girer. |
| `src/sahne3d.js` | 3 boyutlu görünüm ve üstündeki etiketler |
| `src/cizim2d.js`, `src/rapor.js` | Üstten ve yandan çizim, A4 rapor, PDF |
| `src/depo.js` | Kayıtların saklanması |
| `src/karekod.js` | Karekod (QR) çizimi |
| `src/app/11b-sabitleme.js` | Sabitleme bölümü ve onun 3 boyutluya giden parçaları |
| `src/app/16b-paylas.js` | Planı bağlantıya sığdırma ve açma, telefona ekleme |
| `src/sw.js`, `manifest.webmanifest`, `simge/` | İnternetsiz açılma, kurulum bilgisi, simgeler (kaynağı `src/simge.svg`) |
| `src/app/` | Ekranlar. Dosyalar ad sırasıyla birleşir. |
| `test/denetle.cjs` | Planı baştan sayan ve ölçen bağımsız denetleyici; rolikli dört örnek yük |
| `test/ornek/` | Uygulamanın önceki sürümlerinden alınmış örnek kayıtlar (mallar ve firmalar uydurmadır) |

Kullanılan hazır parçalar ve lisansları: [LISANSLAR.md](LISANSLAR.md)
