# Kış Gecesi — Yılbaşı Parti Oyunları

Salon TV ekranında açılan **Host sahnesi** ile misafirlerin kendi telefonlarından **QR kod okutarak** katıldığı, gerçek zamanlı çok oyunculu yılbaşı parti oyunu platformu.

Soğuk neon ekranlar yerine sıcak **Kış Gecesi** masa oyunu estetiğiyle tasarlanan arayüz; sağ üstte canlı **Yeni Yıla Kalan Süre** sayacını, hemen altında **Canlı Skor Tablosu**'nu, anlık **tepkileri** ve oyunlar arasında kesintisiz çalışan **YouTube TV & Mini Oynatıcı**'yı bir araya getirir.

---

## Öne Çıkan Özellikler

- **TV Host & QR Katılım:** Bilgisayarda/TV'de `/host` ekranını açın; aynı Wi-Fi ağındaki yerel IP otomatik algılanır ve yüksek kontrastlı QR kod oluşturulur.
- **Sağ Üstte Canlı Geri Sayım:** 1 Ocak 2027 `00:00:00` hedefine canlı geri sayım (gün, saat, dakika, saniye). Son 60 saniyede vurgulu uyarı, sıfırda konfeti ve havai fişek ses efektiyle tam ekran kutlama.
- **10 sn Gece Yarısı Testi:** Parti öncesi kutlama akışını denemek için tek tıkla 10 saniyelik demo geri sayımı başlatıp tekrar gerçek saate dönebilirsiniz.
- **Canlı Skor Tablosu:** Geri sayım kartının hemen altında anlık sıralama, bağlantı durumu göstergesi, `+puan` rozetleri ve Host için puan düzenleme (`-100`, `+100`, `+500`) / oyuncu çıkarma araçları.
- **Canlı Tepkiler:** Misafirler telefonlarından `🥂`, `🎆`, `🔥`, `😂`, `❄️` tepkileri göndererek TV ekranında yüzen balonlar oluşturabilir.
- **YouTube TV & Kesintisiz Mini Oynatıcı:** Şömine ambiyansı, lofi/caz canlı yayın hazır şablonları, özel video/playlist ekleme, kalıcı çalma sırası (`localStorage`) ve sekme değiştirince ya da **Mini Oynatıcıda Sürdür** denince videoyu yeniden yüklemeden sürdüren sabit mini oynatıcı.
- **Otomatik Yeniden Bağlanma:** Telefon ekranı kilitlense veya sayfa yenilense bile misafirler kaldıkları yerden puanları korunarak odaya döner.

---

## 6 Parti Mini Oyunu

1. **Tombala**
   - Her oyuncuya 5 benzersiz, kurallara uygun **3×9 Türk Tombala kartı** sunulur; misafir şanslı sayılarını veya kart rengini (*Kızıl*, *Çam*, *Fildişi*) seçer.
   - 1–90 torba takip tahtası, tek tek çekim veya **otomatik çekme / durdurma** (`3sn`, `4sn`, `6sn` hız seçimi).
   - **1. Çinko (+300)**, **2. Çinko (+500)** ve **Tombala! (+1000)** ödülleri sunucu tarafında doğrulanır.
2. **Yılbaşı Bilgi Yarışması**
   - 36 Türkçe yılbaşı, popüler kültür ve genel kültür sorusu; hız ve seri bonusu.
3. **Kim Daha Çok...?**
   - 32 eğlenceli ve parti dostu soru; odadaki arkadaşlarına oy verip çoğunluğu yakalama oyunu.
4. **Hızlı Refleks & Geri Sayım**
   - *Yeşilde Bas!* ve kör *5.00 sn* kronometre turları. Telefon-sunucu saat farkından etkilenmemesi için ölçüm `performance.now()` ile yerel alınır.
5. **İki Seçenek (Çoğunluğa Uyum)**
   - 32 Türkçe yılbaşı ve yaşam ikilemi; oda çoğunluğuyla aynı seçimi yapanlar puanı kapar.
6. **Emoji Bilmece**
   - 32 Türkçe film, şarkı, atasözü ve yılbaşı temalı emoji bilmecesi; tur ortasında otomatik ipucu açılışı.

---

## Hızlı Başlangıç (Kendi Partinde Çalıştır)

### Gereksinimler

- **Node.js 20+** ve npm

### Kurulum ve Çalıştırma

```bash
git clone https://github.com/Glowhoo20/newyear.git
cd newyear
npm install
npm run prod
```

`npm run prod` komutu önce frontend'i `dist/` klasörüne derler (`npm run build`), ardından üretim sunucusunu başlatır (`npm start`).

- **Host / TV Ekranı:** `http://localhost:3000/host`
- **Misafirler:** TV ekranındaki QR kodu telefon kamerasıyla okutarak `/join?room=XXXX` adresinden katılır.

> İsterseniz ortam değişkenlerini özelleştirmek için `.env.example` dosyasını `.env` olarak kopyalayıp `PORT` değerini değiştirebilirsiniz.

### Bağlantı İpuçları

- **Windows Güvenlik Duvarı:** Telefonlar aynı Wi-Fi ağında bağlanamıyorsa Node.js için **Özel Ağ (Private Network)** iletişim iznini onaylayın ve bilgisayar ile telefonların aynı ağda (misafir Wi-Fi izolasyonu kapalı) olduğundan emin olun.
- **Uzak Misafirler / İnternet Üzerinden Katılım:** Sunucuyu [Cloudflare Tunnel](https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/) veya `ngrok` ile dışarı açıp, QR kartındaki **Adres** düzenleme alanına tünel adresinizi yapıştırarak herkesin katılmasını sağlayabilirsiniz.

---

## Geliştirici Rehberi (Projeye Devam Edecekler İçin)

### Teknoloji Yığını

- **Frontend:** React 19, Vite 8, Tailwind CSS v4 (`@tailwindcss/vite`), React Router 7
- **Backend:** Express 5 (SPA fallback: `app.get('/{*splat}', ...)`), Socket.IO 4
- **Dil & Araçlar:** TypeScript (`shared/types.ts` ortak sözleşmesi), `tsx`, `qrcode`, `canvas-confetti`

### Klasör Yapısı

```text
├── shared/
│   └── types.ts                  # Host, oyuncu ve sunucu arası ortak TypeScript sözleşmesi
├── server/
│   ├── index.ts                  # Express 5, REST API (/api/health, /api/games, /api/network-info, /api/youtube/oembed), Socket.IO
│   ├── network.ts                # Yerel LAN IP algılama ve sıralama
│   ├── roomManager.ts            # Oda yaşam döngüsü, yeniden bağlanma, zamanlayıcı ve Tombala oto-çekim
│   ├── data/
│   │   ├── gameCatalog.ts        # 6 mini oyunun başlık, açıklama, ikon ve renk katalog verisi
│   │   ├── trivia.ts             # 36 bilgi yarışması sorusu
│   │   ├── mostLikely.ts         # 32 "Kim daha çok...?" sorusu
│   │   ├── dilemmas.ts           # 32 "İki seçenek" ikilemi
│   │   └── emojiPuzzles.ts       # 32 emoji bilmecesi
│   └── games/
│       ├── engine.ts             # Ortak oyun motoru arayüzü ve yönlendiricisi
│       ├── tombala.ts            # 3×9 kart üretimi, 5 kart seçimi, çekiliş ve Çinko/Tombala doğrulaması
│       ├── trivia.ts
│       ├── mostLikely.ts
│       ├── reflex.ts
│       ├── dilemma.ts
│       ├── emojiGuess.ts
│       └── utils.ts
├── src/
│   ├── App.tsx                   # Rotalar: /, /host, /join, /play
│   ├── main.tsx
│   ├── styles/
│   │   └── index.css             # Kış Gecesi @theme tokenları ve .sketch-* stilleri
│   ├── lib/
│   │   ├── socket.ts             # Tipli Socket.IO istemci tekili
│   │   └── sound.ts              # Web Audio API ile sentezlenmiş parti ses efektleri
│   ├── pages/
│   │   ├── LandingPage.tsx
│   │   ├── HostPage.tsx
│   │   ├── JoinPage.tsx
│   │   └── PlayerPage.tsx
│   └── components/
│       ├── host/                 # TV sahnesi, QR kartı, geri sayım, skor tablosu, Tombala tahtası, YouTube TV
│       └── player/               # Mobil oyun kumandaları, Tombala 3×9 kartı, skor çekmecesi, tepki paneli
├── index.html
├── vite.config.ts
├── tsconfig.json
└── package.json
```

### Geliştirme Komutları

| Komut | Açıklama |
| --- | --- |
| `npm run dev` | Backend (`3001`) ve Vite geliştirme sunucusunu (`5173`, proxy ile) birlikte başlatır |
| `npm run typecheck` | `src/`, `shared/` ve `server/` için `tsc --noEmit` tip kontrolü yapar |
| `npm run build` | Frontend üretim paketini `dist/` klasörüne derler |
| `npm start` | `NODE_ENV=production` ile sunucuyu başlatır (`dist/` sunar, varsayılan port `3000`) |
| `npm run prod` | `npm run build && npm start` |

### Yeni Soru veya Bilmece Ekleme

Mevcut oyunlara içerik eklemek için ilgili veri dosyasını düzenlemeniz yeterlidir:

- Bilgi yarışması: `server/data/trivia.ts`
- Kim daha çok: `server/data/mostLikely.ts`
- İki seçenek: `server/data/dilemmas.ts`
- Emoji bilmece: `server/data/emojiPuzzles.ts`

### Yeni Mini Oyun Ekleme

1. **`shared/types.ts`:** Yeni oyun kimliğini `GameId`, state arayüzünü `ActiveGameState` ve aksiyon tipini `GameActionPayload` birliklerine ekleyin.
2. **`server/data/gameCatalog.ts`:** Oyunu `GAME_CATALOG` dizisine başlık, açıklama, Material Symbols ikon adı ve Kış Gecesi rengiyle ekleyin.
3. **`server/games/`:** Yeni oyun modülünü oluşturup `server/games/engine.ts` içine bağlayın.
4. **`src/components/host/HostGameStage.tsx`:** TV Host görünümünü (`intro`, `playing`, `reveal`, `finished`) ekleyin.
5. **`src/pages/PlayerPage.tsx`:** `src/components/player/` altında mobil kontrol bileşenini oluşturup aktif oyuna bağlayın.

### Kış Gecesi Tasarım Sistemi

- **Renk Tokenları:** Kızıl zemin (`#D4423E`), Çam yeşili sahne/vurgu (`#00873E`, koyu `#005C2A`), Fildişi oyun kartları (`#FAF7F2`, kenar `#C8C6C2`, metin `#161D19`).
- **Yazı Tipleri:** Başlıklarda **Shantell Sans**, arayüz ve sorularda **Capriola**, sayaç/skor/Tombala rakamlarında `tabular-nums` destekli **B612 Mono**.
- **Yüzey Stilleri:** `src/styles/index.css` içinde tanımlı el çizimi kart ve buton sınıfları (`.sketch-card`, `.sketch-card-alt`, `.sketch-option`, `.sketch-btn`, `.sketch-pill`).

### Güvenlik ve Doğrulama Notları

- **`/api/youtube/oembed` SSRF Koruması:** Yalnızca `http:`/`https:` protokolleri ve izin verilen YouTube alan adları (`youtube.com`, `www.youtube.com`, `m.youtube.com`, `music.youtube.com`, `youtu.be`) kabul edilir; diğer adresler HTTP `400` ile reddedilir ve eksik meta verili yanıtlar güvenli şekilde `{ ok: false }` döner.
- **Sunucu Tarafı Oyun Doğrulaması:** Bilgi yarışması ve emoji bilmecede `correctIndex` ve cevap dağılımları yalnızca `reveal` / `finished` aşamalarında istemciye gönderilir. Tombala'da işaretlemeler ve `1. Çinko` / `2. Çinko` / `Tombala!` talepleri sunucuda çekilmiş sayılara göre doğrulanır.

---

## Katkıda Bulunma & Lisans

Katkı, hata bildirimi ve yeni mini oyun fikirleri için pull request veya issue açabilirsiniz. Lütfen değişiklik göndermeden önce `npm run typecheck` ve `npm run build` komutlarının hatasız tamamlandığından emin olun.

Bu proje [MIT Lisansı](./LICENSE) altında lisanslanmıştır.
