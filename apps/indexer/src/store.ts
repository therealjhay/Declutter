import type {
  EscrowFundedEvent,
  EscrowIndexDocument,
  ListingCreatedEvent,
  ListingIndexDocument,
  MarketplaceQuery,
  MarketplaceReadModel
} from "@declutter/shared";

export class InMemoryReadStore {
  private listings = new Map<bigint, ListingIndexDocument>();
  private escrows = new Map<bigint, EscrowIndexDocument>();

  upsertListing(document: ListingIndexDocument): void {
    this.listings.set(document.listing.listingId, document);
  }

  upsertEscrow(document: EscrowIndexDocument): void {
    this.escrows.set(document.escrow.escrowId, document);
  }

  applyListingCreated(
    event: ListingCreatedEvent,
    metadata: {title: string; primaryImageCid: string; locationTag?: string}
  ): ListingIndexDocument {
    const document: ListingIndexDocument = {
      listing: {
        listingId: event.listingId,
        seller: event.seller,
        category: event.category,
        priceUsdc: event.priceUsdc,
        metadataHash: event.metadataHash,
        status: "ACTIVE",
        createdAt: Number(event.cursor.blockNumber),
        expiresAt: 0,
        requiresVerification: false,
        conditionScore: 0
      },
      title: metadata.title,
      primaryImageCid: metadata.primaryImageCid,
      locationTag: metadata.locationTag,
      verificationSummary: {
        isVerified: false,
        badges: []
      }
    };

    this.upsertListing(document);
    return document;
  }

  applyEscrowFunded(event: EscrowFundedEvent, listingTitle: string): EscrowIndexDocument {
    const document: EscrowIndexDocument = {
      escrow: {
        escrowId: event.escrowId,
        listingId: event.listingId,
        buyer: event.buyer,
        seller: event.seller,
        amount: event.amount,
        state: "FUNDED",
        fundedAt: Number(event.cursor.blockNumber),
        confirmDeadline: 0,
        arbitrator: "",
        stablecoin: true,
        tokenAddress: ""
      },
      listingTitle,
      buyerDisplayLabel: event.buyer,
      sellerDisplayLabel: event.seller
    };

    this.upsertEscrow(document);
    return document;
  }

  searchMarketplace(query: MarketplaceQuery): MarketplaceReadModel {
    const listings = [...this.listings.values()].filter((document) => {
      if (query.category && document.listing.category !== query.category) return false;
      if (query.status && document.listing.status !== query.status) return false;
      if (
        query.locationTag &&
        document.locationTag?.toLowerCase() !== query.locationTag.toLowerCase()
      ) {
        return false;
      }
      if (query.verifiedOnly && !document.verificationSummary.isVerified) return false;
      if (query.seller && document.listing.seller.toLowerCase() !== query.seller.toLowerCase()) {
        return false;
      }
      if (
        query.minPriceUsdc !== undefined &&
        document.listing.priceUsdc < query.minPriceUsdc
      ) {
        return false;
      }
      if (
        query.maxPriceUsdc !== undefined &&
        document.listing.priceUsdc > query.maxPriceUsdc
      ) {
        return false;
      }

      return true;
    });

    return {listings};
  }

  getListingById(listingId: bigint): ListingIndexDocument | null {
    return this.listings.get(listingId) ?? null;
  }
}
