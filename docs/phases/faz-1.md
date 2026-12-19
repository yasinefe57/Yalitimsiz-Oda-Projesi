# Faz 1 — Backend Çekirdeği & Güvenlik

## Hedef
FastAPI tabanlı güvenli, hızlı, SQLite + SQLAlchemy ORM destekli backend çekirdeğini ve gerçek zamanlı WebSocket altyapısını kurmak.

## Görevler
- [x] `backend/requirements.txt` (FastAPI, Uvicorn, SQLAlchemy, Pydantic v2, PySerial, slowapi/rate-limit, pytest, httpx, ruff) oluştur
- [x] `backend/app/core/config.py` ile `.env` tabanlı Pydantic Settings yapılandırması kur
- [x] `backend/app/core/security.py` ile API Key (`X-API-Key`), WebSocket token doğrulama, katı CORS ve rate limiting middleware ekle
- [x] `backend/app/db/database.py` ile SQLite bağlantısı ve session yönetimi kur
- [x] `backend/app/models/` altında ORM modellerini oluştur:
  - [x] `FocusSession` (odak seansları: başlangıç, bitiş, hedef süre, mod, odak skoru, kesinti sayısı)
  - [x] `InterruptionLog` (kesinti kayıtları: tip [knock/light/noise], şiddet, zaman damgası, seans ID)
  - [x] `SensorReading` (anlık sensör verileri: ses/titreşim, LDR ışık değeri, LED durumu)
  - [x] `RoomState` (oda durumu: `FOCUS` / `AVAILABLE`, aktif LED rengi, aktif seans ID)
- [x] `backend/app/schemas/` altında katı Pydantic v2 request/response şemaları oluştur
- [x] `backend/app/ws/manager.py` ile gerçek zamanlı WebSocket bağlantı yöneticisi (broadcast, heartbeat, auth) geliştir
- [x] `backend/app/api/routes/` altında REST uç noktalarını yaz:
  - [x] `/api/v1/health` (sistem durumu)
  - [x] `/api/v1/room/state` (GET/PUT — Odak/Müsait durumu değiştirme)
  - [x] `/api/v1/sessions` (CRUD — seans başlatma, durdurma, listeleme)
  - [x] `/api/v1/interruptions` (GET/POST — kesinti logları)
  - [x] `/api/v1/sensors/latest` (GET — son sensör verileri)
  - [x] `/ws/live` (WebSocket canlı akış)
- [x] `backend/tests/` altında temel API, güvenlik (401/429/CORS) ve WebSocket birim testlerini yaz

## Doğrulama Kriterleri
- `ruff check` ve `pytest` sıfır hata ile geçiyor.
- API key olmadan korumalı uç noktalar `401` dönüyor.
- WebSocket canlı yayın çalışıyor.
