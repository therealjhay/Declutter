import Link from "next/link";

import {MarketplaceCard} from "./components/MarketplaceCard";
import styles from "./page.module.css";

import {getMarketplaceFeed} from "@/src/lib/api";

const categories = ["Phones", "Furniture", "Kitchen", "Home Office", "Appliances", "Baby Gear"];
const trustItems = ["Payments protected", "Verified sellers", "Secure delivery"];

export default async function HomePage() {
  const marketplace = await getMarketplaceFeed();

  return (
    <main className={styles.page}>
      <div className={`shell ${styles.topbar}`}>
        <div className={styles.brandWrap}>
          <div className={styles.brandMark}>D</div>
          <div className={styles.brandText}>
            <p className={styles.brandName}>Declutter</p>
            <p className={styles.brandMeta}>Trusted local resale, made simple</p>
          </div>
        </div>

        <div className={styles.topActions}>
          <button className={styles.ghostBtn}>Add Money</button>
          <Link className={styles.solidBtn} href="/sell">
            Sell an Item
          </Link>
        </div>
      </div>

      <div className={`shell ${styles.hero}`}>
        <section className={styles.marketIntro}>
          <div>
            <p className="eyebrow">Buy what someone nearby is ready to let go</p>
            <h1 className={styles.headline}>Fresh listings, trusted sellers, no guessing games.</h1>
          </div>

          <p className={styles.support}>
            Browse like you would in a good neighborhood market: see the item, check the seller,
            pay safely, and only confirm when it is in your hands.
          </p>

          <div className={styles.searchCard}>
            <div className={styles.searchRow}>
              <input
                aria-label="Search listings"
                className={styles.searchInput}
                placeholder="Search phones, chairs, blenders, TVs..."
              />
              <button className={styles.solidBtn}>Search</button>
            </div>

            <div className={styles.chips}>
              {categories.map((category) => (
                <span className={styles.chip} key={category}>
                  {category}
                </span>
              ))}
            </div>
          </div>

          <div className={styles.featuredPanel}>
            <div className={styles.panelTop}>
              <div>
                <p className="eyebrow">Recently listed</p>
                <h2 className="sectionTitle">The market is the front door.</h2>
              </div>
              <span className="badge">{marketplace.listings.length} live picks today</span>
            </div>
            <p className="muted">
              Open the app and see real things first. The pitch is the inventory.
            </p>
          </div>
        </section>

        <aside className={styles.walletCard}>
          <div>
            <p className={styles.walletLabel}>Wallet</p>
            <p className={styles.walletAmount}>₦78,430</p>
            <p className={styles.walletMeta}>47.23 USDC available</p>
          </div>

          <div className={styles.walletActions}>
            <button className={styles.walletPrimary}>Add Money</button>
            <button className={styles.walletSecondary}>Withdraw</button>
          </div>

          <p className={styles.walletMeta}>
            Your payment stays protected until you receive your item.
          </p>
        </aside>
      </div>

      <section className={`shell ${styles.inventory}`}>
        <div className={styles.inventoryHeader}>
          <div>
            <p className="eyebrow">Browse the feed</p>
            <h2 className="sectionTitle">Recent listings near you</h2>
          </div>
          <p className="muted">One photo, clear price, seller trust score, and a safer way to pay.</p>
        </div>

        <div className={styles.grid}>
          {marketplace.listings.map((listing) => (
            <MarketplaceCard key={listing.listing.listingId.toString()} listing={listing} />
          ))}
        </div>

        <Link className={styles.stickySell} href="/sell">
          Sell an Item
        </Link>

        <div className={styles.trustStrip}>
          {trustItems.map((item) => (
            <span className={styles.trustItem} key={item}>
              {item}
            </span>
          ))}
        </div>
      </section>
    </main>
  );
}
