/**
 * Buy sensor data via x402 micropayment
 * Usage: node buy-data.js
 *
 * Required .env variables:
 *   PRIVATE_KEY, SENSOR_REGISTRY, SELLER_ADDRESS, DATA_TYPE
 *
 * DATA_TYPE can be: temperature, pressure, altitude, or bundle
 *
 * Flow:
 *   1. Look up seller on-chain (endpoint, prices, device key)
 *   2. Hit seller endpoint → get 402 + payment details
 *   3. Send payment on-chain (MON transfer)
 *   4. Retry with tx hash in X-PAYMENT header → get data
 *   5. Verify device signature against on-chain deviceKeyHash
 */

const { ethers } = require("ethers");
require("dotenv").config();

const REGISTRY_ABI = [
  "function getSensor(address) external view returns (tuple(address,string,string,string,int256,int256,uint256,uint256,string,bool,uint256,uint256))"
];

const network = { name: "monad-testnet", chainId: 10143 };
const provider = new ethers.JsonRpcProvider("https://testnet-rpc.monad.xyz", network);
const wallet = new ethers.Wallet(process.env.PRIVATE_KEY, provider);
const registry = new ethers.Contract(process.env.SENSOR_REGISTRY, REGISTRY_ABI, provider);

(async () => {
  const SELLER = process.env.SELLER_ADDRESS;
  const DATA_TYPE = process.env.DATA_TYPE; // temperature | pressure | altitude | bundle

  // ── Validation ──
  if (!SELLER) { console.error("ERROR: Set SELLER_ADDRESS in .env"); process.exit(1); }
  if (!DATA_TYPE) { console.error("ERROR: Set DATA_TYPE in .env (temperature, pressure, altitude, or bundle)"); process.exit(1); }

  const validTypes = ["temperature", "pressure", "altitude", "bundle"];
  if (!validTypes.includes(DATA_TYPE)) {
    console.error(`ERROR: DATA_TYPE must be one of: ${validTypes.join(", ")}`);
    process.exit(1);
  }

  // ── Step 1: Look up seller on-chain ──
  console.log("═══════════════════════════════════════");
  console.log("  SenX Data Purchase (x402)");
  console.log("═══════════════════════════════════════\n");

  console.log("1. Looking up seller on-chain...");
  const sensor = await registry.getSensor(SELLER);
  const endpoint = sensor[1];
  const sensorTypes = sensor[2];
  const pricePerReading = sensor[6];
  const priceBundle = sensor[7];
  const deviceKeyHash = sensor[8];
  const active = sensor[9];

  if (!active) {
    console.error("   ERROR: Seller is offline/deactivated.");
    process.exit(1);
  }

  console.log(`   Seller:     ${SELLER}`);
  console.log(`   Endpoint:   ${endpoint}`);
  console.log(`   Available:  ${sensorTypes}`);
  console.log(`   Device:     ${deviceKeyHash ? deviceKeyHash.substring(0, 16) + "..." : "none"}`);

  // Check if requested type is available from this seller
  if (DATA_TYPE !== "bundle") {
    const types = sensorTypes.split(",").map(t => t.trim());
    if (!types.includes(DATA_TYPE)) {
      console.error(`\n   ERROR: "${DATA_TYPE}" not available from this seller.`);
      console.error(`   Available types: ${sensorTypes}`);
      process.exit(1);
    }
  }

  // ── Step 2: Determine path and price ──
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

  // Check balance
  const balance = await provider.getBalance(wallet.address);
  if (balance < paymentAmount) {
    console.error(`\n   ERROR: Insufficient balance.`);
    console.error(`   Need:    ${ethers.formatEther(paymentAmount)} MON`);
    console.error(`   Have:    ${ethers.formatEther(balance)} MON`);
    console.error(`   Get MON: https://testnet.monad.xyz`);
    process.exit(1);
  }

  // ── Step 3: Hit seller endpoint → expect 402 ──
  console.log("\n3. Requesting data (expecting 402)...");
  let initResponse;
  try {
    initResponse = await fetch(`${endpoint}${dataPath}`);
  } catch (err) {
    console.error(`   ERROR: Could not reach seller at ${endpoint}`);
    console.error(`   ${err.message}`);
    process.exit(1);
  }

  if (initResponse.status !== 402) {
    console.error(`   Unexpected status: ${initResponse.status}`);
    const body = await initResponse.text();
    console.error(`   Response: ${body.substring(0, 200)}`);
    process.exit(1);
  }

  const headerAmount = initResponse.headers.get("x-payment-amount");
  const paymentAddress = initResponse.headers.get("x-payment-address");
  const chain = initResponse.headers.get("x-payment-chain");

  console.log(`   Status:    402 Payment Required`);
  console.log(`   Amount:    ${ethers.formatEther(headerAmount)} MON`);
  console.log(`   Pay to:    ${paymentAddress}`);
  console.log(`   Chain:     ${chain}`);

  // ── Step 4: Send payment on-chain ──
  console.log("\n4. Sending payment on-chain...");
  const tx = await wallet.sendTransaction({
    to: paymentAddress,
    value: BigInt(headerAmount),
  });
  console.log(`   Tx hash:   ${tx.hash}`);
  console.log("   Waiting for confirmation...");
  const receipt = await tx.wait();
  console.log(`   Confirmed in block ${receipt.blockNumber}`);
  console.log(`   Gas used:  ${receipt.gasUsed.toString()}`);

  // ── Step 5: Fetch data with payment proof ──
  console.log("\n5. Fetching data with payment proof...");
  let dataResponse;
  try {
    dataResponse = await fetch(`${endpoint}${dataPath}`, {
      headers: { "X-PAYMENT": tx.hash }
    });
  } catch (err) {
    console.error(`   ERROR: Could not reach seller for data retrieval: ${err.message}`);
    console.log(`\n   Payment was sent! Tx: ${tx.hash}`);
    console.log("   Contact seller or try again with the same tx hash.");
    process.exit(1);
  }

  const result = await dataResponse.json();

  if (result.status !== "success") {
    console.error(`   ERROR: ${result.error || "Unknown error"}`);
    console.log(`   Payment tx: ${tx.hash}`);
    process.exit(1);
  }

  // ── Step 6: Display data ──
  console.log("\n═══════════════════════════════════════");
  console.log("  PURCHASE COMPLETE!");
  console.log("═══════════════════════════════════════");
  console.log(`  Type:   ${result.type}`);

  if (result.data) {
    if (result.type === "bundle") {
      // Bundle returns all sensor data
      if (result.data.temperature) console.log(`  Temp:   ${result.data.temperature.value} ${result.data.temperature.unit}`);
      if (result.data.pressure) console.log(`  Press:  ${result.data.pressure.value} ${result.data.pressure.unit}`);
      if (result.data.altitude) console.log(`  Alt:    ${result.data.altitude.value} ${result.data.altitude.unit}`);
    } else {
      // Single type
      const d = result.data[result.type];
      if (d) console.log(`  Value:  ${d.value} ${d.unit}`);
    }
  }

  console.log(`  Paid:   ${ethers.formatEther(headerAmount)} MON`);
  console.log(`  Tx:     ${tx.hash}`);
  console.log(`  Seller: ${SELLER}`);

  // ── Step 7: Verify device signature ──
  console.log("\n── Device Signature Verification ──");
  if (result.device_id && result.signing) {
    const match = result.device_id === deviceKeyHash;
    console.log(`  Device ID:    ${result.device_id.substring(0, 20)}...`);
    console.log(`  On-chain Key: ${deviceKeyHash.substring(0, 20)}...`);
    console.log(`  Match:        ${match ? "VERIFIED" : "MISMATCH!"}`);
    console.log(`  Method:       ${result.signing.method}`);
    if (result.signing.signature) {
      console.log(`  Signature:    ${result.signing.signature.substring(0, 20)}...`);
    }

    if (match) {
      console.log("\n  Data authenticity VERIFIED.");
      console.log("  Data was produced by the registered physical device.");
    } else {
      console.log("\n  WARNING: Device ID mismatch!");
      console.log("  The data may not be from the registered device.");
    }
  } else {
    console.log("  No device signature in response.");
    console.log("  Data is unverified.");
  }

  console.log("\n═══════════════════════════════════════");
  console.log("  To rate this seller, run: node rate-seller.js");
  console.log(`  Trade tx hash: ${tx.hash}`);
  console.log("═══════════════════════════════════════");
})();
