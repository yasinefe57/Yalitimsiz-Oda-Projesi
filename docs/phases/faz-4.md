# Faz 4 — Web: Tasarım Sistemi & Canlı Dashboard

## Hedef
React + Vite + TypeScript + Tailwind CSS + Framer Motion + Recharts ile "Focus Dark" (varsayılan) ve "Daylight" temalı, glassmorphism dokunuşlu, yüksek performanslı Web Dashboard çekirdeğini geliştirmek.

## Görevler
- [x] `web/` altında Vite + React + TypeScript + Tailwind CSS + Framer Motion + Recharts + Lucide Icons kurulumu
- [x] Tasarım sistemi token'larını ve tema yöneticisini (`Focus Dark` / `Daylight`) oluştur
- [x] Güvenli API istemcisi (`X-API-Key`) ve otomatik yeniden bağlanan (`auto-reconnect`) WebSocket hook'u (`useOdakSocket`) geliştir
- [x] Ortak UI bileşenleri: GlassCard, StatusBadge, SkeletonLoader, EmptyState, Toast bildirim sistemi
- [x] **Canlı "ODAK MODU / MÜSAİT" Durum Kartı:** Tek tıkla mod/LED değiştirme, canlı bağlantı göstergesi ve akıcı Framer Motion geçişleri
- [x] **Canlı Sensör Grafiği:** WebSocket üzerinden akan LDR ışık & gürültü verilerinin gerçek zamanlı Recharts grafiği (`React.memo` ile optimize)
- [x] **Pomodoro / Odak Zamanlayıcısı:** Seans başlatma/durdurma, backend senkronizasyonu ve görsel ilerleme halkası
- [x] **Anlık Kesinti Bildirim Akışı:** Kapı tıklaması / ışık değişimi / gürültü olaylarının canlı zaman tüneli ve toast uyarısı

## Doğrulama Kriterleri
- `npm run lint`, `tsc --noEmit` ve `npm run build` sıfır hata ile geçiyor.
- WebSocket kopup geldiğinde arayüz otomatik yeniden bağlanıyor.
- Dark/Light tema geçişi tüm bileşenlerde yüksek kontrastla çalışıyor.
