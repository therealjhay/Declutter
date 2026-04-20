import type {ListingCategory} from "./listing";

export interface ListingImage {
  cid: string;
  alt: string;
}

export interface ListingAttribute {
  label: string;
  value: string;
}

export interface ListingMetadataDocument {
  title: string;
  description: string;
  category: ListingCategory;
  priceMinor: string;
  currency: "USDC";
  conditionScore: number;
  locationTag?: string;
  images: ListingImage[];
  attributes: ListingAttribute[];
}

export interface MetadataValidationResult<T> {
  valid: boolean;
  errors: string[];
  value?: T;
}

export function validateListingMetadata(
  input: Partial<ListingMetadataDocument>
): MetadataValidationResult<ListingMetadataDocument> {
  const errors: string[] = [];

  if (!input.title?.trim()) errors.push("title is required");
  if (!input.description?.trim()) errors.push("description is required");
  if (!input.category) errors.push("category is required");
  if (!input.priceMinor?.trim()) errors.push("priceMinor is required");
  if (input.currency !== "USDC") errors.push("currency must be USDC");
  if (
    typeof input.conditionScore !== "number" ||
    input.conditionScore < 1 ||
    input.conditionScore > 10
  ) {
    errors.push("conditionScore must be between 1 and 10");
  }
  if (!input.images?.length) errors.push("at least one image is required");

  for (const image of input.images ?? []) {
    if (!image.cid.trim()) errors.push("image cid is required");
    if (!image.alt.trim()) errors.push("image alt text is required");
  }

  if (errors.length > 0) {
    return {valid: false, errors};
  }

  return {
    valid: true,
    errors,
    value: {
      title: input.title!.trim(),
      description: input.description!.trim(),
      category: input.category!,
      priceMinor: input.priceMinor!,
      currency: "USDC",
      conditionScore: input.conditionScore!,
      locationTag: input.locationTag?.trim() || undefined,
      images: input.images!,
      attributes: input.attributes ?? []
    }
  };
}
