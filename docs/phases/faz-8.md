# Faz 8 — Uçtan Uca Test, Güvenlik/Hız Denetimi & APK Hazırlığı

## Hedef
Backend, Web ve Mobil bileşenlerinin uçtan uca entegrasyonunu, güvenlik ve performans standartlarını doğrulamak; React Native projesini yerel Android APK derlemeye hazır hale getirmek ve kapsamlı kullanım + Arduino kurulum rehberi (`README.md`) oluşturmak.

## Görevler
- [ ] **Uçtan Uca Entegrasyon Doğrulaması:** Backend (simülatör) ↔ Web ↔ Mobil eşzamanlı WebSocket senkronizasyon testi (mod değişikliği, kapı tıklaması, seans takibi)
- [ ] **Güvenlik Denetimi:** CORS kısıtlamaları, rate limiting, API Key / WS token doğrulama, Pydantic girdi sanitizasyonu ve SQL injection koruması kontrolü
- [ ] **Performans & Hız Denetimi:** API/WS yanıt gecikmesi ölçümü, Web production bundle boyutu ve Mobil render/cleanup kontrolü
- [ ] **Sıfır Hata Kontrolü:**
  - [ ] Backend: `ruff check` + `pytest`
  - [ ] Web: `npm run lint` + `tsc --noEmit` + `npm run build`
  - [ ] Mobil: `npm run lint` + `tsc --noEmit` + `expo-doctor` / config kontrolü
- [ ] **Yerel Android APK Hazırlığı:** `mobile/app.json` (package name, permissions, icons) ve `mobile/eas.json` (preview/local APK profili) yapılandırması
- [ ] **Örnek Arduino Kodu & Rehber:** `hardware/arduino_odakguard.ino` örnek seri/HC-05 taslağı ve kök `README.md` içinde adım adım yerel çalıştırma + Arduino bağlama + APK alma kılavuzu

## Doğrulama Kriterleri
- Tüm testler, lint kontrolleri ve build'ler sıfır hata ile geçiyor.
- Mobil proje `eas build -p android --profile preview --local` veya yerel Gradle APK derlemesine hazır.
- `README.md` eksiksiz ve tek başına sistemi ayağa kaldırmaya yeterli.
