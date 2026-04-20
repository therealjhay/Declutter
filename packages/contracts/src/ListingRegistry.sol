// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IListingRegistry} from "./interfaces/IListingRegistry.sol";

contract ListingRegistry is IListingRegistry {
    error NotSeller();
    error NotOwner();
    error InvalidState();
    error VerificationRequired();
    error InvalidConditionScore();
    error OnlyEscrowManager();
    error EscrowManagerAlreadySet();

    event ListingCreated(
        uint256 indexed listingId,
        address indexed seller,
        ListingCategory category,
        uint256 price,
        bytes32 metadataHash
    );
    event ListingUpdated(uint256 indexed listingId, bytes32 metadataHash);
    event ListingCancelled(uint256 indexed listingId);
    event ListingMarkedUnderOffer(uint256 indexed listingId, uint256 indexed escrowId);

    uint256 public nextListingId = 1;
    address public owner;
    address public escrowManager;
    mapping(uint256 => Listing) private listings;

    constructor(address owner_) {
        owner = owner_;
    }

    function setEscrowManager(address escrowManager_) external {
        if (msg.sender != owner) revert NotOwner();
        if (escrowManager != address(0)) revert EscrowManagerAlreadySet();

        escrowManager = escrowManager_;
    }

    function createListing(
        ListingCategory category,
        uint256 price,
        bytes32 metadataHash,
        uint64 expiresAt,
        bool requiresVerification,
        uint8 conditionScore
    ) external returns (uint256 listingId) {
        if (conditionScore == 0 || conditionScore > 10) revert InvalidConditionScore();
        if (
            (category == ListingCategory.REAL_ESTATE || category == ListingCategory.VEHICLE)
                && !requiresVerification
        ) revert VerificationRequired();

        listingId = nextListingId++;
        listings[listingId] = Listing({
            listingId: listingId,
            seller: msg.sender,
            category: category,
            price: price,
            metadataHash: metadataHash,
            status: ListingStatus.ACTIVE,
            createdAt: uint64(block.timestamp),
            expiresAt: expiresAt,
            requiresVerification: requiresVerification,
            conditionScore: conditionScore
        });

        emit ListingCreated(listingId, msg.sender, category, price, metadataHash);
    }

    function updateListing(uint256 listingId, bytes32 newMetadataHash) external {
        Listing storage listing = listings[listingId];
        if (listing.seller != msg.sender) revert NotSeller();
        if (listing.status != ListingStatus.ACTIVE) revert InvalidState();

        listing.metadataHash = newMetadataHash;
        emit ListingUpdated(listingId, newMetadataHash);
    }

    function cancelListing(uint256 listingId) external {
        Listing storage listing = listings[listingId];
        if (listing.seller != msg.sender) revert NotSeller();
        if (listing.status != ListingStatus.ACTIVE) revert InvalidState();

        listing.status = ListingStatus.CANCELLED;
        emit ListingCancelled(listingId);
    }

    function markUnderOffer(uint256 listingId, uint256 escrowId) external {
        if (msg.sender != escrowManager) revert OnlyEscrowManager();

        Listing storage listing = listings[listingId];
        if (listing.status != ListingStatus.ACTIVE) revert InvalidState();

        listing.status = ListingStatus.UNDER_OFFER;
        emit ListingMarkedUnderOffer(listingId, escrowId);
    }

    function getListing(uint256 listingId) external view returns (Listing memory) {
        return listings[listingId];
    }
}
