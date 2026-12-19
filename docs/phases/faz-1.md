# Faz 1 — Backend Çekirdeği & Güvenlik

## Hedef
FastAPI tabanlı güvenli, hızlı, SQLite + SQLAlchemy ORM destekli backend çekirdeğini ve gerçek zamanlı WebSocket altyapısını kurmak.

## Görevler
- [ ] `backend/requirements.txt` (FastAPI, Uvicorn, SQLAlchemy, Pydantic v2, PySerial, slowapi/rate-limit, pytest, httpx, ruff) oluştur
- [ ] `backend/app/core/config.py` ile `.env` tabanlı Pydantic Settings yapılandırması kur
- [ ] `backend/app/core/security.py` ile API Key (`X-API-Key`), WebSocket token doğrulama, katı CORS ve rate limiting middleware ekle
- [ ] `backend/app/db/database.py` ile SQLite bağlantısı ve session yönetimi kur
- [ ] `backend/app/models/` altında ORM modellerini oluştur:
  - [ ] `FocusSession` (odak seansları: başlangıç, bitiş, hedef süre, mod, odak skoru, kesinti sayısı)
  - [ ] `InterruptionLog` (kesinti kayıtları: tip [knock/light/noise], şiddet, zaman damgası, seans ID)
  - [ ] `SensorReading` (anlık sensör verileri: ses/titreşim, LDR ışık değeri, LED durumu)
  - [ ] `RoomState` (oda durumu: `FOCUS` / `AVAILABLE`, aktif LED rengi, aktif seans ID)
- [ ] `backend/app/schemas/` altında katı Pydantic v2 request/response şemaları oluştur
- [ ] `backend/app/ws/manager.py` ile gerçek zamanlı WebSocket bağlantı yöneticisi (broadcast, heartbeat, auth) geliştir
- [ ] `backend/app/api/routes/` altında REST uç noktalarını yaz:
  - [ ] `/api/v1/health` (sistem durumu)
  - [ ] `/api/v1/room/state` (GET/PUT — Odak/Müsait durumu değiştirme)
  - [ ] `/api/v1/sessions` (CRUD — seans başlatma, durdurma, listeleme)
  - [ ] `/api/v1/interruptions` (GET/POST — kesinti logları)
  - [ ] `/api/v1/sensors/latest` (GET — son sensör verileri)
  - [ ] `/ws/live` (WebSocket canlı akış)
- [ ] `backend/tests/` altında temel API, güvenlik (401/429/CORS) ve WebSocket birim testlerini yaz

## Doğrulama Kriterleri
- `ruff check` ve `pytest` sıfır hata ile geçiyor.
- API key olmadan korumalı uç noktalar `401` dönüyor.
- WebSocket canlı yayın çalışıyor.
