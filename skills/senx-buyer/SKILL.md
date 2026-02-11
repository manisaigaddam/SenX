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

**IMPORTANT:** This SKILL.md is the ONLY file in the skill directory. You (the agent) create all necessary files (`.env`, `package.json`, scripts) at runtime based on these instructions.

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

1. **Check `.env`** — Does it exist?
   - If NO → Go to Wallet Management (create or import wallet, this creates `.env`)
   - If YES → Load it and check balance

2. **Show balance** — Display current MON balance
   - If zero → "Get testnet MON from https://testnet.monad.xyz"

3. **Ready** → "All set! Say 'find sensors' to browse the marketplace."

---

## 1. Wallet Management

### Create `package.json` (if missing)

```json
{
  "name": "senx-buyer",
  "version": "1.0.0",
  "description": "SenX Buyer Agent",
  "dependencies": {
    "ethers": "^6.9.0",
    "dotenv": "^16.3.1"
  }
}
```

Then run: `npm install`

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
`;
fs.writeFileSync(".env", envContent);
console.log("✓ Saved to .env");
console.log("→ Get testnet MON: https://testnet.monad.xyz");
```

### "Import wallet"

Ask for private key, save to `.env` same format.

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

### "Send <amount> MON to <address>"

```javascript
const { ethers } = require("ethers");
require("dotenv").config();
const network = { name: "monad-testnet", chainId: 10143 };
const provider = new ethers.JsonRpcProvider("https://testnet-rpc.monad.xyz", network);
(async () => {
  const w = new ethers.Wallet(process.env.PRIVATE_KEY, provider);
  const tx = await w.sendTransaction({
    to: "<RECIPIENT>",
    value: ethers.parseEther("<AMOUNT>")
  });
  console.log(`Sent! Tx: ${tx.hash}`);
  await tx.wait();
  console.log("✓ Confirmed!");
})();
```

---

## 2. Discovery

### "Find sensors" / "Discover sellers" / "Browse marketplace"

```javascript
const { ethers } = require("ethers");
require("dotenv").config();

const REGISTRY_ABI = [
  "function getActiveSellers() external view returns (address[])",
  "function getSensor(address) external view returns (tuple(address,string,string,string,int256,int256,uint256,uint256,string,bool,uint256,uint256))"
];
const REGISTRY_ADDRESS = process.env.SENSOR_REGISTRY;

const REP_ABI = [
  "function getAverageRating(address) external view returns (uint256)",
  "function getReviewCount(address) external view returns (uint256)"
];
const REP_ADDRESS = process.env.REPUTATION_CONTRACT;

const network = { name: "monad-testnet", chainId: 10143 };
const provider = new ethers.JsonRpcProvider("https://testnet-rpc.monad.xyz", network);
const registry = new ethers.Contract(REGISTRY_ADDRESS, REGISTRY_ABI, provider);
const rep = new ethers.Contract(REP_ADDRESS, REP_ABI, provider);

(async () => {
  const sellers = await registry.getActiveSellers();
  console.log(`Found ${sellers.length} active sensor(s):\n`);

  for (let i = 0; i < sellers.length; i++) {
    const s = await registry.getSensor(sellers[i]);
    const avg = await rep.getAverageRating(sellers[i]);
    const count = await rep.getReviewCount(sellers[i]);
    const rating = count > 0 ? (Number(avg) / 100).toFixed(1) : "N/A";

    console.log(`${i + 1}. ${sellers[i]}`);
    console.log(`   Location:   ${s[3]}`);
    console.log(`   Sensors:    ${s[2]}`);
    console.log(`   Reading:    ${ethers.formatEther(s[6])} MON (per type)`);
    console.log(`   Bundle:     ${ethers.formatEther(s[7])} MON (all data)`);
    console.log(`   Device:     ${s[8].substring(0, 16)}...`);
    console.log(`   Rating:     ⭐ ${rating} (${count} reviews)`);
    console.log("");
  }
})();
```

**Agent behavior after discovery:**
Show the list and ask: "Which seller do you want to buy from? And do you want a specific reading (temperature/pressure/altitude) or the full bundle?"

### "Find sensors near <location>" / "Find <type> sensors"

Same as above but filter results by matching `location` or `sensorTypes` fields.

### "Seller details 0x..."

```javascript
const { ethers } = require("ethers");
require("dotenv").config();

const REGISTRY_ABI = [
  "function getSensor(address) external view returns (tuple(address,string,string,string,int256,int256,uint256,uint256,string,bool,uint256,uint256))"
];
const REGISTRY_ADDRESS = process.env.SENSOR_REGISTRY;

const REP_ABI = [
  "function getAverageRating(address) external view returns (uint256)",
  "function getReviewCount(address) external view returns (uint256)"
];
const REP_ADDRESS = process.env.REPUTATION_CONTRACT;

const network = { name: "monad-testnet", chainId: 10143 };
const provider = new ethers.JsonRpcProvider("https://testnet-rpc.monad.xyz", network);
const registry = new ethers.Contract(REGISTRY_ADDRESS, REGISTRY_ABI, provider);
const rep = new ethers.Contract(REP_ADDRESS, REP_ABI, provider);

(async () => {
  const SELLER = "<SELLER_ADDRESS>";
  const s = await registry.getSensor(SELLER);
  const avg = await rep.getAverageRating(SELLER);
  const count = await rep.getReviewCount(SELLER);

  // Parse available sensor types from on-chain data
  const types = s[2].split(",").map(t => t.trim());

  console.log("═══ Seller Details ═══");
  console.log(`Address:    ${SELLER}`);
  console.log(`Endpoint:   ${s[1]}`);
  console.log(`Sensors:    ${s[2]}`);
  console.log(`Location:   ${s[3]}`);
  console.log(`Price:      ${ethers.formatEther(s[6])} MON/reading`);
  console.log(`Bundle:     ${ethers.formatEther(s[7])} MON (all data)`);
  console.log(`Device Key: ${s[8]}`);
  console.log(`Active:     ${s[9]}`);
  console.log(`Rating:     ⭐ ${count > 0 ? (Number(avg)/100).toFixed(1) : "N/A"}/5 (${count} reviews)`);
  console.log(`Registered: ${new Date(Number(s[10]) * 1000).toISOString()}`);
  console.log("");
  console.log("Available data types:");
  types.forEach(t => console.log(`  • /reading/${t}  → ${ethers.formatEther(s[6])} MON`));
  console.log(`  • /bundle        → ${ethers.formatEther(s[7])} MON (all)`);
})();
```

---

## 3. Buy Data (x402 Flow)

### "Buy <type> from 0x..." / "Buy bundle from 0x..."

The agent reads the seller's on-chain `sensorTypes` to know what's available, then asks the user what they want:
- **Specific type** (e.g. temperature) → `GET /reading/temperature` at `pricePerReading`
- **Bundle** (all data) → `GET /bundle` at `priceBundle`

```javascript
const { ethers } = require("ethers");
require("dotenv").config();

const REGISTRY_ABI = [
  "function getSensor(address) external view returns (tuple(address,string,string,string,int256,int256,uint256,uint256,string,bool,uint256,uint256))"
];
const REGISTRY_ADDRESS = process.env.SENSOR_REGISTRY;

const network = { name: "monad-testnet", chainId: 10143 };
const provider = new ethers.JsonRpcProvider("https://testnet-rpc.monad.xyz", network);
const wallet = new ethers.Wallet(process.env.PRIVATE_KEY, provider);
const registry = new ethers.Contract(REGISTRY_ADDRESS, REGISTRY_ABI, provider);

(async () => {
  const SELLER = "<SELLER_ADDRESS>";
  const DATA_TYPE = "<TYPE_OR_BUNDLE>"; // e.g. "temperature" or "bundle"

  // 1. Get seller info from on-chain registry
  console.log("1. Looking up seller on-chain...");
  const sensor = await registry.getSensor(SELLER);
  const endpoint = sensor[1];
  const sensorTypes = sensor[2]; // e.g. "temperature,pressure,altitude"
  const pricePerReading = sensor[6];
  const priceBundle = sensor[7];
  const deviceKeyHash = sensor[8];

  console.log(`   Endpoint:    ${endpoint}`);
  console.log(`   Available:   ${sensorTypes}`);
  console.log(`   Device:      ${deviceKeyHash.substring(0, 16)}...`);

  // 2. Determine endpoint path and price based on what user wants
  let dataPath, paymentAmount;
  if (DATA_TYPE === "bundle") {
    dataPath = "/bundle";
    paymentAmount = priceBundle;
    console.log(`\n2. Buying BUNDLE (all data) for ${ethers.formatEther(priceBundle)} MON`);
  } else {
    dataPath = `/reading/${DATA_TYPE}`;
    paymentAmount = pricePerReading;
    console.log(`\n2. Buying ${DATA_TYPE} for ${ethers.formatEther(pricePerReading)} MON`);
  }

  // 3. Hit seller endpoint → get 402 with pricing
  console.log("\n3. Requesting data (expecting 402)...");
  const initResponse = await fetch(`${endpoint}${dataPath}`);
  if (initResponse.status !== 402) {
    console.log("   Unexpected response:", initResponse.status);
    return;
  }

  const headerAmount = initResponse.headers.get("x-payment-amount");
  const paymentAddress = initResponse.headers.get("x-payment-address");
  console.log(`   Price confirmed: ${ethers.formatEther(headerAmount)} MON`);
  console.log(`   Pay to: ${paymentAddress}`);

  // 4. Send payment on-chain
  console.log("\n4. Sending payment...");
  const tx = await wallet.sendTransaction({
    to: paymentAddress,
    value: BigInt(headerAmount),
  });
  console.log(`   Tx: ${tx.hash}`);
  await tx.wait();
  console.log("   ✓ Payment confirmed!");

  // 5. Retry with payment proof
  console.log("\n5. Fetching data with payment proof...");
  const dataResponse = await fetch(`${endpoint}${dataPath}`, {
    headers: { "X-PAYMENT": tx.hash }
  });
  const result = await dataResponse.json();

  if (result.status !== "success") {
    console.log("   ✗ Error:", result.error);
    return;
  }

  // 6. Display data
  console.log("\n═══════════════════════════════════");
  console.log("  ✓ PURCHASE COMPLETE!");
  console.log("═══════════════════════════════════");
  console.log(`  Type: ${result.type}`);

  if (result.type === "bundle") {
    // Bundle returns all data
    if (result.data?.temperature) console.log(`  Temperature: ${result.data.temperature.value} ${result.data.temperature.unit}`);
    if (result.data?.pressure) console.log(`  Pressure:    ${result.data.pressure.value} ${result.data.pressure.unit}`);
    if (result.data?.altitude) console.log(`  Altitude:    ${result.data.altitude.value} ${result.data.altitude.unit}`);
  } else {
    // Single type
    const typeData = result.data[result.type];
    if (typeData) console.log(`  ${result.type}: ${typeData.value} ${typeData.unit}`);
  }

  console.log(`  Paid: ${ethers.formatEther(headerAmount)} MON`);
  console.log(`  Tx: ${tx.hash}`);

  // 7. Verify device signature
  console.log("\n── Device Signature Verification ──");
  if (result.device_id && result.signing) {
    const deviceIdMatches = result.device_id === deviceKeyHash;
    console.log(`  Device ID:    ${result.device_id.substring(0, 16)}...`);
    console.log(`  On-chain Key: ${deviceKeyHash.substring(0, 16)}...`);
    console.log(`  Match:        ${deviceIdMatches ? "✓ VERIFIED" : "✗ MISMATCH!"}`);
    console.log(`  Method:       ${result.signing.method}`);
    console.log(`  Signature:    ${result.signing.signature.substring(0, 16)}...`);

    if (deviceIdMatches) {
      console.log("\n  ✓ Data authenticity verified!");
      console.log("    Data was produced by the registered physical device.");
    } else {
      console.log("\n  ⚠️ WARNING: Device ID mismatch!");
      console.log("    The data may not be from the registered device.");
    }
  } else {
    console.log("  ⚠️ No device signature in response");
  }

  console.log("\n═══════════════════════════════════");
  console.log(`  Save tx hash for rating: ${tx.hash}`);
  console.log("═══════════════════════════════════");
})();
```

**Agent behavior:**
1. Look up seller from on-chain registry
2. Show available sensor types (from `sensorTypes` field) and prices
3. Ask: "Buy [temperature/pressure/altitude] for X MON, or bundle (all data) for Y MON?"
4. If user confirms, execute the x402 flow above
5. Verify device signature and show results
6. Suggest: "Want to rate this seller? (1-5 stars)"

---

## 4. Rate Sellers

### "Rate seller 0x... N stars" / "Leave review"

```javascript
const { ethers } = require("ethers");
require("dotenv").config();

const REP_ABI = [
  "function submitReview(address seller, uint8 rating, string comment, bytes32 tradeTxHash) external"
];
const REP_ADDRESS = process.env.REPUTATION_CONTRACT;

const network = { name: "monad-testnet", chainId: 10143 };
const provider = new ethers.JsonRpcProvider("https://testnet-rpc.monad.xyz", network);
const wallet = new ethers.Wallet(process.env.PRIVATE_KEY, provider);
const rep = new ethers.Contract(REP_ADDRESS, REP_ABI, wallet);

(async () => {
  const SELLER = "<SELLER_ADDRESS>";
  const RATING = 5;                    // 1-5 stars
  const COMMENT = "<USER_COMMENT>";    // Optional
  const TRADE_TX = "<PAYMENT_TX_HASH>"; // From the purchase

  const tx = await rep.submitReview(SELLER, RATING, COMMENT, TRADE_TX);
  console.log(`✓ Rated ${SELLER}! Tx: ${tx.hash}`);
  await tx.wait();
  console.log("✓ Review recorded on-chain!");
})();
```

**Agent should ask for:**
- Seller address (or remember from last purchase)
- Rating 1-5
- Comment (optional)
- Trade tx hash (from the purchase)

### "Show reviews for 0x..."

```javascript
const { ethers } = require("ethers");
require("dotenv").config();

const REP_ABI = [
  "function getAverageRating(address) external view returns (uint256)",
  "function getReviewCount(address) external view returns (uint256)",
  "function getReview(address, uint256) external view returns (tuple(address,address,uint8,string,bytes32,uint256))"
];
const REP_ADDRESS = process.env.REPUTATION_CONTRACT;

const network = { name: "monad-testnet", chainId: 10143 };
const provider = new ethers.JsonRpcProvider("https://testnet-rpc.monad.xyz", network);
const rep = new ethers.Contract(REP_ADDRESS, REP_ABI, provider);

(async () => {
  const SELLER = "<SELLER_ADDRESS>";
  const avg = await rep.getAverageRating(SELLER);
  const count = await rep.getReviewCount(SELLER);

  console.log(`Reviews for ${SELLER}`);
  console.log(`Average: ⭐ ${count > 0 ? (Number(avg)/100).toFixed(1) : "N/A"}/5 (${count} reviews)`);
  console.log("─────────────────────────");

  for (let i = 0; i < Math.min(count, 10); i++) {
    const r = await rep.getReview(SELLER, i);
    const stars = "⭐".repeat(Number(r[2]));
    const date = new Date(Number(r[5]) * 1000).toLocaleDateString();
    console.log(`${stars} by ${r[0].substring(0, 10)}... - "${r[3]}" (${date})`);
  }
})();
```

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

VERIFICATION:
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