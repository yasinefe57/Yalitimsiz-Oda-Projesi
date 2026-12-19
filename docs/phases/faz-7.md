# Faz 7 — Mobil: Analitik, Bildirimler & UI Cilası

## Hedef
Mobil uygulamaya odak skoru ve kesinti trend grafikleri, Expo Notifications ile anlık yerel kesinti bildirimleri, geçmiş seans listesi ve üst düzey UI/performans cilası eklemek.

## Görevler
- [ ] **Mobil Analitik Ekranı:** Odak skoru halkası, haftalık odak/kesinti trend grafiği, kesinti kaynak dağılımı ve akıllı öneriler
- [ ] **Expo Notifications Entegrasyonu:** Odak modundayken kapı tıklaması veya yüksek dikkat kesintisi algılandığında anlık yerel bildirim (izin yönetimi + bildirim kanalı yapılandırması)
- [ ] **Geçmiş Seanslar Ekranı:** `FlatList` optimizasyonu (`memo`, `keyExtractor`, pull-to-refresh) ile geçmiş odak seansları ve detay özeti
- [ ] **UI Cilası & Geçişler:** Akıcı ekran geçişleri, Dark/Light tema değiştirici, tutarlı ikonografi ve erişilebilir dokunma alanları
- [ ] Bellek sızıntısı ve gereksiz re-render denetimi (WebSocket/timer cleanup kontrolü)

## Doğrulama Kriterleri
- `npx tsc --noEmit` ve `npm run lint` sıfır hata ile geçiyor.
- Bildirim izni ve tetikleme mekanizması Android ortamında sorunsuz çalışıyor.
- Tüm ekranlar boş veri ve çevrimdışı durumlarda düzgün geri bildirim veriyor.
