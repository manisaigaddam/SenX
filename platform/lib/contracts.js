export const CHAIN_ID = 10143;
export const RPC_URL = "https://testnet-rpc.monad.xyz";

export const SENSOR_REGISTRY = "0x835e7cb0785bE5F8dA570e8f41Bc89fa21258F7c";
export const REPUTATION_CONTRACT = "0x2b74Bb452e0271E62b1F288592d9cF6C7ec42062";

export const REGISTRY_ABI = [
  "function getSensor(address seller) external view returns (tuple(address owner, string endpoint, string sensorTypes, string location, int256 lat, int256 lng, uint256 pricePerReading, uint256 priceBundle, string deviceKeyHash, bool active, uint256 registeredAt, uint256 updatedAt))",
  "function getActiveSellers() external view returns (address[])",
  "function getSellerCount() external view returns (uint256)",
  "function getSellerByIndex(uint256 index) external view returns (address)",
];

export const REPUTATION_ABI = [
  "function getAverageRating(address seller) external view returns (uint256)",
  "function getReviewCount(address seller) external view returns (uint256)",
];
