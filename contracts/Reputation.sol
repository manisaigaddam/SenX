// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/**
 * @title Reputation
 * @author SenX
 * @notice On-chain reputation system for the SenX marketplace.
 *
 * After purchasing data via x402, buyers can rate sellers.
 * Each review is linked to a payment transaction hash as proof-of-trade.
 * Prevents double-rating (one review per trade).
 *
 * Network: Monad Testnet (Chain ID: 10143)
 */
contract Reputation {

    struct Review {
        address buyer;       // Who submitted the review
        address seller;      // Who was reviewed
        uint8   rating;      // 1-5 stars
        string  comment;     // Optional feedback text
        bytes32 tradeTxHash; // Payment tx hash (proof of trade)
        uint256 timestamp;   // When the review was submitted
    }

    /// @notice Seller address => array of all reviews
    mapping(address => Review[]) public sellerReviews;

    /// @notice Track trades that have already been rated (prevent double-rating)
    mapping(bytes32 => bool) public tradeRated;

    /// @notice Seller address => cumulative rating sum
    mapping(address => uint256) public totalRating;

    /// @notice Seller address => total number of reviews
    mapping(address => uint256) public reviewCount;

    // ─── Events ──────────────────────────────────────────────

    event ReviewSubmitted(
        address indexed buyer,
        address indexed seller,
        uint8 rating,
        bytes32 tradeTxHash
    );

    // ─── Write Functions ─────────────────────────────────────

    /**
     * @notice Submit a review for a seller after a successful trade
     * @param _seller      The seller's wallet address
     * @param _rating      1-5 stars
     * @param _comment     Optional feedback text
     * @param _tradeTxHash The tx hash of the x402 payment (proof of trade)
     */
    function submitReview(
        address _seller,
        uint8   _rating,
        string calldata _comment,
        bytes32 _tradeTxHash
    ) external {
        require(_seller != address(0), "Invalid seller");
        require(_seller != msg.sender, "Cannot rate yourself");
        require(_rating >= 1 && _rating <= 5, "Rating must be 1-5");
        require(!tradeRated[_tradeTxHash], "Already rated this trade");

        tradeRated[_tradeTxHash] = true;

        sellerReviews[_seller].push(Review({
            buyer: msg.sender,
            seller: _seller,
            rating: _rating,
            comment: _comment,
            tradeTxHash: _tradeTxHash,
            timestamp: block.timestamp
        }));

        totalRating[_seller] += _rating;
        reviewCount[_seller] += 1;

        emit ReviewSubmitted(msg.sender, _seller, _rating, _tradeTxHash);
    }

    // ─── Read Functions ──────────────────────────────────────

    /**
     * @notice Get average rating for a seller (multiplied by 100 for precision)
     *         e.g. 450 = 4.50 stars, 380 = 3.80 stars
     */
    function getAverageRating(address _seller) external view returns (uint256) {
        if (reviewCount[_seller] == 0) return 0;
        return (totalRating[_seller] * 100) / reviewCount[_seller];
    }

    /**
     * @notice Get total number of reviews for a seller
     */
    function getReviewCount(address _seller) external view returns (uint256) {
        return reviewCount[_seller];
    }

    /**
     * @notice Get a specific review by index
     */
    function getReview(address _seller, uint256 index) external view returns (Review memory) {
        require(index < sellerReviews[_seller].length, "Index out of bounds");
        return sellerReviews[_seller][index];
    }
}
