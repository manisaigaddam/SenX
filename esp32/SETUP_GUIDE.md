# SenX ESP32 Sensor Setup Guide

> Complete 2-step guide: Hardware wiring + VPS WireGuard VPN setup

```
YOUR SETUP:
────────────────────────────────────────────────────────

  Your Room                         Cloud (AWS VPS)
  ┌─────────────┐                   ┌──────────────────┐
  │ ESP32+BMP280│───WireGuard VPN──▶│ VPS (10.0.0.1)   │
  │ (10.0.0.2)  │   encrypted       │                  │
  │             │   tunnel           │ ┌──────────────┐ │
  │ Serves:     │                   │ │ OpenClaw      │ │
  │  /reading   │◀─── curl ────────│ │ Agent         │ │
  │  /health    │                   │ │               │ │
  │  /device-info│                  │ └──────────────┘ │
  └─────────────┘                   └──────────────────┘
                                           │
                                    ┌──────▼──────────┐
                                    │ x402 Seller     │
                                    │ Server (:3402)  │
                                    │ → public URL    │
                                    └─────────────────┘

  Only the VPS can reach 10.0.0.2 (ESP32)
  Buyers reach the seller server via public URL
  ESP32 IP is NEVER exposed to buyers
```

---

## Step 1: Hardware Setup (ESP32 + BMP280)

### 1.1 Components

| Component | Description | Notes |
|-----------|-------------|-------|
| ESP32 DevKit V1 | Main microcontroller | Any ESP32 board works |
| BMP280 | Temperature + Pressure sensor | I2C module |
| 4 jumper wires | Male-to-Female or Male-to-Male | For connections |
| Micro USB cable | Data cable (not charge-only!) | To program ESP32 |

### 1.2 Wiring

```
BMP280 Module          ESP32 DevKit
─────────────          ────────────
VCC           →        3.3V  (⚠️ NOT 5V!)
GND           →        GND
SCL           →        GPIO 22
SDA           →        GPIO 21
```

### 1.3 Arduino IDE Setup

**Install ESP32 Board:**
1. Open Arduino IDE
2. Go to: `File → Preferences`
3. In "Additional Board Manager URLs", add:
   ```
   https://raw.githubusercontent.com/espressif/arduino-esp32/gh-pages/package_esp32_index.json
   ```
4. Go to: `Tools → Board → Boards Manager`
5. Search **"esp32"** → Install **ESP32 by Espressif Systems**

**Install Libraries:**
1. Go to: `Sketch → Include Library → Manage Libraries`
2. Search and install each:
   - **Adafruit BMP280** (by Adafruit)
   - **Adafruit Unified Sensor** (by Adafruit)
   - **ArduinoJson** (by Benoit Blanchon)
   - **WireGuard-ESP32** (by ciniml — search "WireGuard")

**Select Board:**
1. `Tools → Board → ESP32 Arduino → ESP32 Dev Module`
2. `Tools → Port` → Select your ESP32's COM port

### 1.4 Generate Device Signing Key

On your VPS or any machine with OpenSSL:

```bash
# Generate a unique 32-byte hex key for this device
openssl rand -hex 32
```

**Output example:** `a3f1b7c9e2d4f6a8b0c1d3e5f7a9b2c4d6e8f0a1b3c5d7e9f0a2b4c6d8e0f1`

Save this — you'll need it for the ESP32 CONFIG and for on-chain registration.

### 1.5 Configure & Upload

1. Open `esp32_wireguard.ino` in Arduino IDE
2. Fill in the CONFIG section (see Step 2 for WireGuard keys):

```cpp
// WiFi
const char* WIFI_SSID     = "YourWiFiName";
const char* WIFI_PASSWORD  = "YourWiFiPassword";

// WireGuard (from Step 2)
char private_key[]          = "from-step-2";
char public_key_of_server[] = "from-step-2";
char endpoint_address[]     = "your-vps-ip";

// Device Signing (from step 1.4)
const char* DEVICE_SIGNING_KEY = "your-64-char-hex-key";

// Customize VPN IP if running multiple sensors
IPAddress local_ip(10, 0, 0, 2);  // Change last number for each device
```

3. Click **Upload** (→ button)
4. Open **Serial Monitor** (115200 baud) to see boot output
5. Note the **Device ID** printed — you'll need this for on-chain registration

---

## Step 2: VPS + WireGuard Setup (AWS)

### 2.1 Create AWS EC2 Instance

1. Log into AWS Console → EC2 → Launch Instance
2. Settings:
   - **AMI:** Ubuntu 22.04 LTS
   - **Instance type:** t2.micro (free tier)
   - **Key pair:** Create or select one
   - **Security Group:** Create new (see 2.5)
3. Launch and note the **Public IP**

### 2.2 Install WireGuard

SSH into your VPS:

```bash
ssh -i your-key.pem ubuntu@YOUR_VPS_IP
```

Install WireGuard:

```bash
sudo apt update && sudo apt install wireguard -y
```

### 2.3 Generate Keys

```bash
# Generate VPS (server) keys
wg genkey | tee /etc/wireguard/server_private.key | wg pubkey > /etc/wireguard/server_public.key

# Generate ESP32 (client) keys
wg genkey | tee /etc/wireguard/esp32_private.key | wg pubkey > /etc/wireguard/esp32_public.key

# Display all keys — COPY THESE!
echo ""
echo "════════════════════════════════════════════"
echo "  SAVE THESE KEYS"
echo "════════════════════════════════════════════"
echo "VPS Private Key:    $(cat /etc/wireguard/server_private.key)"
echo "VPS Public Key:     $(cat /etc/wireguard/server_public.key)"
echo "ESP32 Private Key:  $(cat /etc/wireguard/esp32_private.key)"
echo "ESP32 Public Key:   $(cat /etc/wireguard/esp32_public.key)"
echo "════════════════════════════════════════════"
```

**Copy these keys!** You need them for:
- `VPS Private Key` → goes in VPS wg0.conf (step 2.4)
- `VPS Public Key` → goes in ESP32 code as `public_key_of_server`
- `ESP32 Private Key` → goes in ESP32 code as `private_key`
- `ESP32 Public Key` → goes in VPS wg0.conf (step 2.4)

### 2.4 Configure WireGuard on VPS

```bash
sudo nano /etc/wireguard/wg0.conf
```

Paste this (replace keys!):

```ini
[Interface]
Address = 10.0.0.1/24
ListenPort = 51820
PrivateKey = PASTE_VPS_PRIVATE_KEY_HERE

[Peer]
# ESP32 Sensor Node
PublicKey = PASTE_ESP32_PUBLIC_KEY_HERE
AllowedIPs = 10.0.0.2/32
```

**Adding multiple sensors?** Add more `[Peer]` blocks with different IPs:

```ini
[Peer]
# Sensor Node 2
PublicKey = SECOND_ESP32_PUBLIC_KEY
AllowedIPs = 10.0.0.3/32

[Peer]
# Sensor Node 3
PublicKey = THIRD_ESP32_PUBLIC_KEY
AllowedIPs = 10.0.0.4/32
```

Start WireGuard:

```bash
# Start now
sudo wg-quick up wg0

# Auto-start on boot
sudo systemctl enable wg-quick@wg0

# Verify it's running
sudo wg show
```

### 2.5 AWS Security Groups

In AWS Console → EC2 → Security Groups → Edit inbound rules:

| Type | Port | Source | Purpose |
|------|------|--------|---------|
| SSH | 22 | Your IP only | Admin access |
| Custom UDP | 51820 | 0.0.0.0/0 | WireGuard (ESP32 NAT IP varies) |

**Do NOT open port 3402 here!** Use Cloudflare Tunnel instead (see seller skill guide).

If you prefer to use public IP directly (simpler but exposes IP):

| Type | Port | Source | Purpose |
|------|------|--------|---------|
| Custom TCP | 3402 | 0.0.0.0/0 | x402 seller server |

### 2.6 Install Node.js (for seller server)

```bash
# Install Node.js 20 LTS
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs

# Verify
node --version
npm --version
```

---

## Testing

### From VPS — Test ESP32 Connection

```bash
# Ping ESP32 through VPN
ping 10.0.0.2

# Get sensor reading
curl http://10.0.0.2/reading

# Check device info (deviceId for on-chain registration)
curl http://10.0.0.2/device-info

# Check health
curl http://10.0.0.2/health
```

### Expected `/reading` Response

```json
{
  "device_id": "a3f1b7c9e2d4f6a8b0c1d3e5f7a9b2c4...",
  "device_name": "SenX-Node-1",
  "mac_address": "AA:BB:CC:DD:EE:FF",
  "timestamp": 1707234567,
  "data": {
    "temperature": { "value": 28.5, "unit": "celsius" },
    "pressure": { "value": 1013.25, "unit": "hPa" },
    "altitude": { "value": 50.2, "unit": "meters" }
  },
  "signing": {
    "method": "HMAC-SHA256",
    "signature": "7f3a8b2c1d4e5f6a...",
    "signed_payload": "{\"temperature\":...}|1707234567|a3f1b7..."
  }
}
```

### Expected `/device-info` Response

```json
{
  "device_id": "a3f1b7c9e2d4f6a8b0c1d3e5f7a9b2c4...",
  "device_name": "SenX-Node-1",
  "signing_method": "HMAC-SHA256",
  "vpn_ip": "10.0.0.2",
  "instruction": "Use device_id as deviceKeyHash when calling SensorRegistry.register()"
}
```

---

## How Device Signing Works

```
┌─────────────────────────────────────────────────────────────┐
│                   DEVICE SIGNING FLOW                        │
├─────────────────────────────────────────────────────────────┤
│                                                              │
│  1. ESP32 has a secret DEVICE_SIGNING_KEY (in flash)        │
│                                                              │
│  2. On boot: deviceId = SHA256(DEVICE_SIGNING_KEY)          │
│     This is stored on-chain during sensor registration       │
│                                                              │
│  3. On each reading:                                         │
│     payload = sensorData + "|" + timestamp + "|" + deviceId │
│     signature = HMAC-SHA256(payload, DEVICE_SIGNING_KEY)    │
│                                                              │
│  4. Response includes: data + signature + deviceId          │
│                                                              │
│  5. Seller server passes through signature unchanged        │
│                                                              │
│  6. Buyer receives data + signature:                        │
│     - Reads deviceKeyHash from SensorRegistry on-chain      │
│     - Confirms deviceId in response matches on-chain value  │
│     - Signature proves data was produced by that device     │
│     - Timestamp proves data is fresh (not replayed)         │
│                                                              │
│  WHY: Only the physical ESP32 knows the signing key,        │
│       so forged data would have an invalid signature.       │
│                                                              │
└─────────────────────────────────────────────────────────────┘
```

---

## Troubleshooting

| Issue | Fix |
|-------|-----|
| BMP280 not found | Check wiring: VCC→3.3V (NOT 5V!), try address 0x77 |
| WiFi won't connect | Check SSID/password, must be 2.4GHz (not 5GHz) |
| WireGuard won't connect | Check VPS firewall allows UDP 51820 |
| `ping 10.0.0.2` fails | Check ESP32 Serial Monitor for errors |
| Time sync fails | ESP32 needs internet BEFORE WireGuard starts |
| Upload fails | Hold BOOT button while uploading, use data USB cable |
| Wrong keys | Regenerate: `wg genkey | tee priv | wg pubkey > pub` |
| Multiple sensors | Use different VPN IPs: 10.0.0.3, 10.0.0.4, etc. |
