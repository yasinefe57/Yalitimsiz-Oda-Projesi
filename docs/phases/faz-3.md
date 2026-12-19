# Faz 3 — Odak Analitik Motoru

## Hedef
Toplanan odak seansları ve kesinti verilerinden anlamlı metrikler (Odak Skoru, ısı haritası, toparlanma süresi, akıllı çalışma önerileri) üreten analitik servisini oluşturmak.

## Görevler
- [ ] `backend/app/services/analytics.py` servisini geliştir:
  - [ ] **Odak Skoru (0–100):** Seans süresi, kesinti sayısı, kesinti şiddeti ve kesintisiz blok uzunluğuna göre ağırlıklı skorlama algoritması
  - [ ] **Saatlik / Günlük Kesinti Isı Haritası (Heatmap):** Haftanın günleri × 24 saat matrisi
  - [ ] **Odak Toparlanma Süresi (Recovery Time):** Kesinti sonrası tekrar kesintisiz odak bloğuna dönüş süresi istatistikleri
  - [ ] **Akıllı Öneri Motoru:** En verimli çalışma saatleri, en sık kesinti kaynağı (kapı/ışık/gürültü) ve kişiselleştirilmiş odak önerileri
- [ ] Analitik REST uç noktalarını ekle:
  - [ ] `/api/v1/analytics/summary` (genel özet, ortalama odak skoru, toplam odak süresi, seri/streak)
  - [ ] `/api/v1/analytics/heatmap` (ısı haritası verisi)
  - [ ] `/api/v1/analytics/trends` (günlük/haftalık odak ve kesinti trendleri)
  - [ ] `/api/v1/analytics/recommendations` (akıllı çalışma önerileri)
  - [ ] `/api/v1/analytics/export/csv` (geçmiş seans ve kesinti raporu CSV dışa aktarma)
- [ ] Analitik hesaplamalar için edge-case (boş veri, sıfır kesinti, kısa seans) birim testleri yaz

## Doğrulama Kriterleri
- Boş veritabanında dahi analitik uç noktaları güvenli varsayılan değerler (0/boş liste) dönüyor.
- Hesaplama doğruluğu `pytest` ile onaylanıyor, `ruff check` temiz.
