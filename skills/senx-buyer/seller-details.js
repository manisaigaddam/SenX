/**
 * Get detailed info for a specific seller
 * Usage: node seller-details.js
 *
 * Reads from .env: SENSOR_REGISTRY, REPUTATION_CONTRACT, SELLER_ADDRESS
 */

const { ethers } = require("ethers");
require("dotenv").config();

const REGISTRY_ABI = [
  "function getSensor(address) external view returns (tuple(address,string,string,string,int256,int256,uint256,uint256,string,bool,uint256,uint256))"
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
  const SELLER = process.env.SELLER_ADDRESS;
  if (!SELLER) {
    console.error("ERROR: Set SELLER_ADDRESS in .env");
    process.exit(1);
  }

  console.log(`Looking up seller ${SELLER}...\n`);

  const s = await registry.getSensor(SELLER);
  let avgRating = 0, reviewCount = 0;
  try {
    avgRating = await rep.getAverageRating(SELLER);
    reviewCount = await rep.getReviewCount(SELLER);
  } catch {}

  const types = s[2].split(",").map(t => t.trim());
  const rating = reviewCount > 0 ? (Number(avgRating) / 100).toFixed(1) : "N/A";

  console.log("═══════════════════════════════════════");
  console.log("  SELLER DETAILS");
  console.log("═══════════════════════════════════════");
  console.log(`  Address:    ${SELLER}`);
  console.log(`  Endpoint:   ${s[1]}`);
  console.log(`  Sensors:    ${s[2]}`);
  console.log(`  Location:   ${s[3]}`);
  console.log(`  Lat/Lng:    ${Number(s[4]) / 1e6} / ${Number(s[5]) / 1e6}`);
  console.log(`  Reading:    ${ethers.formatEther(s[6])} MON`);
  console.log(`  Bundle:     ${ethers.formatEther(s[7])} MON`);
  console.log(`  Device Key: ${s[8]}`);
  console.log(`  Active:     ${s[9]}`);
  console.log(`  Rating:     ${rating}/5 (${reviewCount} reviews)`);
  console.log(`  Registered: ${new Date(Number(s[10]) * 1000).toISOString()}`);
  console.log(`  Updated:    ${new Date(Number(s[11]) * 1000).toISOString()}`);
  console.log("");
  console.log("  Available endpoints:");
  types.forEach(t => console.log(`    GET /reading/${t}  → ${ethers.formatEther(s[6])} MON`));
  console.log(`    GET /bundle        → ${ethers.formatEther(s[7])} MON`);
  console.log("═══════════════════════════════════════");
})();
