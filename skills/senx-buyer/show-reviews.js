/**
 * Show reviews for a specific seller
 * Usage: node show-reviews.js
 *
 * Reads from .env: REPUTATION_CONTRACT, SELLER_ADDRESS
 */

const { ethers } = require("ethers");
require("dotenv").config();

const REP_ABI = [
  "function getAverageRating(address) external view returns (uint256)",
  "function getReviewCount(address) external view returns (uint256)",
  "function getReview(address, uint256) external view returns (tuple(address,address,uint8,string,bytes32,uint256))"
];

const network = { name: "monad-testnet", chainId: 10143 };
const provider = new ethers.JsonRpcProvider("https://testnet-rpc.monad.xyz", network);
const rep = new ethers.Contract(process.env.REPUTATION_CONTRACT, REP_ABI, provider);

(async () => {
  const SELLER = process.env.SELLER_ADDRESS;
  if (!SELLER) { console.error("ERROR: Set SELLER_ADDRESS in .env"); process.exit(1); }

  const avg = await rep.getAverageRating(SELLER);
  const count = await rep.getReviewCount(SELLER);

  console.log("═══════════════════════════════════════");
  console.log(`  Reviews for ${SELLER.substring(0, 10)}...${SELLER.slice(-4)}`);
  console.log("═══════════════════════════════════════");
  console.log(`  Average: ${count > 0 ? (Number(avg) / 100).toFixed(1) : "N/A"}/5 (${count} reviews)`);
  console.log("───────────────────────────────────────");

  for (let i = 0; i < Math.min(Number(count), 20); i++) {
    try {
      const r = await rep.getReview(SELLER, i);
      const stars = "★".repeat(Number(r[2])) + "☆".repeat(5 - Number(r[2]));
      const date = new Date(Number(r[5]) * 1000).toLocaleDateString();
      const buyer = r[0].substring(0, 8) + "..." + r[0].slice(-4);
      console.log(`  ${stars}  by ${buyer}  (${date})`);
      if (r[3]) console.log(`    "${r[3]}"`);
    } catch { break; }
  }

  if (Number(count) === 0) {
    console.log("  No reviews yet.");
  }

  console.log("═══════════════════════════════════════");
})();
