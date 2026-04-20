import Link from "next/link";
import {notFound} from "next/navigation";

import styles from "../../listing.module.css";

import {formatFiatFromUsdcMinor, formatUsdcMinor, sellerProfileFor} from "@/src/lib/marketplace";
import {getListingDetail, getMarketplaceFeed} from "@/src/lib/api";

export default async function ListingDetailPage({
  params
}: {
  params: Promise<{id: string}>;
}) {
  const {id} = await params;
  const listing = await getListingDetail(id);

  if (!listing) {
    notFound();
  }

  const seller = sellerProfileFor(listing.listing.seller);
  const similar = (await getMarketplaceFeed()).listings.filter(
    (entry) => entry.listing.listingId !== listing.listing.listingId
  );

  return (
    <main className={styles.page}>
      <div className="shell">
        <Link className={styles.backLink} href="/">
          Back to market
        </Link>

        <div className={styles.layout}>
          <section className={styles.gallery}>
            <div className={`${styles.heroImage} cardLift`}>
              <span className={styles.imageLabel}>{listing.locationTag ?? "Near you"}</span>
              <div className={styles.imageObject}>{listing.title}</div>
            </div>

            <div className={styles.thumbRow}>
              {[1, 2, 3, 4].map((slot) => (
                <div className={styles.thumb} key={slot} />
              ))}
            </div>
          </section>

          <aside className={styles.details}>
            <div className={styles.card}>
              <p className="eyebrow">{listing.listing.category.replace("_", " ")}</p>
              <h1 className={styles.title}>{listing.title}</h1>

              <div className={styles.price}>
                <p className={styles.priceValue}>{formatFiatFromUsdcMinor(listing.listing.priceUsdc)}</p>
                <p className={styles.priceNote}>{formatUsdcMinor(listing.listing.priceUsdc)} USDC</p>
              </div>

              <div className={styles.sellerRow}>
                <div className={styles.sellerMeta}>
                  <p className={styles.sellerName}>{seller.name}</p>
                  <span className="badge">{seller.score}/100 trust score</span>
                </div>
                <button className={styles.buyBtn}>Buy Securely</button>
              </div>

              <div className={styles.secondaryInfo}>
                <p>
                  Payment is held safely until you receive your item and confirm everything looks
                  right.
                </p>
                <p>
                  Member since {seller.memberSince}. Verified seller. Usually replies in under 30
                  minutes.
                </p>
              </div>
            </div>

            <div className={styles.card}>
              <p className="eyebrow">About this item</p>
              <div className={styles.secondaryInfo}>
                <p>
                  Clean, well-kept, and ready for its next home. The seller has shared photos,
                  condition details, and neighborhood pickup info so you can decide quickly.
                </p>
                <p>
                  Perfect if you want something useful today without the guesswork that usually
                  comes with resale.
                </p>
              </div>
            </div>

            <div className={styles.card}>
              <p className="eyebrow">How it works</p>
              <div className={styles.steps}>
                <div className={styles.step}>
                  <strong>1. Add money</strong>
                  <span className="muted">Top up in your local currency and shop when you are ready.</span>
                </div>
                <div className={styles.step}>
                  <strong>2. Buy</strong>
                  <span className="muted">Pay safely and let the seller know you are serious.</span>
                </div>
                <div className={styles.step}>
                  <strong>3. Confirm receipt</strong>
                  <span className="muted">Release payment only after the item reaches you.</span>
                </div>
              </div>
            </div>
          </aside>
        </div>

        <section style={{marginTop: "40px", display: "grid", gap: "18px"}}>
          <div>
            <p className="eyebrow">You might also like</p>
            <h2 className="sectionTitle">Similar nearby listings</h2>
          </div>

          <div className={styles.similarGrid}>
            {similar.map((entry) => (
              <Link className={`${styles.card} cardLift`} href={`/listings/${entry.listing.listingId.toString()}`} key={entry.listing.listingId.toString()}>
                <strong>{entry.title}</strong>
                <span className="muted">{formatFiatFromUsdcMinor(entry.listing.priceUsdc)}</span>
              </Link>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
