# OdakGuard IoT — Akıllı Odak, Kesinti & LED Durum Platformu

Ses yalıtımı olmayan çalışma odaları için geliştirilmiş uçtan uca akıllı odak yönetimi platformu.  
FastAPI tabanlı yerel sunucu, React + TypeScript web paneli, React Native (Expo) mobil uygulaması ve Arduino (USB Seri / HC-05 Bluetooth) donanım köprüsü ile eşzamanlı çalışır. Fiziksel donanım olmadan **Akıllı IoT Simülatörü** ile tam özellikli olarak çalıştırılabilir.

---

## Mimari Genel Bakış

```
┌───────────────────────────┐       NDJSON (9600 baud)      ┌──────────────────────────────┐
│  Arduino / HC-05 /        │ <───────────────────────────> │   Backend (FastAPI + SQLite) │
│  Dahili IoT Simülatörü    │   knock / ldr / noise / led   │   REST API + WebSocket       │
└───────────────────────────┘                               └──────────────┬───────────────┘
                                                                           │
                                              ┌────────────────────────────┴────────────────────────────┐
                                              ▼                                                         ▼
                               ┌─────────────────────────────┐                           ┌─────────────────────────────┐
                               │  Web Paneli (React + Vite)  │                           │  Mobil (React Native/Expo)  │
                               │  Canlı Kontrol + Analitik   │                           │  Anlık Uyarılar + APK Hazır │
                               └─────────────────────────────┘                           └─────────────────────────────┘
```

### Klasör Yapısı
- `backend/` — FastAPI sunucusu, SQLite/SQLAlchemy modelleri, güvenlik katmanı (API Key, WS Token, CORS, Rate Limit), analitik motoru ve donanım/simülatör köprüsü
- `web/` — React 19 + TypeScript + Tailwind CSS v4 + Recharts + Framer Motion web uygulaması (Dark/Light tema, canlı WebSocket akışı, ısı haritası, CSV/PDF dışa aktarma, simülatör paneli)
- `mobile/` — React Native (Expo SDK 53) + NativeWind mobil uygulaması (yerel ağ sunucu ayarları, canlı kontrol, odak analitiği, Expo bildirimleri, yerel Android APK yapılandırması)
- `hardware/` — `arduino_odakguard.ino` örnek Arduino Uno/Nano (USB Seri & HC-05 Bluetooth) kodu
- `docs/` — Geliştirme kuralları (`DEV_RULES.md`) ve faz dokümanları (`docs/phases/faz-0.md` … `faz-8.md`)

---

## Gereksinimler

- **Python** 3.12+
- **Node.js** 20+ ve **npm** 10+
- *(Opsiyonel - Donanım)* Arduino IDE 2.x, Arduino Uno/Nano, Kırmızı/Yeşil LED, Piezo sensör, LDR, Mikrofon sensörü, HC-05 Bluetooth modülü
- *(Opsiyonel - APK Derleme)* EAS CLI (`npm install -g eas-cli`) veya Android Studio / JDK 17 (yerel Gradle derlemesi için)

---

## 1. Hızlı Kurulum ve Yerel Çalıştırma

### Adım 1 — Ortam Değişkenlerini Hazırlayın

Kök dizindeki `.env.example` dosyasını inceleyip ilgili klasörlere `.env` olarak kopyalayın:

```powershell
# Backend
Copy-Item .env.example backend\.env

# Web
Copy-Item web\.env.example web\.env

# Mobil (Opsiyonel varsayılan sunucu IP'si için)
Copy-Item mobile\.env.example mobile\.env
```

> **Güvenlik Notu:** Yerel ağda kullanırken `API_KEY` ve `WS_TOKEN` değerlerini backend, web ve mobilde aynı olacak şekilde benzersiz bir anahtarla güncelleyin.

### Adım 2 — Backend'i Başlatın (Simülatör Modu)

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt

# Sunucuyu başlat (varsayılan: HARDWARE_MODE=simulator, port 8000)
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

- Sağlık kontrolü: `http://localhost:8000/api/v1/health`
- Swagger API dokümantasyonu: `http://localhost:8000/docs`
- WebSocket canlı akış: `ws://localhost:8000/ws/live?token=<WS_TOKEN>`

### Adım 3 — Web Arayüzünü Başlatın

Yeni bir terminal açın:

```powershell
cd web
npm install
npm run dev
```

Tarayıcıda `http://localhost:5173` adresini açın. Sağ üstteki **Simülatör** çekmecesinden kapı tıklaması, ortam gürültüsü veya ışık değişimini anında tetikleyebilirsiniz.

### Adım 4 — Mobil Uygulamayı Başlatın (Expo)

Yeni bir terminal açın:

```powershell
cd mobile
npm install
npm run start
```

1. Telefonunuzun bilgisayarınızla **aynı Wi-Fi ağına** bağlı olduğundan emin olun.
2. Bilgisayarınızın yerel IP adresini öğrenin (`ipconfig` → IPv4 Address, örn. `192.168.1.42`).
3. Uygulama açıldığında **Ayarlar** sekmesine girip Sunucu URL'si (`http://192.168.1.42:8000`), API Key ve WS Token bilgilerini kaydedip bağlantıyı test edin.

---

## 2. Arduino Donanım Bağlama Kılavuzu (USB Seri / HC-05)

### Devre Bağlantı Şeması
| Bileşen | Arduino Pini | Açıklama |
| --- | --- | --- |
| Kırmızı LED (`FOCUS`) | `D9` | 220 Ω direnç ile GND'ye |
| Yeşil LED (`AVAILABLE`) | `D10` | 220 Ω direnç ile GND'ye |
| Piezo Kapı Tıklama Sensörü | `A0` | 1 MΩ paralel direnç ile GND'ye |
| LDR Işık Sensörü | `A1` | 5V – LDR – A1 – 10 kΩ – GND gerilim bölücü |
| Mikrofon / Ses Sensörü | `A2` | KY-037 / MAX4466 analog çıkışı |
| HC-05 Bluetooth *(Opsiyonel)* | `D4` (RX), `D5` (TX) | HC-05 RX pini 1k/2k gerilim bölücü ile 3.3V'a düşürülmeli |

### Arduino Kodunu Yükleme
1. Arduino IDE ile [`hardware/arduino_odakguard.ino`](hardware/arduino_odakguard.ino) dosyasını açın.
2. **USB Kablo ile kullanım:** Varsayılan ayar doğrudan `Serial` (9600 baud) üzerinden çalışır.
3. **HC-05 Bluetooth ile kullanım:** Dosyanın üstündeki `// #define USE_HC05_BLUETOOTH` satırının yorumunu kaldırın.
4. Kartı seçip yükleyin.

### Backend'i Seri Porta Geçirme
`backend\.env` dosyasında aşağıdaki değerleri güncelleyin ve backend'i yeniden başlatın:

```env
HARDWARE_MODE=serial
SERIAL_PORT=COM3        # Windows: COM3/COM4 | Linux/macOS: /dev/ttyUSB0 veya /dev/rfcomm0
SERIAL_BAUDRATE=9600
```

> `HARDWARE_MODE=serial` etkinleştirildiğinde güvenlik gereği `/api/v1/simulator/*` uç noktaları otomatik olarak devre dışı bırakılır.

### Haberleşme Protokolü (NDJSON @ 9600 baud)
- **Arduino → Backend:**
  ```json
  {"knock": false, "ldr": 420, "noise": 38.5, "led": "AVAILABLE", "ts": 12345}
  ```
- **Backend → Arduino:**
  ```json
  {"cmd": "SET_MODE", "mode": "FOCUS"}
  ```

---

## 3. Yerel Android APK Derleme Kılavuzu

`mobile/app.json` (paket adı `com.odakguard.mobile`, bildirim/ağ izinleri, `usesCleartextTraffic: true`, uygulama ikonları) ve `mobile/eas.json` (`preview` ve `local` APK profilleri) önceden yapılandırılmıştır.

### Seçenek A — EAS Build ile APK Alma (Bulut veya Yerel)

```powershell
cd mobile
npm install -g eas-cli

# EAS Bulut üzerinden doğrudan indirilebilir APK (Windows/macOS/Linux):
eas build -p android --profile preview

# Linux/macOS makinede tamamen yerel derleme:
eas build -p android --profile preview --local
```

### Seçenek B — Tamamen Yerel Gradle ile APK Derleme (Windows Dahil)

JDK 17 ve Android SDK kuruluysa hiçbir bulut servisine ihtiyaç duymadan yerel APK üretebilirsiniz:

```powershell
cd mobile
npx expo prebuild --platform android --clean
cd android
.\gradlew.bat assembleRelease
```

Oluşturulan APK dosyası `mobile\android\app\build\outputs\apk\release\app-release.apk` yolunda yer alır ve doğrudan Android cihazınıza aktarılıp kurulabilir.

---

## 4. Test, Lint ve Doğrulama Komutları

Tüm bileşenleri sıfır hata ile doğrulamak için:

```powershell
# Backend (Ruff + Pytest — 61 test)
cd backend
.\.venv\Scripts\ruff.exe check .
.\.venv\Scripts\pytest.exe

# Web (ESLint + TypeScript + Production Build)
cd ..\web
npm run lint
npm run typecheck
npm run build

# Mobil (ESLint + TypeScript + Expo Config)
cd ..\mobile
npm run lint
npm run typecheck
npx expo config --type public
```

---

## Güvenlik Özellikleri

- **API Anahtarı Doğrulaması:** `/api/v1/health` dışındaki tüm REST uç noktaları sabit zamanlı (`secrets.compare_digest`) `X-API-Key` doğrulaması gerektirir.
- **WebSocket Token Koruması:** `/ws/live` bağlantıları `?token=...`, `X-WS-Token` veya `Authorization: Bearer` ile doğrulanır; geçersiz bağlantılar `1008` koduyla kapatılır.
- **Sıkı CORS Politikası:** Wildcard (`*`) kullanımına izin verilmez; yalnızca `.env` içinde açıkça listelenen origin'ler kabul edilir.
- **Rate Limiting:** İstemci IP bazlı dakika başına istek limiti (`429 Too Many Requests`).
- **Girdi Sanitizasyonu & SQL Injection Koruması:** Tüm girdiler Pydantic v2 şemaları ile doğrulanır ve tüm veritabanı işlemleri SQLAlchemy ORM parametreli sorguları ile yürütülür.
