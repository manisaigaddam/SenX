/**
 * Rate a seller after purchasing data
 * Usage: node rate-seller.js
 *
 * Required .env variables:
 *   PRIVATE_KEY, REPUTATION_CONTRACT,
 *   SELLER_ADDRESS, RATING (1-5), REVIEW_COMMENT, TRADE_TX_HASH
 */

const { ethers } = require("ethers");
require("dotenv").config();

const REP_ABI = [
  "function submitReview(address seller, uint8 rating, string comment, bytes32 tradeTxHash) external"
];

const network = { name: "monad-testnet", chainId: 10143 };
const provider = new ethers.JsonRpcProvider("https://testnet-rpc.monad.xyz", network);
const wallet = new ethers.Wallet(process.env.PRIVATE_KEY, provider);
const rep = new ethers.Contract(process.env.REPUTATION_CONTRACT, REP_ABI, wallet);

(async () => {
  const SELLER = process.env.SELLER_ADDRESS;
  const RATING = parseInt(process.env.RATING || "0");
  const COMMENT = process.env.REVIEW_COMMENT || "";
  const TRADE_TX = process.env.TRADE_TX_HASH;

  // Validation
  if (!SELLER) { console.error("ERROR: Set SELLER_ADDRESS in .env"); process.exit(1); }
  if (RATING < 1 || RATING > 5) { console.error("ERROR: RATING must be 1-5"); process.exit(1); }
  if (!TRADE_TX) { console.error("ERROR: Set TRADE_TX_HASH in .env (from the purchase)"); process.exit(1); }

  console.log("═══════════════════════════════════════");
  console.log("  Rating Seller");
  console.log("═══════════════════════════════════════");
  console.log(`  Seller:  ${SELLER}`);
  console.log(`  Rating:  ${"★".repeat(RATING)}${"☆".repeat(5 - RATING)} (${RATING}/5)`);
  console.log(`  Comment: ${COMMENT || "(none)"}`);
  console.log(`  Trade:   ${TRADE_TX}`);
  console.log("");

  console.log("Submitting review on-chain...");
  const tx = await rep.submitReview(SELLER, RATING, COMMENT, TRADE_TX);
  console.log(`  Tx: ${tx.hash}`);
  await tx.wait();
  console.log("  Review recorded on-chain!");
  console.log("═══════════════════════════════════════");
})();
