import type {MarketplaceReadModel} from "@declutter/shared";

export const mockMarketplace: MarketplaceReadModel = {
  listings: [
    {
      listing: {
        listingId: 1n,
        seller: "0xA100000000000000000000000000000000000001",
        category: "GADGET",
        priceUsdc: 250_000_000n,
        metadataHash: "bafy-declutter-iphone",
        status: "ACTIVE",
        createdAt: 1710000000,
        expiresAt: 1712592000,
        requiresVerification: false,
        conditionScore: 8
      },
      title: "iPhone 13 Pro",
      primaryImageCid: "bafy-image-iphone-13-pro",
      locationTag: "Lagos",
      sellerReputationScore: 92,
      verificationSummary: {
        isVerified: true,
        badges: ["Verified Seller", "Condition Checked"]
      }
    },
    {
      listing: {
        listingId: 2n,
        seller: "0xA200000000000000000000000000000000000002",
        category: "FURNITURE",
        priceUsdc: 180_000_000n,
        metadataHash: "bafy-declutter-chair",
        status: "ACTIVE",
        createdAt: 1710000400,
        expiresAt: 1712592400,
        requiresVerification: false,
        conditionScore: 7
      },
      title: "Solid Oak Dining Chair",
      primaryImageCid: "bafy-image-oak-chair",
      locationTag: "Accra",
      sellerReputationScore: 81,
      verificationSummary: {
        isVerified: false,
        badges: []
      }
    }
  ]
};
