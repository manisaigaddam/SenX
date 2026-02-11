/**
 * Deactivate your sensor listing (hide from buyers)
 * Usage: node deactivate.js
 */

const { ethers } = require("ethers");
require("dotenv").config();

const REGISTRY_ABI = ["function deactivate() external"];

const network = { name: "monad-testnet", chainId: 10143 };
const provider = new ethers.JsonRpcProvider("https://testnet-rpc.monad.xyz", network);
const wallet = new ethers.Wallet(process.env.PRIVATE_KEY, provider);
const registry = new ethers.Contract(process.env.SENSOR_REGISTRY, REGISTRY_ABI, wallet);

(async () => {
  try {
    const tx = await registry.deactivate();
    console.log("Tx sent: " + tx.hash);
    await tx.wait();
    console.log("Listing deactivated. Buyers won't see you.");
  } catch (err) {
    console.error("ERROR: " + err.message);
    process.exit(1);
  }
})();
