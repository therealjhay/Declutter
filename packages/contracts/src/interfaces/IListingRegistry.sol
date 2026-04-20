// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

interface IListingRegistry {
    enum ListingCategory {
        GADGET,
        FURNITURE,
        APPLIANCE,
        VEHICLE,
        REAL_ESTATE
    }

    enum ListingStatus {
        ACTIVE,
        UNDER_OFFER,
        SOLD,
        CANCELLED,
        DISPUTED
    }

    struct Listing {
        uint256 listingId;
        address seller;
        ListingCategory category;
        uint256 price;
        bytes32 metadataHash;
        ListingStatus status;
        uint64 createdAt;
        uint64 expiresAt;
        bool requiresVerification;
        uint8 conditionScore;
    }

    function getListing(uint256 listingId) external view returns (Listing memory);

    function markUnderOffer(uint256 listingId, uint256 escrowId) external;
}
