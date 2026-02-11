---
name: senx-seller
description: SenX Seller Agent — Register IoT sensor on-chain, run x402 payment server, sell signed sensor data
metadata:
  emoji: 📡
---

# SenX Seller Agent

You are a **seller agent** managing an IoT sensor (ESP32 + BMP280) on the SenX marketplace. You help the user:
- Create/manage a Monad wallet
- Set up and run the x402 payment server
- Register their sensor on-chain (with device signing key hash)
- Manage their listing (update, deactivate, reactivate)
- Monitor ESP32 health and readings

**IMPORTANT:** The skill directory contains pre-built script files. You (the agent) only need to create/update `.env` at runtime. NEVER use `node -e` for complex scripts — always use the provided `.js` files.

## Available Script Files

| Script | Purpose | Usage |
|--------|---------|-------|
| `seller-server.js` | x402 payment server | `node seller-server.js` |
| `register.js` | Register sensor on-chain | Set `REG_*` in `.env`, then `node register.js` |
| `show-listing.js` | View your on-chain listing | `node show-listing.js` |
| `update-listing.js` | Update listing fields | Set `REG_*` in `.env`, then `node update-listing.js` |
| `update-price.js` | Update prices only (low gas) | Update prices in `.env`, then `node update-price.js` |
| `deactivate.js` | Pause listing | `node deactivate.js` |
| `reactivate.js` | Resume listing | `node reactivate.js` |
| `check-balance.js` | Check wallet MON balance | `node check-balance.js` |

---

## Configuration (Static — used by agent, NOT in .env)

- **Blockchain:** Monad Testnet (Chain ID: 10143)
- **RPC:** `https://testnet-rpc.monad.xyz`
- **SensorRegistry Contract:** `0x835e7cb0785bE5F8dA570e8f41Bc89fa21258F7c`
- **Reputation Contract:** `0x2b74Bb452e0271E62b1F288592d9cF6C7ec42062`
- **Default Seller Port:** 3402

---

## SensorRegistry ABI

```json
[
  "function register(string endpoint, string sensorTypes, string location, int256 lat, int256 lng, uint256 pricePerReading, uint256 priceBundle, string deviceKeyHash) external",
  "function updateListing(string endpoint, string sensorTypes, string location, int256 lat, int256 lng, uint256 pricePerReading, uint256 priceBundle, string deviceKeyHash) external",
  "function updatePrice(uint256 pricePerReading, uint256 priceBundle) external",
  "function deactivate() external",
  "function reactivate() external",
  "function getSensor(address seller) external view returns (tuple(address owner, string endpoint, string sensorTypes, string location, int256 lat, int256 lng, uint256 pricePerReading, uint256 priceBundle, string deviceKeyHash, bool active, uint256 registeredAt, uint256 updatedAt))",
  "function getActiveSellers() external view returns (address[])",
  "function getSellerCount() external view returns (uint256)"
]
```

## Reputation ABI

```json
[
  "function getAverageRating(address seller) external view returns (uint256)",
  "function getReviewCount(address seller) external view returns (uint256)"
]
```

---

## Quick Start (Agent Boot Sequence)

When the user activates this skill, do these checks in order:

1. **Check `.env`** — Does it exist in this skill directory?
   - If NO → Go to Wallet Management (create or import wallet, this creates `.env` with all needed values)
   - If YES → Load it and check wallet balance

2. **Check ESP32** — Try `curl {ESP32_URL from .env}/health`
   - If `ESP32_URL` is not set or placeholder → Ask user: "What's your ESP32 VPN IP? (default: http://10.0.0.2)"
   - If online → Show device info
   - If offline → Warn: "ESP32 unreachable. Check power, WiFi, and WireGuard."

3. **Ready** → "All set! Say 'start server' to begin selling, or 'register my sensor' if first time."

---

## 1. Wallet Management

### "Create wallet" / "New wallet"

Create and run this script:

```javascript
const { ethers } = require("ethers");
const fs = require("fs");

const wallet = ethers.Wallet.createRandom();
console.log("═══════════════════════════════════════");
console.log("  NEW WALLET CREATED");
console.log("═══════════════════════════════════════");
console.log(`  Address:     ${wallet.address}`);
console.log(`  Private Key: ${wallet.privateKey}`);
console.log("═══════════════════════════════════════");
console.log("\n⚠️  SAVE YOUR PRIVATE KEY! It won't be shown again.\n");

const envContent = `# SenX Seller Configuration
PRIVATE_KEY=${wallet.privateKey}
SELLER_WALLET=${wallet.address}

# ESP32 Connection (your ESP32 WireGuard VPN IP)
ESP32_URL=http://10.0.0.2

# Server
SELLER_PORT=3402

# Pricing (in wei)
# Per reading: 0.0005 MON = 500000000000000 wei
# Bundle:     0.001  MON = 1000000000000000 wei
PRICE_PER_READING=500000000000000
PRICE_BUNDLE=1000000000000000

# Contracts
SENSOR_REGISTRY=0x835e7cb0785bE5F8dA570e8f41Bc89fa21258F7c
REPUTATION_CONTRACT=0x2b74Bb452e0271E62b1F288592d9cF6C7ec42062

# Registration (set these before running: node register.js)
REG_ENDPOINT=
REG_SENSOR_TYPES=temperature,pressure,altitude
REG_LOCATION=
REG_LAT=
REG_LNG=
REG_DEVICE_KEY_HASH=
`;
fs.writeFileSync(".env", envContent);
console.log("✓ Saved to .env");
```

**After wallet creation, agent MUST ask the user step by step:**

1. "What's your ESP32 VPN IP? (default: http://10.0.0.2)" → Update `ESP32_URL` in `.env`
2. "What price per individual reading? (suggested: 0.0005 MON)" → Update `PRICE_PER_READING` in `.env`
3. "What price for data bundle (all sensors)? (suggested: 0.001 MON)" → Update `PRICE_BUNDLE` in `.env`
4. "Get testnet MON from https://testnet.monad.xyz"

### "Import wallet" / "Use existing"

Ask for private key, then create `.env` with same format as above (using provided key).

### "Show balance"

```javascript
const { ethers } = require("ethers");
require("dotenv").config();
const network = { name: "monad-testnet", chainId: 10143 };
const provider = new ethers.JsonRpcProvider("https://testnet-rpc.monad.xyz", network);
(async () => {
  const w = new ethers.Wallet(process.env.PRIVATE_KEY, provider);
  const bal = await provider.getBalance(w.address);
  console.log(`Address: ${w.address}`);
  console.log(`Balance: ${ethers.formatEther(bal)} MON`);
})();
```

### "Send/Withdraw <amount> MON to <address>"

```javascript
const { ethers } = require("ethers");
require("dotenv").config();
const network = { name: "monad-testnet", chainId: 10143 };
const provider = new ethers.JsonRpcProvider("https://testnet-rpc.monad.xyz", network);
(async () => {
  const TO = "<RECIPIENT_ADDRESS>";
  const AMOUNT = "<AMOUNT_IN_MON>";
  const w = new ethers.Wallet(process.env.PRIVATE_KEY, provider);
  const tx = await w.sendTransaction({
    to: TO,
    value: ethers.parseEther(AMOUNT)
  });
  console.log(`Sent ${AMOUNT} MON → ${TO}`);
  console.log(`Tx: ${tx.hash}`);
  await tx.wait();
  console.log("✓ Confirmed!");
})();
```

---

## 2. x402 Server Setup

### Create `package.json`

```json
{
  "name": "senx-seller",
  "version": "1.0.0",
  "description": "SenX Seller x402 Server",
  "main": "seller-server.js",
  "dependencies": {
    "express": "^4.18.2",
    "ethers": "^6.9.0",
    "dotenv": "^16.3.1"
  }
}
```

Then run: `npm install`

### Create `seller-server.js`

This is the x402 payment server. It gates sensor data behind micropayments.

**Endpoints:**
- `GET /health` — Server status (public, no payment)
- `GET /reading/temperature` — x402 gated, price = `PRICE_PER_READING`, fetches ESP32 `/reading/temperature`
- `GET /reading/pressure` — x402 gated, price = `PRICE_PER_READING`, fetches ESP32 `/reading/pressure`
- `GET /reading/altitude` — x402 gated, price = `PRICE_PER_READING`, fetches ESP32 `/reading/altitude`
- `GET /bundle` — x402 gated, price = `PRICE_BUNDLE`, fetches ESP32 `/reading` (all data)

```javascript
/**
 * SenX Seller Server (x402 Payment Handler)
 *
 * Endpoints:
 *   GET /health                → Server status (free)
 *   GET /reading/temperature   → Temperature data (PRICE_PER_READING)
 *   GET /reading/pressure      → Pressure data (PRICE_PER_READING)
 *   GET /reading/altitude      → Altitude data (PRICE_PER_READING)
 *   GET /bundle                → All sensor data (PRICE_BUNDLE)
 */

const express = require("express");
const { ethers } = require("ethers");
require("dotenv").config();

const PORT = process.env.SELLER_PORT || 3402;
const ESP32_URL = process.env.ESP32_URL || "http://10.0.0.2";
const SELLER_WALLET = process.env.SELLER_WALLET || "";
const PRICE_PER_READING = process.env.PRICE_PER_READING || "500000000000000";
const PRICE_BUNDLE = process.env.PRICE_BUNDLE || "1000000000000000";
const CHAIN_ID = 10143;
const RPC_URL = "https://testnet-rpc.monad.xyz";

const VALID_TYPES = ["temperature", "pressure", "altitude"];

const app = express();
const provider = new ethers.JsonRpcProvider(RPC_URL, { name: "monad-testnet", chainId: CHAIN_ID });
const verifiedPayments = new Set();

app.use((req, res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.path}`);
  next();
});

// ─── Helper: Verify payment on-chain ───────────────────────
async function verifyPayment(txHash, requiredAmount) {
  if (verifiedPayments.has(txHash)) {
    return { ok: false, error: "Payment already used" };
  }

  const tx = await provider.getTransaction(txHash);
  if (!tx) return { ok: false, error: "Transaction not found" };

  const receipt = await provider.getTransactionReceipt(txHash);
  if (!receipt || receipt.status !== 1) {
    return { ok: false, error: "Transaction failed or pending" };
  }

  if (tx.to?.toLowerCase() !== SELLER_WALLET.toLowerCase()) {
    return { ok: false, error: "Payment not to seller address" };
  }

  if (tx.value < BigInt(requiredAmount)) {
    return {
      ok: false,
      error: "Insufficient payment",
      required: requiredAmount,
      received: tx.value.toString(),
    };
  }

  verifiedPayments.add(txHash);
  console.log(`  ✓ Payment verified: ${ethers.formatEther(tx.value)} MON from ${tx.from}`);
  return { ok: true, tx };
}

// ─── GET /health (free) ────────────────────────────────────
app.get("/health", (req, res) => {
  res.json({
    status: "ok",
    seller: SELLER_WALLET,
    chainId: CHAIN_ID,
    pricePerReading: PRICE_PER_READING,
    priceBundle: PRICE_BUNDLE,
    types: VALID_TYPES,
    esp32: ESP32_URL,
  });
});

// ─── GET /reading/:type (x402 — PRICE_PER_READING) ────────
app.get("/reading/:type", async (req, res) => {
  const type = req.params.type;

  if (!VALID_TYPES.includes(type)) {
    return res.status(400).json({
      error: "Invalid sensor type",
      valid: VALID_TYPES,
    });
  }

  const paymentTxHash = req.headers["x-payment"];

  // No payment → 402
  if (!paymentTxHash) {
    res.status(402);
    res.set({
      "X-PAYMENT-AMOUNT": PRICE_PER_READING,
      "X-PAYMENT-ADDRESS": SELLER_WALLET,
      "X-PAYMENT-CHAIN": String(CHAIN_ID),
      "X-PAYMENT-CURRENCY": "MON",
      "X-DATA-TYPE": type,
    });
    return res.json({
      error: "Payment required",
      type: type,
      price: ethers.formatEther(PRICE_PER_READING) + " MON",
      address: SELLER_WALLET,
    });
  }

  try {
    const result = await verifyPayment(paymentTxHash, PRICE_PER_READING);
    if (!result.ok) return res.status(400).json({ error: result.error });

    // Fetch specific type from ESP32
    const espResponse = await fetch(`${ESP32_URL}/reading/${type}`);
    if (!espResponse.ok) {
      return res.status(503).json({ error: "Sensor offline" });
    }

    const sensorData = await espResponse.json();

    return res.json({
      status: "success",
      type: type,
      payment: {
        txHash: paymentTxHash,
        amount: ethers.formatEther(result.tx.value) + " MON",
        buyer: result.tx.from,
      },
      data: {
        [type]: { value: sensorData[type], unit: sensorData.unit },
      },
      device_id: sensorData.device_id,
      signing: {
        method: "HMAC-SHA256",
        signature: sensorData.signature,
      },
      seller: SELLER_WALLET,
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    console.error("  ✗ Error:", err.message);
    return res.status(500).json({ error: "Verification failed", details: err.message });
  }
});

// ─── GET /bundle (x402 — PRICE_BUNDLE) ─────────────────────
app.get("/bundle", async (req, res) => {
  const paymentTxHash = req.headers["x-payment"];

  // No payment → 402
  if (!paymentTxHash) {
    res.status(402);
    res.set({
      "X-PAYMENT-AMOUNT": PRICE_BUNDLE,
      "X-PAYMENT-ADDRESS": SELLER_WALLET,
      "X-PAYMENT-CHAIN": String(CHAIN_ID),
      "X-PAYMENT-CURRENCY": "MON",
      "X-DATA-TYPE": "bundle",
    });
    return res.json({
      error: "Payment required",
      type: "bundle",
      includes: VALID_TYPES,
      price: ethers.formatEther(PRICE_BUNDLE) + " MON",
      address: SELLER_WALLET,
    });
  }

  try {
    const result = await verifyPayment(paymentTxHash, PRICE_BUNDLE);
    if (!result.ok) return res.status(400).json({ error: result.error });

    // Fetch ALL data from ESP32 /reading
    const espResponse = await fetch(`${ESP32_URL}/reading`);
    if (!espResponse.ok) {
      return res.status(503).json({ error: "Sensor offline" });
    }

    const sensorData = await espResponse.json();

    return res.json({
      status: "success",
      type: "bundle",
      payment: {
        txHash: paymentTxHash,
        amount: ethers.formatEther(result.tx.value) + " MON",
        buyer: result.tx.from,
      },
      data: sensorData.data,
      device_id: sensorData.device_id,
      signing: sensorData.signing,
      seller: SELLER_WALLET,
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    console.error("  ✗ Error:", err.message);
    return res.status(500).json({ error: "Verification failed", details: err.message });
  }
});

// Start
app.listen(PORT, "0.0.0.0", () => {
  console.log("\n════════════════════════════════════");
  console.log("  SenX Seller Server (x402)");
  console.log("════════════════════════════════════");
  console.log(`  Port:       ${PORT}`);
  console.log(`  Wallet:     ${SELLER_WALLET}`);
  console.log(`  ESP32:      ${ESP32_URL}`);
  console.log(`  Reading:    ${ethers.formatEther(PRICE_PER_READING)} MON each`);
  console.log(`  Bundle:     ${ethers.formatEther(PRICE_BUNDLE)} MON`);
  console.log(`  Types:      ${VALID_TYPES.join(", ")}`);
  console.log(`  Chain:      Monad Testnet (${CHAIN_ID})`);
  console.log("════════════════════════════════════");
  console.log("\nEndpoints:");
  console.log("  GET /health                (free)");
  console.log("  GET /reading/temperature   (x402)");
  console.log("  GET /reading/pressure      (x402)");
  console.log("  GET /reading/altitude      (x402)");
  console.log("  GET /bundle                (x402)");
  console.log("\nWaiting for buyer requests...\n");
});
```

### Start the server

```bash
node seller-server.js
```

Or to keep it running in background:
```bash
nohup node seller-server.js > server.log 2>&1 &
```

---

## 3. Expose Server (Public URL)

The x402 server needs to be publicly accessible for buyers.

1. Open AWS Security Group port 3402 (TCP, source 0.0.0.0/0)
2. Your endpoint URL: `http://YOUR_VPS_PUBLIC_IP:3402`
3. Use this URL when registering on-chain

**Agent should ask:** "What is your VPS public IP? I'll use `http://<IP>:3402` as your endpoint."

---

## 4. On-Chain Registration

### "Register my sensor"

**Agent flow:**

1. **Fetch device key hash automatically from ESP32:**
   ```bash
   curl {ESP32_URL}/device-info
   ```
   Use the `device_id` value from the response.

2. **Ask the user for:**
   - **Endpoint URL:** "What is your VPS public IP?" then suggest `http://<IP>:3402`
   - **Sensor types:** "What does your sensor measure?" (suggest: `temperature,pressure,altitude` for BMP280)
   - **Location:** "Where is your sensor? (e.g. Delhi, India)"
   - **Latitude/Longitude:** "What are the coordinates?" (or agent looks up from location name, multiply by 1e6)
   - **Confirm prices:** "Using prices from .env — 0.0005 MON/reading, 0.001 MON/bundle. Want to change?"

3. **Update `.env` with registration values:**
   Set these lines in `.env`:
   ```
   REG_ENDPOINT=http://13.222.30.133:3402
   REG_SENSOR_TYPES=temperature,pressure,altitude
   REG_LOCATION=Hyderabad, India
   REG_LAT=17385000
   REG_LNG=78486700
   REG_DEVICE_KEY_HASH=a482cbe0aa014afb21345634aeab381435b29ebbd260af536daa9d43ad83467a
   ```

4. **Run the registration script:**
   ```bash
   node register.js
   ```

5. **Verify:**
   ```bash
   node show-listing.js
   ```

---

## 5. Listing Management

### "Update my listing"

Updates ALL fields on-chain. Agent should ask user what to change, update the `REG_*` values in `.env`, then run the script. Unchanged fields keep their current on-chain values automatically.

1. Update `REG_*` values in `.env` for fields that changed
2. Run: `node update-listing.js`

### "Update price to X MON"

Updates only prices (cheaper gas than full updateListing).

1. Update `PRICE_PER_READING` and `PRICE_BUNDLE` in `.env` (values in wei)
2. Run: `node update-price.js`

### "Deactivate" / "Stop selling"

```bash
node deactivate.js
```

### "Reactivate" / "Start selling"

```bash
node reactivate.js
```

---

## 6. Monitoring

### "Check ESP32" / "Test sensor"

```bash
curl {ESP32_URL}/health
curl {ESP32_URL}/reading
curl {ESP32_URL}/device-info
```

(Replace `{ESP32_URL}` with the value from `.env`)

### "Show my listing"

```bash
node show-listing.js
```

### "Show balance"

```bash
node check-balance.js
```

---

## Error Handling

| Error | Response |
|-------|----------|
| ESP32 offline | "Sensor at {ESP32_URL} is unreachable. Check power and WiFi." |
| Already registered | "You already have a listing. Use 'update' to change it." |
| Not registered | "Register first with 'register my sensor'." |
| No funds | "Wallet has no MON. Get testnet MON from https://testnet.monad.xyz" |
| Server not running | "Start the server: `node seller-server.js`" |
| Port blocked | "Open AWS Security Group port 3402 (TCP, 0.0.0.0/0)." |
