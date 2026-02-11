/**
 * SenX Seller Server (x402 Payment Handler)
 *
 * Endpoints:
 *   GET /health                - Server status (free)
 *   GET /reading/temperature   - Temperature data (PRICE_PER_READING)
 *   GET /reading/pressure      - Pressure data (PRICE_PER_READING)
 *   GET /reading/altitude      - Altitude data (PRICE_PER_READING)
 *   GET /bundle                - All sensor data (PRICE_BUNDLE)
 *
 * How to run:
 *   1. Create .env with your config (see SKILL.md)
 *   2. npm install
 *   3. node seller-server.js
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

// Logging middleware
app.use((req, res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.path}`);
  next();
});

// --- Helper: Verify payment on-chain ---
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
  console.log(`  Payment verified: ${ethers.formatEther(tx.value)} MON from ${tx.from}`);
  return { ok: true, tx };
}

// --- GET /health (free) ---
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

// --- GET /reading/:type (x402 - PRICE_PER_READING) ---
app.get("/reading/:type", async (req, res) => {
  const type = req.params.type;

  if (!VALID_TYPES.includes(type)) {
    return res.status(400).json({
      error: "Invalid sensor type",
      valid: VALID_TYPES,
    });
  }

  const paymentTxHash = req.headers["x-payment"];

  // No payment -> 402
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
    console.error("  Error:", err.message);
    return res.status(500).json({ error: "Verification failed", details: err.message });
  }
});

// --- GET /bundle (x402 - PRICE_BUNDLE) ---
app.get("/bundle", async (req, res) => {
  const paymentTxHash = req.headers["x-payment"];

  // No payment -> 402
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
    console.error("  Error:", err.message);
    return res.status(500).json({ error: "Verification failed", details: err.message });
  }
});

// Start server
app.listen(PORT, "0.0.0.0", () => {
  console.log("");
  console.log("====================================");
  console.log("  SenX Seller Server (x402)");
  console.log("====================================");
  console.log(`  Port:       ${PORT}`);
  console.log(`  Wallet:     ${SELLER_WALLET}`);
  console.log(`  ESP32:      ${ESP32_URL}`);
  console.log(`  Reading:    ${ethers.formatEther(PRICE_PER_READING)} MON each`);
  console.log(`  Bundle:     ${ethers.formatEther(PRICE_BUNDLE)} MON`);
  console.log(`  Types:      ${VALID_TYPES.join(", ")}`);
  console.log(`  Chain:      Monad Testnet (${CHAIN_ID})`);
  console.log("====================================");
  console.log("");
  console.log("Endpoints:");
  console.log("  GET /health                (free)");
  console.log("  GET /reading/temperature   (x402)");
  console.log("  GET /reading/pressure      (x402)");
  console.log("  GET /reading/altitude      (x402)");
  console.log("  GET /bundle                (x402)");
  console.log("");
  console.log("Waiting for buyer requests...");
  console.log("");
});
