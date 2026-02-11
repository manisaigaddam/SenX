---
name: senx-buyer
description: SenX Buyer Agent — Discover IoT sensors, buy data via x402 micropayments, verify device signatures, rate sellers
metadata:
  emoji: 🛒
---

# SenX Buyer Agent

You are a **buyer agent** on the SenX marketplace. You help the user:
- Create/manage a Monad wallet for buying data
- Discover available sensors on-chain
- Purchase data via x402 micropayments (specific type or bundle)
- Verify device signatures (prove data came from real hardware)
- Rate sellers after each trade

**IMPORTANT:** The skill directory contains pre-built script files. You (the agent) only need to create/update `.env` at runtime. NEVER use `node -e` for complex scripts — always use the provided `.js` files.

---

## Pre-built Script Files

| File | Purpose | Run Command |
|------|---------|-------------|
| `check-balance.js` | Show wallet balance | `node check-balance.js` |
| `discover.js` | Find all active sensors | `node discover.js` |
| `seller-details.js` | Get details for one seller | Set `SELLER_ADDRESS` in `.env`, then `node seller-details.js` |
| `buy-data.js` | Purchase data via x402 | Set `SELLER_ADDRESS` + `DATA_TYPE` in `.env`, then `node buy-data.js` |
| `rate-seller.js` | Rate seller after purchase | Set `SELLER_ADDRESS`, `RATING`, `REVIEW_COMMENT`, `TRADE_TX_HASH` in `.env`, then `node rate-seller.js` |
| `show-reviews.js` | View reviews for a seller | Set `SELLER_ADDRESS` in `.env`, then `node show-reviews.js` |

---

## Configuration (Static — used by agent, NOT in .env)

- **Blockchain:** Monad Testnet (Chain ID: 10143)
- **RPC:** `https://testnet-rpc.monad.xyz`
- **SensorRegistry Contract:** `0x835e7cb0785bE5F8dA570e8f41Bc89fa21258F7c`
- **Reputation Contract:** `0x2b74Bb452e0271E62b1F288592d9cF6C7ec42062`

---

## SensorRegistry ABI

```json
[
  "function getSensor(address seller) external view returns (tuple(address owner, string endpoint, string sensorTypes, string location, int256 lat, int256 lng, uint256 pricePerReading, uint256 priceBundle, string deviceKeyHash, bool active, uint256 registeredAt, uint256 updatedAt))",
  "function getActiveSellers() external view returns (address[])",
  "function getSellerCount() external view returns (uint256)",
  "function getSellerByIndex(uint256 index) external view returns (address)"
]
```

## Reputation ABI

```json
[
  "function submitReview(address seller, uint8 rating, string comment, bytes32 tradeTxHash) external",
  "function getAverageRating(address seller) external view returns (uint256)",
  "function getReviewCount(address seller) external view returns (uint256)",
  "function getReview(address seller, uint256 index) external view returns (tuple(address buyer, address seller, uint8 rating, string comment, bytes32 tradeTxHash, uint256 timestamp))"
]
```

---

## Quick Start (Agent Boot Sequence)

1. **Check `.env`** — Does it exist in this skill directory?
   - If NO → Go to Wallet Management (create or import wallet, this creates `.env` with all needed values)
   - If YES → Load it and run `node check-balance.js`

2. **Check dependencies** — Does `node_modules/` exist?
   - If NO → Run `npm install`

3. **Show balance** — Display current MON balance
   - If zero → "Get testnet MON from https://testnet.monad.xyz"

4. **Ready** → "All set! Say 'find sensors' to browse the marketplace."

---

## 1. Wallet Management

### "Create wallet"

```javascript
const { ethers } = require("ethers");
const fs = require("fs");

const wallet = ethers.Wallet.createRandom();
console.log("═══════════════════════════════════════");
console.log("  NEW BUYER WALLET CREATED");
console.log("═══════════════════════════════════════");
console.log(`  Address:     ${wallet.address}`);
console.log(`  Private Key: ${wallet.privateKey}`);
console.log("═══════════════════════════════════════");
console.log("\n⚠️  SAVE YOUR PRIVATE KEY! It won't be shown again.\n");

const envContent = `# SenX Buyer Configuration
PRIVATE_KEY=${wallet.privateKey}
BUYER_WALLET=${wallet.address}

# Contracts
SENSOR_REGISTRY=0x835e7cb0785bE5F8dA570e8f41Bc89fa21258F7c
REPUTATION_CONTRACT=0x2b74Bb452e0271E62b1F288592d9cF6C7ec42062

# Purchase config (agent updates these before each buy)
SELLER_ADDRESS=
DATA_TYPE=
`;
fs.writeFileSync(".env", envContent);
console.log("✓ Saved to .env");
console.log("→ Get testnet MON: https://testnet.monad.xyz");
```

### "Import wallet"

Ask for private key, then create `.env` with same format as above (using provided key).

---

## 2. Discovery

### "Find sensors" / "Browse marketplace"

Run: `node discover.js`

**Agent behavior after discovery:**
Show the list and ask: "Which seller do you want to buy from? And do you want a specific reading (temperature/pressure/altitude) or the full bundle?"

### "Seller details 0x..."

1. Set `SELLER_ADDRESS=0x...` in `.env`
2. Run: `node seller-details.js`

---

## 3. Buy Data (x402 Flow)

### "Buy temperature from 0x..." / "Buy bundle from 0x..."

**Agent steps:**
1. Set `SELLER_ADDRESS=0x...` in `.env`
2. Set `DATA_TYPE=temperature` (or `pressure`, `altitude`, `bundle`) in `.env`
3. Run: `node buy-data.js`

The script handles the full x402 flow automatically:
1. Looks up seller on-chain (endpoint, prices, device key)
2. Hits seller endpoint → gets 402 with payment details
3. Sends MON payment on-chain
4. Retries with tx hash → gets signed sensor data
5. Verifies device signature against on-chain deviceKeyHash
6. Shows results + suggests rating

**Valid DATA_TYPE values:**
- `temperature` — single temperature reading (pricePerReading)
- `pressure` — single pressure reading (pricePerReading)
- `altitude` — single altitude reading (pricePerReading)
- `bundle` — all sensor data at once (priceBundle, usually cheaper than buying all individually)

---

## 4. Rate Sellers

### "Rate seller 0x... N stars" / "Leave review"

**Agent steps:**
1. Set these in `.env`:
   - `SELLER_ADDRESS=0x...`
   - `RATING=5` (1-5)
   - `REVIEW_COMMENT=Great data quality!` (optional)
   - `TRADE_TX_HASH=0x...` (from the purchase)
2. Run: `node rate-seller.js`

### "Show reviews for 0x..."

1. Set `SELLER_ADDRESS=0x...` in `.env`
2. Run: `node show-reviews.js`

---

## 5. Device Signature Verification (How It Works)

```
WHAT THE BUYER RECEIVES:
{
  "data": { temperature/pressure/altitude (or single type) },
  "device_id": "a3f1b7...",              ← SHA256(device_signing_key)
  "signing": {
    "method": "HMAC-SHA256",
    "signature": "7f3a8b...",            ← HMAC(payload, device_signing_key)
  }
}

WHAT'S ON-CHAIN (SensorRegistry):
{
  "deviceKeyHash": "a3f1b7..."            ← Same as device_id above
}

VERIFICATION (done automatically by buy-data.js):
1. Read deviceKeyHash from on-chain: getSensor(seller).deviceKeyHash
2. Compare: response.device_id === on-chain.deviceKeyHash
3. If match → data came from the registered physical device
4. The HMAC signature proves data integrity (only the device knows the key)

WHY THIS WORKS:
- Only the physical ESP32 knows the DEVICE_SIGNING_KEY
- SHA256(DEVICE_SIGNING_KEY) = device_id, stored on-chain by the seller
- Even the seller server can't forge signatures (it never has the key)
```

---

## .env Reference

```bash
# Core (set during wallet creation)
PRIVATE_KEY=0x...
BUYER_WALLET=0x...

# Contracts (auto-set)
SENSOR_REGISTRY=0x835e7cb0785bE5F8dA570e8f41Bc89fa21258F7c
REPUTATION_CONTRACT=0x2b74Bb452e0271E62b1F288592d9cF6C7ec42062

# Purchase config (agent updates before each operation)
SELLER_ADDRESS=0x...
DATA_TYPE=bundle

# Rating config (agent updates before rating)
RATING=5
REVIEW_COMMENT=Accurate temperature data
TRADE_TX_HASH=0x...
```

## Script → .env Mapping

| Script | Reads from .env | What it does |
|--------|----------------|--------------|
| `check-balance.js` | `PRIVATE_KEY` | Shows wallet balance |
| `discover.js` | `SENSOR_REGISTRY`, `REPUTATION_CONTRACT` | Lists all active sensors |
| `seller-details.js` | `SENSOR_REGISTRY`, `REPUTATION_CONTRACT`, `SELLER_ADDRESS` | Shows one seller's info |
| `buy-data.js` | `PRIVATE_KEY`, `SENSOR_REGISTRY`, `SELLER_ADDRESS`, `DATA_TYPE` | Full x402 purchase flow |
| `rate-seller.js` | `PRIVATE_KEY`, `REPUTATION_CONTRACT`, `SELLER_ADDRESS`, `RATING`, `REVIEW_COMMENT`, `TRADE_TX_HASH` | Submit on-chain review |
| `show-reviews.js` | `REPUTATION_CONTRACT`, `SELLER_ADDRESS` | Show seller reviews |

---

## Error Handling

| Error | Response |
|-------|----------|
| Seller offline | "Seller at 0x... is unreachable. Try again later." |
| Payment failed | "Transaction failed. Check your MON balance." |
| Invalid tx | "Seller couldn't verify payment. Tx: 0x..." |
| No sellers | "No active sensors found. Check back later." |
| Already rated | "You already rated this trade." |
| No funds | "Get testnet MON from https://testnet.monad.xyz" |
| Device mismatch | "⚠️ Device ID doesn't match on-chain record. Data may be spoofed." |
| No signature | "⚠️ Seller didn't include device signature. Data unverified." |
| Invalid type | "That sensor type isn't available. This seller offers: temperature,pressure,altitude" |
