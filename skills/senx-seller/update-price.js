/**
 * Update only prices on-chain (cheaper gas than full updateListing)
 * Reads PRICE_PER_READING and PRICE_BUNDLE from .env
 * 
 * Usage: node update-price.js
 */

const { ethers } = require("ethers");
require("dotenv").config();

const REGISTRY_ABI = [
  "function updatePrice(uint256 pricePerReading, uint256 priceBundle) external"
];

const network = { name: "monad-testnet", chainId: 10143 };
const provider = new ethers.JsonRpcProvider("https://testnet-rpc.monad.xyz", network);
const wallet = new ethers.Wallet(process.env.PRIVATE_KEY, provider);
const registry = new ethers.Contract(process.env.SENSOR_REGISTRY, REGISTRY_ABI, wallet);

(async () => {
  try {
    const pricePerReading = process.env.PRICE_PER_READING;
    const priceBundle = process.env.PRICE_BUNDLE;

    console.log("Updating prices:");
    console.log("  Per Reading: " + ethers.formatEther(pricePerReading) + " MON");
    console.log("  Bundle:      " + ethers.formatEther(priceBundle) + " MON");

    const tx = await registry.updatePrice(pricePerReading, priceBundle);
    console.log("Tx sent: " + tx.hash);
    await tx.wait();
    console.log("Prices updated on-chain!");

  } catch (err) {
    console.error("ERROR: " + err.message);
    process.exit(1);
  }
})();
