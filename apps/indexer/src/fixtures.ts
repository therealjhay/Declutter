import type {
  EscrowFundedEvent,
  ListingCreatedEvent,
  ListingIndexDocument
} from "@declutter/shared";

export const listingFixtures: ListingCreatedEvent[] = [
  {
    listingId: 1n,
    seller: "0xA100000000000000000000000000000000000001",
    category: "GADGET",
    priceUsdc: 250_000_000n,
    metadataHash: "bafy-declutter-iphone",
    cursor: {
      blockNumber: 101n,
      logIndex: 0
    }
  },
  {
    listingId: 2n,
    seller: "0xA200000000000000000000000000000000000002",
    category: "FURNITURE",
    priceUsdc: 180_000_000n,
    metadataHash: "bafy-declutter-chair",
    cursor: {
      blockNumber: 102n,
      logIndex: 0
    }
  }
];

export const escrowFixtures: EscrowFundedEvent[] = [
  {
    escrowId: 1n,
    listingId: 1n,
    buyer: "0xB100000000000000000000000000000000000001",
    seller: "0xA100000000000000000000000000000000000001",
    amount: 250_000_000n,
    cursor: {
      blockNumber: 110n,
      logIndex: 1
    }
  }
];

export const listingMetadataFixtures: Record<string, Pick<ListingIndexDocument, "title" | "primaryImageCid" | "locationTag">> = {
  "bafy-declutter-iphone": {
    title: "iPhone 13 Pro",
    primaryImageCid: "bafy-image-iphone-13-pro",
    locationTag: "Lagos"
  },
  "bafy-declutter-chair": {
    title: "Solid Oak Dining Chair",
    primaryImageCid: "bafy-image-oak-chair",
    locationTag: "Accra"
  }
};
