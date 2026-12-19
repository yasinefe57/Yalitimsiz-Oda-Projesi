# OdakGuard IoT — Geliştirme, Mimari ve Tasarım Kuralları

## 1. Monorepo Yapısı
```text
Yalitimsiz-Oda-Projesi/
├── backend/          # FastAPI, SQLAlchemy (SQLite), WebSockets, PySerial & Simülatör
│   ├── app/
│   ├── tests/
│   └── pyproject.toml
├── web/              # React + Vite + TypeScript + Tailwind + Framer Motion + Recharts
│   └── src/
├── mobile/           # React Native (Expo + TypeScript + NativeWind) — yerel APK hazır
│   └── src/
├── docs/
│   ├── DEV_RULES.md
│   └── phases/       # faz-0.md – faz-8.md
├── .env.example
├── .editorconfig
├── .gitignore
├── .prettierrc.json
└── TODO.md
```

## 2. Faz Bazlı Çalışma ve Sıfır Hata Kuralı
- Her faz yalnızca ilgili `docs/phases/faz-X.md` kapsamındaki işleri yürütür.
- Bir faz tamamlanmadan önce şu kontrollerin tamamı sıfır hata ile geçmelidir:
  - **Backend:** `ruff check .` ve `pytest`
  - **Web:** `npm run lint`, `npx tsc --noEmit`, `npm run build`
  - **Mobil:** `npm run lint`, `npx tsc --noEmit`
- Doğrulama tamamlanınca ilgili `faz-X.md` maddeleri ve ana `TODO.md` güncellenir.

## 3. Güvenlik Standartları
- **API & WebSocket Auth:** Tüm korumalı REST uç noktaları `X-API-Key` başlığı, WebSocket bağlantıları ise `token` parametresi/başlığı ile doğrulanır.
- **Katı CORS:** Yalnızca `.env` içinde tanımlı `CORS_ORIGINS` adreslerine izin verilir (production/local ağda kontrolsüz `*` kullanılmaz).
- **Rate Limiting:** Kötüye kullanım ve sensör/istek taşmalarını önlemek için IP/endpoint bazlı hız sınırı uygulanır.
- **Girdi Doğrulama & SQL Injection Koruması:** Tüm girişler Pydantic v2 ile sıkı tiplenir; tüm veritabanı sorguları yalnızca SQLAlchemy ORM/parametrik sorgularla yapılır.
- **Gizli Veriler:** `.env` dosyaları asla git'e eklenmez.

## 4. Performans Standartları
- **Web & Mobil Render Optimizasyonu:** Yüksek frekanslı WebSocket sensör verileri için izole state yönetimi, `React.memo`, `useMemo` ve `useCallback` kullanılır.
- **WebSocket Dayanıklılığı:** Bağlantı kopmalarında üstel geri çekilme (exponential backoff) ile otomatik yeniden bağlanma (auto-reconnect) uygulanır.
- **Kaynak Temizliği:** Tüm timer, WebSocket ve event listener'lar unmount sırasında temizlenir.

## 5. Ortak Tasarım Sistemi (Web + Mobil)
Web ve Mobil uygulama aynı görsel dili paylaşır:

| Token | Focus Dark (Varsayılan) | Daylight (Açık Tema) | Kullanım |
| :--- | :--- | :--- | :--- |
| Arka Plan | `#090D16` | `#F4F7FB` | Ana tuval |
| Yüzey (Glass) | `rgba(17, 24, 39, 0.72)` | `rgba(255, 255, 255, 0.78)` | Kartlar, paneller |
| Kenarlık | `rgba(148, 163, 184, 0.16)` | `rgba(15, 23, 42, 0.10)` | İnce glass kenarlık |
| Birincil Metin | `#F8FAFC` | `#0F172A` | Başlıklar, ana metin |
| İkincil Metin | `#94A3B8` | `#475569` | Yardımcı etiketler |
| **ODAK MODU** | `#F43F5E` (Rose/Crimson) | `#E11D48` | Kırmızı LED / Rahatsız Etme |
| **MÜSAİT** | `#10B981` (Emerald) | `#059669` | Yeşil LED / Müsait |
| **Uyarı / Kesinti** | `#F59E0B` (Amber) | `#D97706` | Kapı tıklaması / Işık / Gürültü |
| **Vurgu (Accent)** | `#6366F1` (Indigo) | `#4F46E5` | Etkileşimli kontroller, grafikler |

- **Zorunlu UX Durumları:** Her veri bileşeni için *Skeleton Loader*, *Empty State* ve *Toast / Hata Geri Bildirimi* bulunur.
