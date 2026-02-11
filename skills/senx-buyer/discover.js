/**
 * Discover active sensors on the SenX marketplace
 * Usage: node discover.js
 *
 * Reads from .env: SENSOR_REGISTRY, REPUTATION_CONTRACT
 */

const { ethers } = require("ethers");
require("dotenv").config();

const REGISTRY_ABI = [
  "function getActiveSellers() external view returns (address[])",
  "function getSensor(address) external view returns (tuple(address,string,string,string,int256,int256,uint256,uint256,string,bool,uint256,uint256))",
  "function getSellerCount() external view returns (uint256)",
  "function getSellerByIndex(uint256 index) external view returns (address)"
];

const REP_ABI = [
  "function getAverageRating(address) external view returns (uint256)",
  "function getReviewCount(address) external view returns (uint256)"
];

const network = { name: "monad-testnet", chainId: 10143 };
const provider = new ethers.JsonRpcProvider("https://testnet-rpc.monad.xyz", network);
const registry = new ethers.Contract(process.env.SENSOR_REGISTRY, REGISTRY_ABI, provider);
const rep = new ethers.Contract(process.env.REPUTATION_CONTRACT, REP_ABI, provider);

(async () => {
  console.log("Fetching active sensors from SensorRegistry...\n");

  let sellers = [];
  try {
    sellers = await registry.getActiveSellers();
  } catch {
    // Fallback: iterate by index
    try {
      const count = await registry.getSellerCount();
      for (let i = 0; i < Number(count); i++) {
        sellers.push(await registry.getSellerByIndex(i));
      }
    } catch (e) {
      console.error("ERROR: Could not fetch sellers:", e.message);
      process.exit(1);
    }
  }

  if (sellers.length === 0) {
    console.log("No active sensors found. Check back later.");
    return;
  }

  console.log(`Found ${sellers.length} active sensor(s):\n`);

  for (let i = 0; i < sellers.length; i++) {
    try {
      const s = await registry.getSensor(sellers[i]);
      let avgRating = 0, reviewCount = 0;
      try {
        avgRating = await rep.getAverageRating(sellers[i]);
        reviewCount = await rep.getReviewCount(sellers[i]);
      } catch {}

      const rating = reviewCount > 0 ? (Number(avgRating) / 100).toFixed(1) : "N/A";

      console.log(`${i + 1}. ${sellers[i]}`);
      console.log(`   Location:   ${s[3]}`);
      console.log(`   Sensors:    ${s[2]}`);
      console.log(`   Endpoint:   ${s[1]}`);
      console.log(`   Reading:    ${ethers.formatEther(s[6])} MON (per type)`);
      console.log(`   Bundle:     ${ethers.formatEther(s[7])} MON (all data)`);
      console.log(`   Device:     ${s[8] ? s[8].substring(0, 16) + "..." : "none"}`);
      console.log(`   Active:     ${s[9]}`);
      console.log(`   Rating:     ${rating}/5 (${reviewCount} reviews)`);
      console.log("");
    } catch (e) {
      console.log(`${i + 1}. ${sellers[i]} — error reading: ${e.message}`);
    }
  }

  console.log("─────────────────────────────────────");
  console.log("To buy data, run: node buy-data.js");
  console.log("  Set SELLER_ADDRESS and DATA_TYPE in .env first");
})();
