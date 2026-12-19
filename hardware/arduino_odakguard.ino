/*
 * OdakGuard IoT — Arduino Uno / Nano Seri & HC-05 Bluetooth Taslagi
 *
 * Donanim Baglantisi:
 *   - Kirmizi LED (FOCUS / Rahatsiz Etmeyin): D9 (+ 220 Ohm direnc -> GND)
 *   - Yesil LED   (AVAILABLE / Musait)     : D10 (+ 220 Ohm direnc -> GND)
 *   - Piezo / Kapi Tiklama Sensoru         : A0 (+ 1M Ohm paralel direnc -> GND)
 *   - LDR Isik Sensoru (Gerilim Bolucu)    : A1 (5V - LDR - A1 - 10k Ohm - GND)
 *   - Ses / Mikrofon Sensoru (KY-037/MAX4466): A2
 *   - (Opsiyonel) HC-05 Bluetooth Modulu   : TX -> D4, RX -> D5 (gerilim bolucu ile 3.3V)
 *
 * Protokol (NDJSON, 9600 baud):
 *   Arduino -> Backend:
 *     {"knock":false,"ldr":412,"noise":38.5,"led":"AVAILABLE","ts":12345}
 *   Backend -> Arduino:
 *     {"cmd":"SET_MODE","mode":"FOCUS"}
 *     {"cmd":"SET_MODE","mode":"AVAILABLE"}
 */

// HC-05 Bluetooth uzerinden haberlesmek icin asagidaki satirin yorumunu kaldirin:
// #define USE_HC05_BLUETOOTH

#ifdef USE_HC05_BLUETOOTH
  #include <SoftwareSerial.h>
  constexpr uint8_t PIN_BT_RX = 4; // HC-05 TX -> Arduino D4
  constexpr uint8_t PIN_BT_TX = 5; // HC-05 RX -> Arduino D5 (1k/2k gerilim bolucu ile)
  SoftwareSerial btSerial(PIN_BT_RX, PIN_BT_TX);
  #define COMM_PORT btSerial
#else
  #define COMM_PORT Serial
#endif

// --- Pin Tanimlamalari ---
constexpr uint8_t PIN_LED_RED   = 9;   // FOCUS modu LED
constexpr uint8_t PIN_LED_GREEN = 10;  // AVAILABLE modu LED
constexpr uint8_t PIN_KNOCK     = A0;  // Piezo titresim/tiklama sensoru
constexpr uint8_t PIN_LDR       = A1;  // LDR isik sensoru (0-1023)
constexpr uint8_t PIN_MIC       = A2;  // Analog mikrofon sensoru

// --- Esik ve Zamanlama Ayarlari ---
constexpr unsigned long TELEMETRY_INTERVAL_MS = 1000; // 1 saniyede bir telemetri
constexpr unsigned long KNOCK_DEBOUNCE_MS     = 800;  // Cift tetikleme onleme
constexpr int           KNOCK_THRESHOLD       = 180;  // Piezo esik degeri (0-1023)
constexpr unsigned long BAUD_RATE             = 9600;

// --- Durum Degiskenleri ---
bool isFocusMode = false;
bool pendingKnock = false;
unsigned long lastTelemetryMs = 0;
unsigned long lastKnockMs = 0;
String incomingLine = "";

void applyLedMode(bool focus) {
  isFocusMode = focus;
  digitalWrite(PIN_LED_RED, focus ? HIGH : LOW);
  digitalWrite(PIN_LED_GREEN, focus ? LOW : HIGH);
}

float readNoiseDb() {
  // 20 ms pencerede peak-to-peak genlik olcumu ile yaklasik dB tahmini (30-110 dB)
  const unsigned long startMs = millis();
  int signalMin = 1023;
  int signalMax = 0;

  while (millis() - startMs < 20) {
    int sample = analogRead(PIN_MIC);
    if (sample > signalMax) signalMax = sample;
    if (sample < signalMin) signalMin = sample;
  }

  int peakToPeak = signalMax - signalMin;
  float db = 30.0f + (static_cast<float>(peakToPeak) / 1023.0f) * 80.0f;
  if (db < 0.0f) db = 0.0f;
  if (db > 150.0f) db = 150.0f;
  return db;
}

void sendTelemetry(bool knockFlag) {
  int ldrVal = analogRead(PIN_LDR);
  float noiseDb = readNoiseDb();
  unsigned long tsSec = millis() / 1000UL;

  COMM_PORT.print("{\"knock\":");
  COMM_PORT.print(knockFlag ? "true" : "false");
  COMM_PORT.print(",\"ldr\":");
  COMM_PORT.print(ldrVal);
  COMM_PORT.print(",\"noise\":");
  COMM_PORT.print(noiseDb, 1);
  COMM_PORT.print(",\"led\":\"");
  COMM_PORT.print(isFocusMode ? "FOCUS" : "AVAILABLE");
  COMM_PORT.print("\",\"ts\":");
  COMM_PORT.print(tsSec);
  COMM_PORT.println("}");
}

void handleCommandLine(const String &line) {
  // Beklenen format: {"cmd":"SET_MODE","mode":"FOCUS"} veya "AVAILABLE"
  if (line.indexOf("SET_MODE") == -1) {
    return;
  }

  if (line.indexOf("\"FOCUS\"") != -1) {
    applyLedMode(true);
    sendTelemetry(false);
  } else if (line.indexOf("\"AVAILABLE\"") != -1) {
    applyLedMode(false);
    sendTelemetry(false);
  }
}

void pollIncomingCommands() {
  while (COMM_PORT.available() > 0) {
    char c = static_cast<char>(COMM_PORT.read());
    if (c == '\n') {
      incomingLine.trim();
      if (incomingLine.length() > 0) {
        handleCommandLine(incomingLine);
      }
      incomingLine = "";
    } else if (c != '\r' && incomingLine.length() < 160) {
      incomingLine += c;
    }
  }
}

void setup() {
  pinMode(PIN_LED_RED, OUTPUT);
  pinMode(PIN_LED_GREEN, OUTPUT);
  applyLedMode(false); // Baslangic: AVAILABLE (Yesil LED)

  COMM_PORT.begin(BAUD_RATE);
  delay(200);
  sendTelemetry(false);
}

void loop() {
  pollIncomingCommands();

  const unsigned long now = millis();

  // Piezo kapi tiklama kontrolu (anlik yakalama + debounce)
  if (analogRead(PIN_KNOCK) >= KNOCK_THRESHOLD && (now - lastKnockMs) >= KNOCK_DEBOUNCE_MS) {
    lastKnockMs = now;
    pendingKnock = true;
    sendTelemetry(true);
    pendingKnock = false;
    lastTelemetryMs = now;
    return;
  }

  // Periyodik telemetri yayini
  if ((now - lastTelemetryMs) >= TELEMETRY_INTERVAL_MS) {
    lastTelemetryMs = now;
    sendTelemetry(pendingKnock);
    pendingKnock = false;
  }
}
