# Faz 8 — Uçtan Uca Test, Güvenlik/Hız Denetimi & APK Hazırlığı

## Hedef
Backend, Web ve Mobil bileşenlerinin uçtan uca entegrasyonunu, güvenlik ve performans standartlarını doğrulamak; React Native projesini yerel Android APK derlemeye hazır hale getirmek ve kapsamlı kullanım + Arduino kurulum rehberi (`README.md`) oluşturmak.

## Görevler
- [x] **Uçtan Uca Entegrasyon Doğrulaması:** Backend (simülatör) ↔ Web ↔ Mobil eşzamanlı WebSocket senkronizasyon testi (mod değişikliği, kapı tıklaması, seans takibi)
- [x] **Güvenlik Denetimi:** CORS kısıtlamaları, rate limiting, API Key / WS token doğrulama, Pydantic girdi sanitizasyonu ve SQL injection koruması kontrolü
- [x] **Performans & Hız Denetimi:** API/WS yanıt gecikmesi ölçümü, Web production bundle boyutu ve Mobil render/cleanup kontrolü
- [x] **Sıfır Hata Kontrolü:**
  - [x] Backend: `ruff check` + `pytest`
  - [x] Web: `npm run lint` + `tsc --noEmit` + `npm run build`
  - [x] Mobil: `npm run lint` + `tsc --noEmit` + `expo-doctor` / config kontrolü
- [x] **Yerel Android APK Hazırlığı:** `mobile/app.json` (package name, permissions, icons) ve `mobile/eas.json` (preview/local APK profili) yapılandırması
- [x] **Örnek Arduino Kodu & Rehber:** `hardware/arduino_odakguard.ino` örnek seri/HC-05 taslağı ve kök `README.md` içinde adım adım yerel çalıştırma + Arduino bağlama + APK alma kılavuzu

## Doğrulama Kriterleri
- Tüm testler, lint kontrolleri ve build'ler sıfır hata ile geçiyor.
- Mobil proje `eas build -p android --profile preview --local` veya yerel Gradle APK derlemesine hazır.
- `README.md` eksiksiz ve tek başına sistemi ayağa kaldırmaya yeterli.
