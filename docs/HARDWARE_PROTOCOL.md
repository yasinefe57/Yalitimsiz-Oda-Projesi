# OdakGuard IoT — Donanım Seri Haberleşme Protokolü

Bu doküman, Arduino (USB Seri Port veya HC-05 Bluetooth COM Portu) ile OdakGuard Backend (`FastAPI`) arasındaki çift yönlü JSON seri haberleşme protokolünü tanımlar.

## 1. Bağlantı Parametreleri

| Parametre | Varsayılan Değer | Açıklama |
| :--- | :--- | :--- |
| Bağlantı Tipi | USB Serial / HC-05 Bluetooth SPP | İşletim sisteminde sanal COM portu (`COM3`, `/dev/ttyUSB0`, `/dev/rfcomm0`) |
| Baud Rate | `9600` | `.env` içindeki `SERIAL_BAUDRATE` ile yapılandırılabilir (300–115200) |
| Veri Biti / Eşlik / Dur Biti | `8N1` | 8 data bit, No parity, 1 stop bit |
| Çerçeveleme (Framing) | NDJSON (`\n` ile sonlanan tek satır JSON) | Her mesaj UTF-8 kodlu tek satır JSON nesnesi ve `\n` ile biter |

## 2. Arduino → Backend (Sensör Telemetri Paketi)

Arduino, sensör okumalarını periyodik olarak (varsayılan ~1 Hz) veya kapı tıklaması (`knock`) algılandığında anında tek satır JSON olarak gönderir.

### JSON Formatı
```json
{"knock": false, "ldr": 480, "noise": 36.4, "led": "FOCUS", "ts": 12450}
```

### Alan Şeması

| Alan | Tip | Aralık / Değerler | Açıklama |
| :--- | :--- | :--- | :--- |
| `knock` | `bool` | `true` / `false` | Piezo / titreşim sensöründen kapı tıklaması algılandı mı |
| `ldr` | `int` | `0` – `1023` | 10-bit Arduino ADC üzerinden LDR ışık sensörü ham değeri |
| `noise` | `float` | `0.0` – `150.0` | Mikrofon / ses sensöründen hesaplanan ortam gürültüsü (dB) |
| `led` | `string` | `"FOCUS"` \| `"AVAILABLE"` | Arduino üzerindeki durum LED'inin güncel modu (`FOCUS` = Kırmızı, `AVAILABLE` = Yeşil) |
| `ts` | `int` | `>= 0` | Arduino `millis()` veya Unix zaman damgası (milisaniye) |

### Hata Toleransı
- Boş satırlar, yarım kalmış çerçeveler, geçersiz JSON dizeleri veya şema dışı alan değerleri backend tarafından güvenli biçimde atlanır; uygulama çökmez ve `parse_errors` sayacı artırılır.

## 3. Backend → Arduino (LED / Mod Kontrol Komutu)

Kullanıcı web/mobil arayüzden oda durumunu değiştirdiğinde veya odak seansı başlattığında/durdurduğunda backend Arduino'ya mod komutunu gönderir.

### JSON Formatı
```json
{"cmd": "SET_MODE", "mode": "FOCUS"}
```

### Alan Şeması

| Alan | Tip | Aralık / Değerler | Açıklama |
| :--- | :--- | :--- | :--- |
| `cmd` | `string` | `"SET_MODE"` | Sabit komut tanımlayıcısı |
| `mode` | `string` | `"FOCUS"` \| `"AVAILABLE"` | Hedef oda/LED modu (`FOCUS`: Kırmızı LED, `AVAILABLE`: Yeşil LED) |

## 4. Otomatik Yeniden Bağlanma & Kesinti Algılama
- `HARDWARE_MODE=serial` modunda COM portu erişilemez veya kablo/Bluetooth bağlantısı koparsa backend uygulamayı çökertmeden üstel geri çekilme (exponential backoff) ile yeniden bağlanmayı dener.
- Bağlantı yeniden kurulduğunda son istenen LED modu (`SET_MODE`) Arduino'ya otomatik olarak tekrar gönderilir.
- Gelen paketler backend tarafından `SensorReading` tablosuna kaydedilir, eşik/olay koşulları sağlanırsa `InterruptionLog` oluşturulur ve WebSocket (`/ws/live`) üzerinden tüm istemcilere gerçek zamanlı yayınlanır.

## 5. Örnek Arduino Çıktı Döngüsü (Referans)
```cpp
// Arduino -> Backend (9600 baud)
Serial.print("{\"knock\":");
Serial.print(knockDetected ? "true" : "false");
Serial.print(",\"ldr\":");
Serial.print(analogRead(A0));
Serial.print(",\"noise\":");
Serial.print(noiseDb, 1);
Serial.print(",\"led\":\"");
Serial.print(isFocusMode ? "FOCUS" : "AVAILABLE");
Serial.print("\",\"ts\":");
Serial.print(millis());
Serial.println("}");
```
