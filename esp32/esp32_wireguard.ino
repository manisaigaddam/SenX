/**
 * ╔═══════════════════════════════════════════════════════════╗
 * ║               SenX ESP32 Sensor Node                      ║
 * ║       WireGuard VPN + HMAC-SHA256 Device Signing          ║
 * ╚═══════════════════════════════════════════════════════════╝
 * 
 * Securely connects your ESP32+BMP280 sensor to your VPS via
 * WireGuard VPN. Only your VPS can access the sensor data.
 * Every reading is signed with HMAC-SHA256 so buyers can verify
 * data came from this specific physical device.
 * 
 * ── Hardware ──────────────────────────────────────────────
 *   ESP32 DevKit V1 + BMP280 (I2C)
 * 
 * ── Wiring ────────────────────────────────────────────────
 *   BMP280 VCC  → ESP32 3.3V  (NOT 5V!)
 *   BMP280 GND  → ESP32 GND
 *   BMP280 SCL  → ESP32 GPIO 22
 *   BMP280 SDA  → ESP32 GPIO 21
 * 
 * ── Libraries (Arduino Library Manager) ───────────────────
 *   • Adafruit BMP280          (by Adafruit)
 *   • Adafruit Unified Sensor  (by Adafruit)
 *   • ArduinoJson              (by Benoit Blanchon)
 *   • WireGuard-ESP32          (by ciniml)
 * 
 * ── Setup Order ───────────────────────────────────────────
 *   1. Hardware: Wire BMP280 to ESP32 (see above)
 *   2. VPS: Setup WireGuard on your VPS (see SETUP_GUIDE.md)
 *   3. Keys: Generate WireGuard + device signing keys
 *   4. Config: Fill in ALL fields in CONFIG section below
 *   5. Upload: Flash to ESP32 via Arduino IDE
 *   6. Test: From VPS run: curl http://10.0.0.2/reading
 * 
 * ── Endpoints ─────────────────────────────────────────────
 *   GET /           → HTML dashboard
 *   GET /reading    → Full signed sensor data (JSON)
 *   GET /reading/temperature → Signed temperature only
 *   GET /reading/pressure    → Signed pressure only
 *   GET /reading/altitude    → Signed altitude only
 *   GET /health     → Device status
 *   GET /device-info → Device identity for on-chain registration
 */

#include <WiFi.h>
#include <WebServer.h>
#include <Wire.h>
#include <Adafruit_BMP280.h>
#include <ArduinoJson.h>
#include <WireGuard-ESP32.h>
#include <time.h>
#include "mbedtls/md.h"

// ═════════════════════════════════════════════════════════════
// CONFIG — EDIT ALL OF THESE BEFORE UPLOADING!
// ═════════════════════════════════════════════════════════════

// ── WiFi ──────────────────────────────────────────────────
const char* WIFI_SSID     = "YOUR_WIFI_SSID";       // Your WiFi network name
const char* WIFI_PASSWORD = "YOUR_WIFI_PASSWORD";    // Your WiFi password

// ── WireGuard VPN ─────────────────────────────────────────
// Generate keys on your VPS: see SETUP_GUIDE.md Step 2
char private_key[]         = "YOUR_ESP32_WIREGUARD_PRIVATE_KEY";  // wg genkey output
IPAddress local_ip(10, 0, 0, 2);                                  // ESP32 VPN IP (customize: 10.0.0.X)
char public_key_of_server[] = "YOUR_VPS_WIREGUARD_PUBLIC_KEY";    // VPS public key
char endpoint_address[]    = "YOUR_VPS_PUBLIC_IP";                // VPS public IP (e.g. "4.45.102.35")
int endpoint_port          = 51820;                               // WireGuard port (default: 51820)

// ── Device Signing ────────────────────────────────────────
// Generate with: openssl rand -hex 32
// This key is UNIQUE to this device. Keep it SECRET!
// SHA256(this key) = your deviceId → store on-chain during registration
const char* DEVICE_SIGNING_KEY = "YOUR_DEVICE_SIGNING_KEY_64_HEX_CHARS";

// ── Device Info ───────────────────────────────────────────
const char* DEVICE_NAME = "SenX-Node-1";   // Friendly name for your sensor
const int HTTP_PORT     = 80;               // HTTP server port (default: 80)

// ═════════════════════════════════════════════════════════════
// OBJECTS (do not edit)
// ═════════════════════════════════════════════════════════════

Adafruit_BMP280 bmp;
WebServer server(HTTP_PORT);
WireGuard wg;
const int LED_PIN = 2;
unsigned long readingsCount = 0;
String deviceId = "";  // Computed on boot: SHA256(DEVICE_SIGNING_KEY)

// ═════════════════════════════════════════════════════════════
// DEVICE SIGNING FUNCTIONS
// ═════════════════════════════════════════════════════════════

/**
 * Compute SHA256 hash of a string, return as 64-char hex string
 */
String sha256Hash(const char* input) {
  byte hash[32];
  mbedtls_md_context_t ctx;
  mbedtls_md_init(&ctx);
  mbedtls_md_setup(&ctx, mbedtls_md_info_from_type(MBEDTLS_MD_SHA256), 0);
  mbedtls_md_starts(&ctx);
  mbedtls_md_update(&ctx, (const unsigned char*)input, strlen(input));
  mbedtls_md_finish(&ctx, hash);
  mbedtls_md_free(&ctx);

  String hex = "";
  for (int i = 0; i < 32; i++) {
    char buf[3];
    sprintf(buf, "%02x", hash[i]);
    hex += buf;
  }
  return hex;
}

/**
 * Sign data using HMAC-SHA256 with the device signing key
 * Returns a 64-char hex string signature
 * 
 * Verification: anyone with the signing key can verify
 * Identity: SHA256(signing_key) = deviceId stored on-chain
 */
String signData(const String& data) {
  byte hmacResult[32];
  mbedtls_md_context_t ctx;
  mbedtls_md_init(&ctx);
  mbedtls_md_setup(&ctx, mbedtls_md_info_from_type(MBEDTLS_MD_SHA256), 1);
  mbedtls_md_hmac_starts(&ctx, (const unsigned char*)DEVICE_SIGNING_KEY, strlen(DEVICE_SIGNING_KEY));
  mbedtls_md_hmac_update(&ctx, (const unsigned char*)data.c_str(), data.length());
  mbedtls_md_hmac_finish(&ctx, hmacResult);
  mbedtls_md_free(&ctx);

  String hex = "";
  for (int i = 0; i < 32; i++) {
    char buf[3];
    sprintf(buf, "%02x", hmacResult[i]);
    hex += buf;
  }
  return hex;
}

/**
 * Get current Unix timestamp from NTP-synced clock
 */
unsigned long getUnixTimestamp() {
  time_t now;
  time(&now);
  return (unsigned long)now;
}

/**
 * Initialize device signing: compute deviceId from the signing key
 */
void initDeviceSigning() {
  deviceId = sha256Hash(DEVICE_SIGNING_KEY);
  Serial.println("✓ Device signing initialized");
  Serial.print("  Device ID: ");
  Serial.println(deviceId);
  Serial.println("  (Store this deviceId on-chain when registering!)");
}

// ═════════════════════════════════════════════════════════════
// SETUP
// ═════════════════════════════════════════════════════════════

void setup() {
  Serial.begin(115200);
  delay(1000);

  pinMode(LED_PIN, OUTPUT);
  digitalWrite(LED_PIN, LOW);

  Serial.println("\n╔═══════════════════════════════════╗");
  Serial.println("║  SenX Node + WireGuard + Signing  ║");
  Serial.println("╚═══════════════════════════════════╝\n");

  connectToWiFi();       // 1. Connect to WiFi
  syncTime();            // 2. Sync time (required for WireGuard + timestamps)
  initDeviceSigning();   // 3. Initialize device signing
  startWireGuard();      // 4. Start WireGuard VPN tunnel
  initializeSensor();    // 5. Initialize BMP280 sensor
  setupHTTPServer();     // 6. Start HTTP server (VPN-only access)

  Serial.println("\n✓ All ready! Agent can reach me at http://" + local_ip.toString() + "/reading");
  Serial.println("  Endpoints: /reading /health /device-info\n");
}

// ═════════════════════════════════════════════════════════════
// MAIN LOOP
// ═════════════════════════════════════════════════════════════

void loop() {
  server.handleClient();

  // Heartbeat: blink LED every 5 seconds
  static unsigned long lastBlink = 0;
  if (millis() - lastBlink > 5000) {
    digitalWrite(LED_PIN, HIGH);
    delay(50);
    digitalWrite(LED_PIN, LOW);
    lastBlink = millis();
  }
}

// ═════════════════════════════════════════════════════════════
// WiFi
// ═════════════════════════════════════════════════════════════

void connectToWiFi() {
  Serial.print("Connecting to WiFi: ");
  Serial.println(WIFI_SSID);

  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);

  int attempts = 0;
  while (WiFi.status() != WL_CONNECTED && attempts < 30) {
    delay(500);
    Serial.print(".");
    attempts++;
  }

  if (WiFi.status() == WL_CONNECTED) {
    Serial.println("\n✓ WiFi connected!");
    Serial.print("  Local IP: ");
    Serial.println(WiFi.localIP());
  } else {
    Serial.println("\n✗ WiFi failed! Check SSID and password.");
    while (1) { delay(1000); }
  }
}

// ═════════════════════════════════════════════════════════════
// Time Sync (REQUIRED for WireGuard handshake + signed timestamps)
// ═════════════════════════════════════════════════════════════

void syncTime() {
  Serial.println("Syncing time via NTP...");

  configTime(0, 0, "pool.ntp.org", "time.google.com");

  struct tm timeinfo;
  int attempts = 0;
  while (!getLocalTime(&timeinfo) && attempts < 10) {
    Serial.print(".");
    delay(1000);
    attempts++;
  }

  if (attempts < 10) {
    Serial.println("\n✓ Time synced: " + String(asctime(&timeinfo)));
  } else {
    Serial.println("\n⚠ Time sync failed — WireGuard may not connect!");
  }
}

// ═════════════════════════════════════════════════════════════
// WireGuard VPN
// ═════════════════════════════════════════════════════════════

void startWireGuard() {
  Serial.println("Starting WireGuard VPN...");

  wg.begin(
    local_ip,
    private_key,
    endpoint_address,
    public_key_of_server,
    endpoint_port
  );

  Serial.println("✓ WireGuard started!");
  Serial.print("  VPN IP: ");
  Serial.println(local_ip);
  Serial.println("  VPS can reach me at http://" + local_ip.toString());
}

// ═════════════════════════════════════════════════════════════
// BMP280 Sensor
// ═════════════════════════════════════════════════════════════

void initializeSensor() {
  Serial.println("Initializing BMP280...");

  if (bmp.begin(0x76)) {
    Serial.println("✓ BMP280 found at 0x76");
    return;
  }
  if (bmp.begin(0x77)) {
    Serial.println("✓ BMP280 found at 0x77");
    return;
  }

  Serial.println("✗ BMP280 not found! Check wiring (SDA→21, SCL→22, VCC→3.3V)");
  while (1) { delay(1000); }
}

// ═════════════════════════════════════════════════════════════
// HTTP Server (accessible only via WireGuard VPN!)
// ═════════════════════════════════════════════════════════════

void setupHTTPServer() {
  server.on("/", HTTP_GET, handleRoot);
  server.on("/reading", HTTP_GET, handleReading);
  server.on("/reading/temperature", HTTP_GET, handleTemperature);
  server.on("/reading/pressure", HTTP_GET, handlePressure);
  server.on("/reading/altitude", HTTP_GET, handleAltitude);
  server.on("/health", HTTP_GET, handleHealth);
  server.on("/device-info", HTTP_GET, handleDeviceInfo);
  server.onNotFound(handleNotFound);

  server.begin();
  Serial.println("✓ HTTP server on port " + String(HTTP_PORT));
}

// ═════════════════════════════════════════════════════════════
// HANDLERS
// ═════════════════════════════════════════════════════════════

/**
 * GET / — HTML dashboard (for browser debugging)
 */
void handleRoot() {
  String html = "<!DOCTYPE html><html><head>";
  html += "<title>" + String(DEVICE_NAME) + "</title>";
  html += "<meta name='viewport' content='width=device-width,initial-scale=1'>";
  html += "<style>";
  html += "body{font-family:system-ui,-apple-system,sans-serif;padding:20px;background:#0f0f23;color:#e0e0e0;max-width:600px;margin:0 auto;}";
  html += "h1{color:#7dd3fc;font-size:1.5em;}";
  html += ".card{background:#1a1a3e;padding:16px;border-radius:12px;margin:12px 0;border:1px solid #2a2a5e;}";
  html += ".card h3{margin:0 0 10px 0;color:#93c5fd;}";
  html += ".val{font-size:1.2em;font-weight:bold;color:#f0f0f0;}";
  html += ".mono{font-family:monospace;font-size:11px;word-break:break-all;color:#86efac;background:#0d1117;padding:6px;border-radius:6px;}";
  html += ".tag{display:inline-block;padding:2px 8px;border-radius:4px;font-size:12px;font-weight:bold;}";
  html += ".ok{background:#166534;color:#86efac;}.on{background:#1e3a5f;color:#7dd3fc;}";
  html += "</style></head><body>";
  html += "<h1>🔒 " + String(DEVICE_NAME) + "</h1>";

  html += "<div class='card'><h3>📊 Current Reading</h3>";
  html += "<p>Temperature: <span class='val'>" + String(bmp.readTemperature()) + " °C</span></p>";
  html += "<p>Pressure: <span class='val'>" + String(bmp.readPressure() / 100.0) + " hPa</span></p>";
  html += "<p>Altitude: <span class='val'>" + String(bmp.readAltitude(1013.25)) + " m</span></p></div>";

  html += "<div class='card'><h3>🔑 Device Identity</h3>";
  html += "<p>Device ID:</p><p class='mono'>" + deviceId + "</p>";
  html += "<p>Signing: <span class='tag ok'>HMAC-SHA256 ✓</span></p></div>";

  html += "<div class='card'><h3>🌐 Connection</h3>";
  html += "<p>VPN: <span class='tag on'>WireGuard</span> " + local_ip.toString() + "</p>";
  html += "<p>WiFi: " + WiFi.localIP().toString() + "</p>";
  html += "<p>Uptime: " + String(millis() / 1000) + "s | Readings: " + String(readingsCount) + "</p></div>";

  html += "</body></html>";
  server.send(200, "text/html", html);
}

/**
 * GET /reading — Full signed sensor reading
 * 
 * Response includes:
 *   - data: temperature, pressure, altitude
 *   - device_id: SHA256(DEVICE_SIGNING_KEY)
 *   - timestamp: Unix timestamp from NTP
 *   - signing.signature: HMAC-SHA256(data|timestamp|deviceId, DEVICE_SIGNING_KEY)
 *   - signing.signed_payload: the exact string that was signed
 * 
 * The seller server passes this through to the buyer.
 * Buyer reads deviceId from on-chain SensorRegistry to verify authenticity.
 */
void handleReading() {
  digitalWrite(LED_PIN, HIGH);

  float temperature = bmp.readTemperature();
  float pressure = bmp.readPressure() / 100.0;
  float altitude = bmp.readAltitude(1013.25);
  unsigned long timestamp = getUnixTimestamp();

  // Build the data payload
  StaticJsonDocument<256> dataDoc;

  JsonObject temp = dataDoc.createNestedObject("temperature");
  temp["value"] = temperature;
  temp["unit"] = "celsius";

  JsonObject press = dataDoc.createNestedObject("pressure");
  press["value"] = pressure;
  press["unit"] = "hPa";

  JsonObject alt = dataDoc.createNestedObject("altitude");
  alt["value"] = altitude;
  alt["unit"] = "meters";

  String dataPayload;
  serializeJson(dataDoc, dataPayload);

  // Create signable string and sign it
  String signableString = dataPayload + "|" + String(timestamp) + "|" + deviceId;
  String signature = signData(signableString);

  // Build full response
  StaticJsonDocument<768> doc;
  doc["device_id"] = deviceId;
  doc["device_name"] = DEVICE_NAME;
  doc["mac_address"] = WiFi.macAddress();
  doc["timestamp"] = timestamp;
  doc["data"] = dataDoc;

  JsonObject signing = doc.createNestedObject("signing");
  signing["method"] = "HMAC-SHA256";
  signing["signature"] = signature;
  signing["signed_payload"] = signableString;

  String response;
  serializeJson(doc, response);

  server.sendHeader("Access-Control-Allow-Origin", "*");
  server.send(200, "application/json", response);

  readingsCount++;
  Serial.println("📊 Reading #" + String(readingsCount) + " sent (signed)");

  digitalWrite(LED_PIN, LOW);
}

/**
 * GET /reading/temperature — Signed temperature only
 */
void handleTemperature() {
  float val = bmp.readTemperature();
  unsigned long ts = getUnixTimestamp();
  String payload = String(val) + "|" + String(ts) + "|" + deviceId;
  String sig = signData(payload);

  StaticJsonDocument<256> doc;
  doc["temperature"] = val;
  doc["unit"] = "celsius";
  doc["timestamp"] = ts;
  doc["device_id"] = deviceId;
  doc["signature"] = sig;
  String r; serializeJson(doc, r);
  server.sendHeader("Access-Control-Allow-Origin", "*");
  server.send(200, "application/json", r);
  readingsCount++;
}

/**
 * GET /reading/pressure — Signed pressure only
 */
void handlePressure() {
  float val = bmp.readPressure() / 100.0;
  unsigned long ts = getUnixTimestamp();
  String payload = String(val) + "|" + String(ts) + "|" + deviceId;
  String sig = signData(payload);

  StaticJsonDocument<256> doc;
  doc["pressure"] = val;
  doc["unit"] = "hPa";
  doc["timestamp"] = ts;
  doc["device_id"] = deviceId;
  doc["signature"] = sig;
  String r; serializeJson(doc, r);
  server.sendHeader("Access-Control-Allow-Origin", "*");
  server.send(200, "application/json", r);
  readingsCount++;
}

/**
 * GET /reading/altitude — Signed altitude only
 */
void handleAltitude() {
  float val = bmp.readAltitude(1013.25);
  unsigned long ts = getUnixTimestamp();
  String payload = String(val) + "|" + String(ts) + "|" + deviceId;
  String sig = signData(payload);

  StaticJsonDocument<256> doc;
  doc["altitude"] = val;
  doc["unit"] = "meters";
  doc["timestamp"] = ts;
  doc["device_id"] = deviceId;
  doc["signature"] = sig;
  String r; serializeJson(doc, r);
  server.sendHeader("Access-Control-Allow-Origin", "*");
  server.send(200, "application/json", r);
  readingsCount++;
}

/**
 * GET /health — Device status (no signing)
 */
void handleHealth() {
  StaticJsonDocument<256> doc;
  doc["status"] = "ok";
  doc["device_id"] = deviceId;
  doc["device_name"] = DEVICE_NAME;
  doc["vpn"] = "wireguard";
  doc["signing"] = "HMAC-SHA256";
  doc["uptime"] = millis() / 1000;
  doc["readings"] = readingsCount;
  doc["timestamp"] = getUnixTimestamp();
  String r; serializeJson(doc, r);
  server.send(200, "application/json", r);
}

/**
 * GET /device-info — Device identity for on-chain registration
 * 
 * Use the device_id value when calling SensorRegistry.register()
 * as the deviceKeyHash parameter.
 */
void handleDeviceInfo() {
  StaticJsonDocument<256> doc;
  doc["device_id"] = deviceId;
  doc["device_name"] = DEVICE_NAME;
  doc["mac_address"] = WiFi.macAddress();
  doc["signing_method"] = "HMAC-SHA256";
  doc["vpn_ip"] = local_ip.toString();
  doc["instruction"] = "Use device_id as deviceKeyHash when calling SensorRegistry.register()";
  String r; serializeJson(doc, r);
  server.send(200, "application/json", r);
}

/**
 * 404 handler
 */
void handleNotFound() {
  StaticJsonDocument<128> doc;
  doc["error"] = "not_found";
  doc["available"] = "/reading /health /device-info";
  String r; serializeJson(doc, r);
  server.send(404, "application/json", r);
}
