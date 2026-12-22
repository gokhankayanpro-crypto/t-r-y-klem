# Üçüncü taraf parçalar

Uygulama aşağıdaki hazır parçaları kullanır. Davranışları değiştirilmedi. `zxing/reader.js` dosyasının başına lisans satırı eklendi; `lib/xlsx.full.min.js` içindeki ham denetim karakterleri `\xNN` biçiminde yazıldı, çünkü bazı sunucular dosyayı metin saymıyordu.

| Parça | Nerede | Ne işe yarar | Lisans |
| --- | --- | --- | --- |
| Barlow ve Barlow Condensed yazı tipi, © 2017 The Barlow Project Authors, https://github.com/jpt/barlow | `src/yazitipi.css` (sayfanın içine gömülü) | Ekran ve rapor yazıları | [SIL Open Font License 1.1](lisanslar/Barlow-OFL-1.1.txt) |
| SheetJS Community Edition 0.18.5, © 2013 ve sonrası SheetJS, https://sheetjs.com | `lib/xlsx.full.min.js` | Excel dosyası okuma ve yazma | [Apache 2.0](lisanslar/Apache-2.0.txt) |
| zxing-wasm 3.1.6, © 2023 Ze-Zheng Wu, https://github.com/Sec-ant/zxing-wasm | `zxing/reader.js`, `zxing/reader.wasm` | Barkod ve karekod okuma | [MIT](lisanslar/zxing-wasm-MIT.txt) |
| ZXing-C++, © ZXing authors, https://github.com/zxing-cpp/zxing-cpp | `zxing/reader.wasm` içinde | Barkod okuma motoru | [Apache 2.0](lisanslar/Apache-2.0.txt) |
