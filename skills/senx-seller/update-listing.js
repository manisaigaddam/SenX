/**
 * Update your on-chain sensor listing
 * 
 * Set any REG_* values in .env that you want to change.
 * Unchanged fields will keep their current on-chain values.
 * 
 * Usage: node update-listing.js
 */

const { ethers } = require("ethers");
require("dotenv").config();

const REGISTRY_ABI = [
  "function updateListing(string endpoint, string sensorTypes, string location, int256 lat, int256 lng, uint256 pricePerReading, uint256 priceBundle, string deviceKeyHash) external",
  "function getSensor(address) external view returns (tuple(address,string,string,string,int256,int256,uint256,uint256,string,bool,uint256,uint256))"
];

const network = { name: "monad-testnet", chainId: 10143 };
const provider = new ethers.JsonRpcProvider("https://testnet-rpc.monad.xyz", network);
const wallet = new ethers.Wallet(process.env.PRIVATE_KEY, provider);
const registry = new ethers.Contract(process.env.SENSOR_REGISTRY, REGISTRY_ABI, wallet);

(async () => {
  try {
    // Fetch current listing
    const current = await registry.getSensor(wallet.address);
    console.log("");
    console.log("Current listing:");
    console.log("  Endpoint:  " + current[1]);
    console.log("  Types:     " + current[2]);
    console.log("  Location:  " + current[3]);
    console.log("  Reading:   " + ethers.formatEther(current[6]) + " MON");
    console.log("  Bundle:    " + ethers.formatEther(current[7]) + " MON");
    console.log("");

    // Use .env overrides or keep current values
    const endpoint = process.env.REG_ENDPOINT || current[1];
    const sensorTypes = process.env.REG_SENSOR_TYPES || current[2];
    const location = process.env.REG_LOCATION || current[3];
    const lat = process.env.REG_LAT ? BigInt(process.env.REG_LAT) : current[4];
    const lng = process.env.REG_LNG ? BigInt(process.env.REG_LNG) : current[5];
    const pricePerReading = process.env.PRICE_PER_READING || current[6].toString();
    const priceBundle = process.env.PRICE_BUNDLE || current[7].toString();
    const deviceKeyHash = process.env.REG_DEVICE_KEY_HASH || current[8];

    console.log("Updating to:");
    console.log("  Endpoint:  " + endpoint);
    console.log("  Types:     " + sensorTypes);
    console.log("  Location:  " + location);
    console.log("  Reading:   " + ethers.formatEther(pricePerReading) + " MON");
    console.log("  Bundle:    " + ethers.formatEther(priceBundle) + " MON");
    console.log("");
    console.log("Sending update transaction...");

    const tx = await registry.updateListing(
      endpoint, sensorTypes, location,
      lat, lng,
      pricePerReading, priceBundle,
      deviceKeyHash
    );

    console.log("Tx sent: " + tx.hash);
    await tx.wait();
    console.log("Listing updated on-chain!");

  } catch (err) {
    console.error("ERROR: " + err.message);
    process.exit(1);
  }
})();
