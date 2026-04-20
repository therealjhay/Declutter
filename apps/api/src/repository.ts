import type {ListingIndexDocument, MarketplaceQuery, MarketplaceReadModel} from "@declutter/shared";
import type {ListingReadRepository} from "./routes/listings.js";
import {seedReadStore} from "../../indexer/src/seed.js";

export class InMemoryListingRepository implements ListingReadRepository {
  private readonly store = seedReadStore();

  async searchMarketplace(query: MarketplaceQuery): Promise<MarketplaceReadModel> {
    return this.store.searchMarketplace(query);
  }

  async getListingById(listingId: bigint): Promise<ListingIndexDocument | null> {
    return this.store.getListingById(listingId);
  }
}
