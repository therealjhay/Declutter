import Link from "next/link";

import type {ListingIndexDocument} from "@declutter/shared";

import {formatFiatFromUsdcMinor, formatUsdcMinor, sellerProfileFor} from "@/src/lib/marketplace";

import styles from "./marketplace-card.module.css";

export function MarketplaceCard({listing}: {listing: ListingIndexDocument}) {
  const seller = sellerProfileFor(listing.listing.seller);

  return (
    <Link className={`${styles.card} cardLift`} href={`/listings/${listing.listing.listingId.toString()}`}>
      <div className={styles.visual}>
        <span className={styles.tag}>{listing.locationTag ?? "Near you"}</span>
        <span className={styles.imageTitle}>{listing.title}</span>
      </div>

      <div className={styles.content}>
        <div className={styles.topRow}>
          <h3 className={styles.title}>{listing.title}</h3>
          <p className={styles.price}>{formatFiatFromUsdcMinor(listing.listing.priceUsdc)}</p>
        </div>

        <div className={styles.meta}>
          <span>{listing.listing.category.replace("_", " ")}</span>
          <span>{formatUsdcMinor(listing.listing.priceUsdc)} USDC</span>
        </div>

        <div className={styles.footer}>
          <div className={styles.seller}>
            <p className={styles.sellerName}>{seller.name}</p>
            <p className={styles.sellerMeta}>{seller.score}/100 trust score</p>
          </div>
          <span className={styles.status}>
            {listing.verificationSummary.isVerified ? "Verified" : "Protected"}
          </span>
        </div>
      </div>
    </Link>
  );
}
