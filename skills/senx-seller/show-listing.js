/**
 * Show your current on-chain sensor listing
 * Usage: node show-listing.js
 */

const { ethers } = require("ethers");
require("dotenv").config();

const REGISTRY_ABI = [
  "function getSensor(address) external view returns (tuple(address,string,string,string,int256,int256,uint256,uint256,string,bool,uint256,uint256))"
];

const network = { name: "monad-testnet", chainId: 10143 };
const provider = new ethers.JsonRpcProvider("https://testnet-rpc.monad.xyz", network);
const registry = new ethers.Contract(process.env.SENSOR_REGISTRY, REGISTRY_ABI, provider);

(async () => {
  try {
    const sensor = await registry.getSensor(process.env.SELLER_WALLET);
    console.log("");
    console.log("=== Your Listing ===");
    console.log("Endpoint:      " + sensor[1]);
    console.log("Sensors:       " + sensor[2]);
    console.log("Location:      " + sensor[3]);
    console.log("Lat/Lng:       " + sensor[4].toString() + " / " + sensor[5].toString());
    console.log("Price/Reading: " + ethers.formatEther(sensor[6]) + " MON");
    console.log("Bundle Price:  " + ethers.formatEther(sensor[7]) + " MON");
    console.log("Device Hash:   " + sensor[8]);
    console.log("Active:        " + sensor[9]);
    console.log("Registered:    " + new Date(Number(sensor[10]) * 1000).toISOString());
    console.log("Last Updated:  " + new Date(Number(sensor[11]) * 1000).toISOString());
    console.log("");
  } catch (err) {
    if (err.message && err.message.includes("Seller not found")) {
      console.log("Not registered yet. Run: node register.js");
    } else {
      console.error("ERROR: " + err.message);
    }
  }
})();
