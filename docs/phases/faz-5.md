# Faz 5 — Web: İleri Analitik & Simülatör Kontrol Paneli

## Hedef
Web arayüzüne ileri seviye odak analitik ekranları (ısı haritası, seans raporları, PDF/CSV dışa aktarma, akıllı öneriler) ve sunum/test kolaylığı sağlayan gizlenebilir Simülatör Çekmecesi eklemek.

## Görevler
- [x] **Kesinti Isı Haritası (Heatmap):** Gün × Saat etkileşimli ısı haritası bileşeni (tooltip ve yoğunluk skalası ile)
- [x] **Odak Skoru & Trend Grafikleri:** Günlük/haftalık odak skoru, kesinti dağılımı ve toparlanma süresi kartları
- [x] **Akıllı Öneriler Paneli:** Backend analitik motorundan gelen kişiselleştirilmiş çalışma tavsiyeleri
- [x] **Geçmiş Seans Raporları Tablosu:** Filtreleme, sıralama, boş durum (empty state) ve iskelet yükleyici
- [x] **PDF / CSV Dışa Aktarma:** CSV indirme (backend API) ve temiz yazdırılabilir PDF rapor oluşturma
- [x] **Gizlenebilir Simülatör Çekmecesi (Simulator Drawer):**
  - [x] Tek tıkla "Kapı Tıklaması Simüle Et", "Işık Değiştir (LDR slider/buton)", "Gürültü Piki Oluştur" kontrolleri
  - [x] Sadece backend `simulator` modundayken veya geliştirici kısayolu ile açılıp kapanabilme
- [x] Gereksiz re-render kontrolü (`React.memo`, `useCallback`, `useMemo`) ve responsive tasarım doğrulaması

## Doğrulama Kriterleri
- `npm run lint`, `tsc --noEmit` ve `npm run build` sıfır hata ile geçiyor.
- Simülatör çekmecesinden tetiklenen olaylar anlık olarak grafik, bildirim akışı ve analitiklere yansıyor.
- CSV ve PDF dışa aktarma sorunsuz çalışıyor.
