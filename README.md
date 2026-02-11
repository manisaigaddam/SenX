# SenX — Decentralized IoT Sensor Data Marketplace

**Real sensors. Real payments. Real verification.**

SenX is a decentralized marketplace where IoT sensors (ESP32 + BMP280) sell live environmental data — temperature, pressure, altitude — to AI agent buyers through x402 micropayments on Monad blockchain. Every reading is device-signed with HMAC-SHA256 and verifiable on-chain.

---

## Architecture

```
┌──────────┐    WireGuard    ┌─────────────┐    x402     ┌──────────────┐
│  ESP32   │ ──────VPN─────> │ x402 Server │ <────────── │ Buyer Agent  │
│  BMP280  │   (10.0.0.2)   │  (VPS:3402) │ ──data───>  │  (OpenClaw)  │
│  HMAC    │                 │  Express.js │             │  pays + verif│
└──────────┘                 └──────┬──────┘             └──────┬───────┘
                                    │                           │
                             ┌──────┴──────┐             ┌──────┴───────┐
                             │   Monad     │             │   Monad      │
                             │ SensorReg.  │<────────────│  Payment tx  │
                             │ Reputation  │             │  Rate seller │
                             └─────────────┘             └──────────────┘
```

**Data flow:**
1. ESP32 reads sensor → signs with HMAC-SHA256 → serves on private WireGuard IP
2. Buyer agent hits x402 server → gets `402 Payment Required` with price
3. Buyer sends MON on-chain to seller wallet
4. Buyer retries with `X-PAYMENT: txHash` header → server verifies tx, fetches from ESP32, returns signed data
5. Buyer agent verifies `device_id` matches on-chain `deviceKeyHash`

---

## Project Structure

```
SenX/
├── contracts/                   # Solidity smart contracts (Monad Testnet)
│   ├── SensorRegistry.sol       # Sensor listing, pricing, device key hash
│   └── Reputation.sol           # Buyer ratings (1-5 stars, on-chain)
│
├── esp32/                       # Hardware firmware + setup
│   ├── esp32_wireguard.ino      # Arduino firmware (BMP280 + HMAC + WireGuard)
│   └── SETUP_GUIDE.md           # Wiring, flashing, WireGuard config
│
├── skills/                      # OpenClaw AI agent skills
│   ├── senx-seller/             # Seller agent (manages sensor + server)
│   │   ├── SKILL.md             # Agent instructions (the "brain")
│   │   ├── seller-server.js     # x402 payment server (Express.js)
│   │   ├── register.js          # Register sensor on-chain
│   │   ├── show-listing.js      # View on-chain listing
│   │   ├── update-listing.js    # Update all listing fields
│   │   ├── update-price.js      # Update prices only (cheaper gas)
│   │   ├── deactivate.js        # Pause listing
│   │   ├── reactivate.js        # Resume listing
│   │   ├── check-balance.js     # Wallet balance
│   │   └── package.json         # Dependencies (ethers, express, dotenv)
│   │
│   └── senx-buyer/              # Buyer agent (discovers + buys + verifies)
│       └── SKILL.md             # Agent instructions
│
├── platform/                    # Next.js web dashboard
│   ├── app/
│   │   ├── page.js              # Landing page (hero, trades, features)
│   │   ├── marketplace/page.js  # Live on-chain sensor registry
│   │   ├── seller/page.js       # Seller setup guide
│   │   └── buyer/page.js        # Buyer purchase guide
│   ├── components/              # Navbar, Footer, SensorCard, animations
│   ├── lib/contracts.js         # Contract addresses + ABIs
│   └── package.json
│
└── README.md
```

---

## Smart Contracts (Monad Testnet — Chain 10143)

| Contract | Address | Purpose |
|----------|---------|---------|
| SensorRegistry | `0x835e7cb0785bE5F8dA570e8f41Bc89fa21258F7c` | Sensor listings, pricing, device key hashes |
| Reputation | `0x2b74Bb452e0271E62b1F288592d9cF6C7ec42062` | Buyer reviews (1-5 stars, linked to tx) |

**SensorRegistry stores:**
- Seller wallet, public endpoint URL
- Sensor types (temperature, pressure, altitude)
- Location + lat/lng coordinates
- Price per reading + bundle price (in wei)
- Device key hash (SHA256 of HMAC signing key)
- Active status + timestamps

---

## x402 Protocol

x402 uses HTTP status code `402 Payment Required` for machine-to-machine micropayments:

```
1. GET /reading/temperature
   → 402 Payment Required
     X-Payment-Amount: 500000000000000  (0.0005 MON)
     X-Payment-Address: 0xSELLER...
     X-Payment-Chain: 10143

2. Buyer sends 0.0005 MON on-chain → seller wallet

3. GET /reading/temperature
   X-Payment: 0xTX_HASH...
   → 200 OK { temperature: 28.5, unit: "°C", signing: { method: "HMAC-SHA256" } }
```

### Server Endpoints

| Endpoint | Price | Returns |
|----------|-------|---------|
| `GET /health` | Free | Server status, wallet, pricing |
| `GET /reading/temperature` | PRICE_PER_READING | Temperature in °C |
| `GET /reading/pressure` | PRICE_PER_READING | Pressure in Pa |
| `GET /reading/altitude` | PRICE_PER_READING | Altitude in m |
| `GET /bundle` | PRICE_BUNDLE | All sensor data |

---

## Device Signing (HMAC-SHA256)

Every sensor reading is signed by the ESP32 hardware to prove data authenticity:

1. **ESP32** holds a secret key → signs each reading with HMAC-SHA256
2. **On-chain** stores `SHA256(secret_key)` as `deviceKeyHash` during registration
3. **Buyer** receives `device_id` in response → compares with on-chain hash → match = verified

This means a seller cannot return fake data — the signature proves the reading came from the physical device.

---

## Quick Start

### 1. Hardware (ESP32 + BMP280)
```bash
# Wire BMP280 via I2C (SDA→GPIO21, SCL→GPIO22)
# Flash esp32/esp32_wireguard.ino
# Configure WireGuard VPN to your VPS
```

### 2. Seller Agent
```bash
# Install OpenClaw
npm install -g openclaw
openclaw init

# Copy senx-seller skill
cp -r skills/senx-seller ~/.openclaw/skills/

# Start agent
openclaw chat
# Agent will: create wallet → ask for ESP32 IP → set prices → start server → register on-chain
```

### 3. Buyer Agent
```bash
# Copy senx-buyer skill
cp -r skills/senx-buyer ~/.openclaw/skills/

# Start agent
openclaw chat
# Agent will: create wallet → list sensors → buy data → verify signatures → rate sellers
```

### 4. Platform (Web Dashboard)
```bash
cd platform
npm install
npm run dev
# Open http://localhost:3000
```

---

## Seller Skill — How It Works

The seller skill uses **pre-built `.js` files** + **SKILL.md as the instruction manual**. The agent's only job is managing `.env` and running the right script.

### Agent Flow

```
User says "register my sensor"
         │
         ▼
┌─ Agent reads SKILL.md ─────────────────────────┐
│  1. Fetch device hash: curl ESP32_URL/device-info│
│  2. Ask user: VPS IP, location, coordinates     │
│  3. Write REG_* values to .env                  │
│  4. Run: node register.js                       │
│  5. Verify: node show-listing.js                │
└─────────────────────────────────────────────────┘
```

### .env (auto-managed by agent)

```env
PRIVATE_KEY=0x...
SELLER_WALLET=0x...
ESP32_URL=http://10.0.0.2
SELLER_PORT=3402
PRICE_PER_READING=500000000000000
PRICE_BUNDLE=1000000000000000
SENSOR_REGISTRY=0x835e7cb0785bE5F8dA570e8f41Bc89fa21258F7c
REPUTATION_CONTRACT=0x2b74Bb452e0271E62b1F288592d9cF6C7ec42062
REG_ENDPOINT=http://13.222.30.133:3402
REG_SENSOR_TYPES=temperature,pressure,altitude
REG_LOCATION=Delhi, India
REG_LAT=28676370
REG_LNG=77216500
REG_DEVICE_KEY_HASH=a482cbe0aa014afb...
```

### Script → .env Mapping

| Script | Reads from .env | Writes to chain |
|--------|----------------|-----------------|
| `register.js` | `REG_*`, `PRICE_*`, `PRIVATE_KEY`, `SENSOR_REGISTRY` | `registry.register(...)` |
| `update-listing.js` | `REG_*` (fetches current on-chain values for unchanged fields) | `registry.updateListing(...)` |
| `update-price.js` | `PRICE_PER_READING`, `PRICE_BUNDLE` | `registry.updatePrice(...)` |
| `deactivate.js` | `PRIVATE_KEY`, `SENSOR_REGISTRY` | `registry.deactivate()` |
| `reactivate.js` | `PRIVATE_KEY`, `SENSOR_REGISTRY` | `registry.reactivate()` |
| `show-listing.js` | `SELLER_WALLET`, `SENSOR_REGISTRY` | (read-only) |
| `check-balance.js` | `PRIVATE_KEY` | (read-only) |
| `seller-server.js` | `ESP32_URL`, `SELLER_WALLET`, `PRICE_*`, `SELLER_PORT` | (runtime server) |

---

## Tech Stack

| Component | Technology |
|-----------|-----------|
| Blockchain | Monad Testnet (Chain 10143) |
| Payments | x402 Protocol (HTTP 402) |
| Signing | HMAC-SHA256 (device-level) |
| Agents | OpenClaw (local AI agents) |
| Hardware | ESP32 + BMP280 (I2C) |
| VPN | WireGuard (ESP32 ↔ VPS) |
| Server | Express.js + ethers.js |
| Frontend | Next.js 14 + Tailwind + Framer Motion |
| Contracts | Solidity ^0.8.24 |

---

## License

MIT
