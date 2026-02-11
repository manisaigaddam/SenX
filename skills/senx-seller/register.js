/**
 * SenX Sensor Registration Script
 * 
 * Registers your sensor on-chain using values from .env
 * 
 * Required .env variables:
 *   PRIVATE_KEY, SELLER_WALLET, SENSOR_REGISTRY,
 *   PRICE_PER_READING, PRICE_BUNDLE,
 *   REG_ENDPOINT, REG_SENSOR_TYPES, REG_LOCATION,
 *   REG_LAT, REG_LNG, REG_DEVICE_KEY_HASH
 * 
 * Usage: node register.js
 */

const { ethers } = require("ethers");
require("dotenv").config();

const REGISTRY_ABI = [
  "function register(string endpoint, string sensorTypes, string location, int256 lat, int256 lng, uint256 pricePerReading, uint256 priceBundle, string deviceKeyHash) external",
  "function getSensor(address) external view returns (tuple(address,string,string,string,int256,int256,uint256,uint256,string,bool,uint256,uint256))"
];

const network = { name: "monad-testnet", chainId: 10143 };
const provider = new ethers.JsonRpcProvider("https://testnet-rpc.monad.xyz", network);
const wallet = new ethers.Wallet(process.env.PRIVATE_KEY, provider);
const registry = new ethers.Contract(process.env.SENSOR_REGISTRY, REGISTRY_ABI, wallet);

(async () => {
  try {
    // Read registration params from .env
    const endpoint = process.env.REG_ENDPOINT;
    const sensorTypes = process.env.REG_SENSOR_TYPES || "temperature,pressure,altitude";
    const location = process.env.REG_LOCATION;
    const lat = BigInt(process.env.REG_LAT);
    const lng = BigInt(process.env.REG_LNG);
    const pricePerReading = process.env.PRICE_PER_READING;
    const priceBundle = process.env.PRICE_BUNDLE;
    const deviceKeyHash = process.env.REG_DEVICE_KEY_HASH;

    // Validate
    if (!endpoint) { console.error("ERROR: REG_ENDPOINT not set in .env"); process.exit(1); }
    if (!location) { console.error("ERROR: REG_LOCATION not set in .env"); process.exit(1); }
    if (!process.env.REG_LAT) { console.error("ERROR: REG_LAT not set in .env"); process.exit(1); }
    if (!process.env.REG_LNG) { console.error("ERROR: REG_LNG not set in .env"); process.exit(1); }
    if (!deviceKeyHash) { console.error("ERROR: REG_DEVICE_KEY_HASH not set in .env"); process.exit(1); }

    console.log("");
    console.log("====================================");
    console.log("  SenX Sensor Registration");
    console.log("====================================");
    console.log("  Wallet:     " + wallet.address);
    console.log("  Endpoint:   " + endpoint);
    console.log("  Types:      " + sensorTypes);
    console.log("  Location:   " + location);
    console.log("  Lat/Lng:    " + process.env.REG_LAT + " / " + process.env.REG_LNG);
    console.log("  Reading:    " + ethers.formatEther(pricePerReading) + " MON");
    console.log("  Bundle:     " + ethers.formatEther(priceBundle) + " MON");
    console.log("  Device Key: " + deviceKeyHash.substring(0, 16) + "...");
    console.log("====================================");
    console.log("");
    console.log("Sending registration transaction...");

    const tx = await registry.register(
      endpoint,
      sensorTypes,
      location,
      lat,
      lng,
      pricePerReading,
      priceBundle,
      deviceKeyHash
    );

    console.log("Tx sent: " + tx.hash);
    console.log("Waiting for confirmation...");

    await tx.wait();

    console.log("");
    console.log("Registered! Your sensor is now live on the marketplace.");
    console.log("");
    console.log("Verify with: node show-listing.js");

  } catch (err) {
    if (err.message && err.message.includes("Already registered")) {
      console.error("ERROR: You already have a listing. Use 'node update-listing.js' to change it.");
    } else {
      console.error("ERROR: " + err.message);
    }
    process.exit(1);
  }
})();
