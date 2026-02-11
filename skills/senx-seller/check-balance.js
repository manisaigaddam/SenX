/**
 * Check your seller wallet balance
 * Usage: node check-balance.js
 */

const { ethers } = require("ethers");
require("dotenv").config();

const network = { name: "monad-testnet", chainId: 10143 };
const provider = new ethers.JsonRpcProvider("https://testnet-rpc.monad.xyz", network);

(async () => {
  const wallet = new ethers.Wallet(process.env.PRIVATE_KEY, provider);
  const balance = await provider.getBalance(wallet.address);
  console.log("Address: " + wallet.address);
  console.log("Balance: " + ethers.formatEther(balance) + " MON");
})();
