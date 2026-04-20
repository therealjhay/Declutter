import {InMemoryReadStore} from "./store.js";
import {escrowFixtures, listingFixtures, listingMetadataFixtures} from "./fixtures.js";

export function seedReadStore(): InMemoryReadStore {
  const store = new InMemoryReadStore();

  for (const listingEvent of listingFixtures) {
    const metadata = listingMetadataFixtures[listingEvent.metadataHash];
    store.applyListingCreated(listingEvent, metadata);
  }

  for (const escrowEvent of escrowFixtures) {
    const listing = store.getListingById(escrowEvent.listingId);
    store.applyEscrowFunded(escrowEvent, listing?.title ?? "Unknown listing");
  }

  return store;
}

const store = seedReadStore();
const marketplace = store.searchMarketplace({});

console.log(
  JSON.stringify(
    {
      listings: marketplace.listings.length,
      firstListing: marketplace.listings[0]?.title ?? null
    },
    null,
    2
  )
);
