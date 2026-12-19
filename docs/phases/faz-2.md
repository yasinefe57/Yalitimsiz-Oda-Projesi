# Faz 2 — IoT Donanım Köprüsü & Akıllı Simülatör

## Hedef
Arduino (USB veya HC-05 Bluetooth COM portu) ile tam uyumlu çift yönlü JSON seri haberleşme köprüsü ve donanımsız çalışma/sunum için akıllı IoT Simülasyon Motoru geliştirmek.

## Görevler
- [ ] Standart Arduino ↔ Backend JSON protokolünü tanımla (`docs/HARDWARE_PROTOCOL.md` veya modül içi şema):
  - [ ] Arduino → Backend: `{"knock": bool, "ldr": int, "noise": float, "led": "FOCUS"|"AVAILABLE", "ts": int}`
  - [ ] Backend → Arduino: `{"cmd": "SET_MODE", "mode": "FOCUS"|"AVAILABLE"}`
- [ ] `backend/app/hardware/base.py` soyut donanım arayüzünü (`HardwareBridgeBase`) tanımla
- [ ] `backend/app/hardware/serial_bridge.py` (`pyserial`) ile USB / HC-05 COM portu otomatik yeniden bağlanma, güvenli JSON ayrıştırma ve LED komut gönderimi uygula
- [ ] `backend/app/hardware/simulator.py` ile dahili IoT Simülasyon Motoru geliştir:
  - [ ] Arka planda gerçekçi LDR ışık değişimi ve ortam gürültüsü üretimi
  - [ ] Manuel tetikleme metodları (`trigger_knock()`, `set_light_level()`, `trigger_noise_spike()`)
  - [ ] Odak/Müsait LED durum senkronizasyonu
- [ ] `HARDWARE_MODE=simulator|serial` ayarına göre otomatik fabrika (factory) seçimi ve FastAPI lifespan entegrasyonu
- [ ] Simülatör kontrol uç noktalarını ekle (`/api/v1/simulator/knock`, `/light`, `/noise`, `/status`) — sadece `simulator` modunda aktif
- [ ] Gelen sensör/kesinti verilerini otomatik olarak veritabanına kaydet ve WebSocket üzerinden yayınla
- [ ] Simülatör ve seri protokol ayrıştırma birim testlerini yaz

## Doğrulama Kriterleri
- `HARDWARE_MODE=simulator` ile kesintisiz sensör akışı ve manuel olay tetikleme çalışıyor.
- `HARDWARE_MODE=serial` geçersiz portta uygulamayı çökertmeden güvenli hata/yeniden deneme yapıyor.
- Tüm testler ve lint kontrolleri sıfır hata ile geçiyor.
