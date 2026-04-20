export const listingCategories = [
  "GADGET",
  "FURNITURE",
  "APPLIANCE",
  "VEHICLE",
  "REAL_ESTATE"
] as const;

export type ListingCategory = (typeof listingCategories)[number];

export const listingStatuses = [
  "DRAFT",
  "ACTIVE",
  "UNDER_OFFER",
  "SOLD",
  "CANCELLED",
  "DISPUTED"
] as const;

export type ListingStatus = (typeof listingStatuses)[number];

export interface ListingMetadata {
  title: string;
  description: string;
  imageCids: string[];
  locationTag?: string;
}

export interface ListingRecord {
  listingId: bigint;
  seller: string;
  category: ListingCategory;
  priceUsdc: bigint;
  metadataHash: string;
  status: ListingStatus;
  createdAt: number;
  expiresAt: number;
  requiresVerification: boolean;
  conditionScore: number;
}
