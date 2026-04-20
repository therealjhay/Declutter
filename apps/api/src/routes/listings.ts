import type {
  ListingIndexDocument,
  ListingMetadataDocument,
  MarketplaceQuery,
  MarketplaceReadModel,
  MetadataValidationResult
} from "@declutter/shared";
import {validateListingMetadata} from "@declutter/shared";

export interface CreateListingRequest {
  seller: string;
  metadata: Partial<ListingMetadataDocument>;
  expiresAt: number;
  requiresVerification: boolean;
}

export interface CreateListingResponse {
  ok: boolean;
  validation: MetadataValidationResult<ListingMetadataDocument>;
  metadataHash?: string;
}

export function createListingDraft(
  request: CreateListingRequest
): CreateListingResponse {
  const validation = validateListingMetadata(request.metadata);
  if (!validation.valid) {
    return {ok: false, validation};
  }

  const metadataHash = buildMetadataHashSeed(request.seller, validation.value!);
  return {
    ok: true,
    validation,
    metadataHash
  };
}

export interface ListingReadRepository {
  searchMarketplace(query: MarketplaceQuery): Promise<MarketplaceReadModel>;
  getListingById(listingId: bigint): Promise<ListingIndexDocument | null>;
}

export async function getMarketplaceFeed(
  repository: ListingReadRepository,
  query: MarketplaceQuery
): Promise<MarketplaceReadModel> {
  return repository.searchMarketplace(query);
}

export async function getListingDetail(
  repository: ListingReadRepository,
  listingId: bigint
): Promise<ListingIndexDocument | null> {
  return repository.getListingById(listingId);
}

function buildMetadataHashSeed(
  seller: string,
  metadata: ListingMetadataDocument
): string {
  return [
    seller.toLowerCase(),
    metadata.category,
    metadata.priceMinor,
    metadata.title.trim().toLowerCase()
  ].join(":");
}
