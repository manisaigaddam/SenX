// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/**
 * @title SensorRegistry
 * @author SenX
 * @notice On-chain registry for IoT sensor sellers on the SenX marketplace.
 *
 * Sellers register their:
 *   - Agent endpoint (public URL for x402 data purchases)
 *   - Sensor types & location
 *   - Pricing (per reading & bundle)
 *   - Device key hash (SHA256 of physical device signing key for data authenticity)
 *
 * Buyers discover sellers by querying getActiveSellers() + getSensor().
 *
 * IMPORTANT: The ESP32 private IP is NEVER stored here.
 *            Only the seller's public-facing x402 endpoint goes on-chain.
 *
 * Network: Monad Testnet (Chain ID: 10143)
 */
contract SensorRegistry {

    struct Sensor {
        address owner;           // Seller wallet address
        string  endpoint;        // Public x402 server URL (e.g. "https://sensor1.domain.com")
        string  sensorTypes;     // Comma-separated: "temperature,pressure,altitude"
        string  location;        // Human-readable: "Delhi, India"
        int256  lat;             // Latitude  * 1e6 (e.g. 28676370 = 28.676370)
        int256  lng;             // Longitude * 1e6
        uint256 pricePerReading; // Price in wei for a single reading
        uint256 priceBundle;     // Price in wei for a bundle (all sensor data)
        string  deviceKeyHash;   // SHA256(device_signing_key) — proves data authenticity
        bool    active;          // Whether listing is currently accepting buyers
        uint256 registeredAt;    // Block timestamp of registration
        uint256 updatedAt;       // Block timestamp of last update
    }

    /// @notice All registered seller addresses (for enumeration)
    address[] public sellerList;

    /// @notice Seller address => Sensor data mapping
    mapping(address => Sensor) public sensors;

    // ─── Events ──────────────────────────────────────────────

    event SensorRegistered(
        address indexed owner,
        string endpoint,
        string sensorTypes,
        string deviceKeyHash
    );
    event SensorUpdated(address indexed owner);
    event SensorDeactivated(address indexed owner);
    event SensorReactivated(address indexed owner);

    // ─── Modifiers ───────────────────────────────────────────

    modifier onlyOwnerOf() {
        require(sensors[msg.sender].owner == msg.sender, "Not your listing");
        _;
    }

    // ─── Write Functions ─────────────────────────────────────

    /**
     * @notice Register a new sensor listing on the marketplace
     * @param _endpoint      Public URL of seller's x402 server
     * @param _sensorTypes   Comma-separated sensor types
     * @param _location      Human-readable location string
     * @param _lat           Latitude * 1e6
     * @param _lng           Longitude * 1e6
     * @param _pricePerReading Price in wei for one reading
     * @param _priceBundle   Price in wei for a bundle
     * @param _deviceKeyHash SHA256 hash of ESP32 device signing key (from /device-info)
     */
    function register(
        string calldata _endpoint,
        string calldata _sensorTypes,
        string calldata _location,
        int256 _lat,
        int256 _lng,
        uint256 _pricePerReading,
        uint256 _priceBundle,
        string calldata _deviceKeyHash
    ) external {
        require(sensors[msg.sender].owner == address(0), "Already registered");
        require(bytes(_endpoint).length > 0, "Endpoint required");

        sensors[msg.sender] = Sensor({
            owner: msg.sender,
            endpoint: _endpoint,
            sensorTypes: _sensorTypes,
            location: _location,
            lat: _lat,
            lng: _lng,
            pricePerReading: _pricePerReading,
            priceBundle: _priceBundle,
            deviceKeyHash: _deviceKeyHash,
            active: true,
            registeredAt: block.timestamp,
            updatedAt: block.timestamp
        });

        sellerList.push(msg.sender);
        emit SensorRegistered(msg.sender, _endpoint, _sensorTypes, _deviceKeyHash);
    }

    /**
     * @notice Update all listing details
     */
    function updateListing(
        string calldata _endpoint,
        string calldata _sensorTypes,
        string calldata _location,
        int256 _lat,
        int256 _lng,
        uint256 _pricePerReading,
        uint256 _priceBundle,
        string calldata _deviceKeyHash
    ) external onlyOwnerOf {
        Sensor storage s = sensors[msg.sender];
        s.endpoint = _endpoint;
        s.sensorTypes = _sensorTypes;
        s.location = _location;
        s.lat = _lat;
        s.lng = _lng;
        s.pricePerReading = _pricePerReading;
        s.priceBundle = _priceBundle;
        s.deviceKeyHash = _deviceKeyHash;
        s.updatedAt = block.timestamp;
        emit SensorUpdated(msg.sender);
    }

    /**
     * @notice Update pricing only (cheaper gas than full updateListing)
     */
    function updatePrice(uint256 _pricePerReading, uint256 _priceBundle) external onlyOwnerOf {
        sensors[msg.sender].pricePerReading = _pricePerReading;
        sensors[msg.sender].priceBundle = _priceBundle;
        sensors[msg.sender].updatedAt = block.timestamp;
        emit SensorUpdated(msg.sender);
    }

    /**
     * @notice Pause listing — buyers won't see you in discovery
     */
    function deactivate() external onlyOwnerOf {
        sensors[msg.sender].active = false;
        sensors[msg.sender].updatedAt = block.timestamp;
        emit SensorDeactivated(msg.sender);
    }

    /**
     * @notice Resume listing — become visible to buyers again
     */
    function reactivate() external onlyOwnerOf {
        sensors[msg.sender].active = true;
        sensors[msg.sender].updatedAt = block.timestamp;
        emit SensorReactivated(msg.sender);
    }

    // ─── Read Functions ──────────────────────────────────────

    /**
     * @notice Get total number of registered sellers
     */
    function getSellerCount() external view returns (uint256) {
        return sellerList.length;
    }

    /**
     * @notice Get seller address by index
     */
    function getSellerByIndex(uint256 index) external view returns (address) {
        require(index < sellerList.length, "Index out of bounds");
        return sellerList[index];
    }

    /**
     * @notice Get full sensor data for a seller
     */
    function getSensor(address seller) external view returns (Sensor memory) {
        require(sensors[seller].owner != address(0), "Seller not found");
        return sensors[seller];
    }

    /**
     * @notice Get all active seller addresses (for buyer discovery)
     */
    function getActiveSellers() external view returns (address[] memory) {
        uint256 count = 0;
        for (uint256 i = 0; i < sellerList.length; i++) {
            if (sensors[sellerList[i]].active) count++;
        }
        address[] memory result = new address[](count);
        uint256 j = 0;
        for (uint256 i = 0; i < sellerList.length; i++) {
            if (sensors[sellerList[i]].active) {
                result[j] = sellerList[i];
                j++;
            }
        }
        return result;
    }
}
