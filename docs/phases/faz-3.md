# Faz 3 — Odak Analitik Motoru

## Hedef
Toplanan odak seansları ve kesinti verilerinden anlamlı metrikler (Odak Skoru, ısı haritası, toparlanma süresi, akıllı çalışma önerileri) üreten analitik servisini oluşturmak.

## Görevler
- [x] `backend/app/services/analytics.py` servisini geliştir:
  - [x] **Odak Skoru (0–100):** Seans süresi, kesinti sayısı, kesinti şiddeti ve kesintisiz blok uzunluğuna göre ağırlıklı skorlama algoritması
  - [x] **Saatlik / Günlük Kesinti Isı Haritası (Heatmap):** Haftanın günleri × 24 saat matrisi
  - [x] **Odak Toparlanma Süresi (Recovery Time):** Kesinti sonrası tekrar kesintisiz odak bloğuna dönüş süresi istatistikleri
  - [x] **Akıllı Öneri Motoru:** En verimli çalışma saatleri, en sık kesinti kaynağı (kapı/ışık/gürültü) ve kişiselleştirilmiş odak önerileri
- [x] Analitik REST uç noktalarını ekle:
  - [x] `/api/v1/analytics/summary` (genel özet, ortalama odak skoru, toplam odak süresi, seri/streak)
  - [x] `/api/v1/analytics/heatmap` (ısı haritası verisi)
  - [x] `/api/v1/analytics/trends` (günlük/haftalık odak ve kesinti trendleri)
  - [x] `/api/v1/analytics/recommendations` (akıllı çalışma önerileri)
  - [x] `/api/v1/analytics/export/csv` (geçmiş seans ve kesinti raporu CSV dışa aktarma)
- [x] Analitik hesaplamalar için edge-case (boş veri, sıfır kesinti, kısa seans) birim testleri yaz

## Doğrulama Kriterleri
- Boş veritabanında dahi analitik uç noktaları güvenli varsayılan değerler (0/boş liste) dönüyor.
- Hesaplama doğruluğu `pytest` ile onaylanıyor, `ruff check` temiz.
