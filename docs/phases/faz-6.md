# Faz 6 — Mobil: React Native Çekirdek & Canlı Kontrol

## Hedef
Expo + TypeScript + NativeWind ile Web arayüzüyle aynı tasarım dilini ("Focus Dark" / "Daylight") paylaşan, yerel ağdaki backend'e kolayca bağlanan ve canlı odak/LED kontrolü sunan React Native mobil uygulamanın çekirdeğini kurmak.

## Görevler
- [x] `mobile/` altında Expo (TypeScript) + NativeWind (Tailwind) + Lucide React Native + AsyncStorage kurulumu
- [x] Web ile ortak renk paleti, tipografi ve tema (`Focus Dark` / `Daylight`) sistemini kur
- [x] **Yerel Sunucu Ayar Ekranı:** Yerel Wi-Fi ağındaki backend IP/Port (`http://192.168.x.x:8000`) ve API Key yapılandırma + bağlantı testi ("Bağlantıyı Doğrula")
- [x] Güvenli HTTP istemcisi ve otomatik yeniden bağlanan (`auto-reconnect`) WebSocket yöneticisi
- [x] **Ana Kontrol Ekranı:**
  - [x] Tek dokunuşla "ODAK MODU / MÜSAİT" LED durum değiştirme butonu (haptic feedback + akıcı animasyon)
  - [x] Canlı seans sayacı (başlat/durdur) ve anlık sensör (ışık/gürültü) durum rozetleri
  - [x] Canlı kesinti uyarı kartları
- [x] Boş durumlar, yükleme iskeletleri ve toast/banner hata bildirimleri

## Doğrulama Kriterleri
- `npx tsc --noEmit` ve `npm run lint` sıfır hata ile geçiyor.
- Yerel ağ IP'si girildiğinde backend'e bağlanıp LED modunu anlık değiştirebiliyor.
- WebSocket kopmalarında uygulama çökmeden otomatik yeniden bağlanıyor.
