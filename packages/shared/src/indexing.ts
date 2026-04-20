import type {EscrowRecord} from "./escrow";
import type {ListingRecord, ListingStatus} from "./listing";
import type {VerificationRecord} from "./verification";

export interface ListingIndexDocument {
  listing: ListingRecord;
  title: string;
  primaryImageCid: string;
  locationTag?: string;
  sellerReputationScore?: number;
  verificationSummary: {
    isVerified: boolean;
    badges: string[];
  };
}

export interface EscrowIndexDocument {
  escrow: EscrowRecord;
  listingTitle: string;
  buyerDisplayLabel: string;
  sellerDisplayLabel: string;
}

export interface MarketplaceQuery {
  category?: ListingRecord["category"];
  status?: ListingStatus;
  minPriceUsdc?: bigint;
  maxPriceUsdc?: bigint;
  locationTag?: string;
  verifiedOnly?: boolean;
  seller?: string;
}

export interface MarketplaceReadModel {
  listings: ListingIndexDocument[];
  nextCursor?: string;
}

export interface EventCursor {
  blockNumber: bigint;
  logIndex: number;
}

export interface ListingCreatedEvent {
  listingId: bigint;
  seller: string;
  category: ListingRecord["category"];
  priceUsdc: bigint;
  metadataHash: string;
  cursor: EventCursor;
}

export interface EscrowFundedEvent {
  escrowId: bigint;
  listingId: bigint;
  buyer: string;
  seller: string;
  amount: bigint;
  cursor: EventCursor;
}

export interface VerificationIndexedDocument {
  verification: VerificationRecord;
  relatedListingId?: bigint;
}
