import styles from "../listing.module.css";

const steps = [
  "Pick a category",
  "Add photos",
  "Set title, condition, and price",
  "Choose your area",
  "Review and publish"
];

export default function SellPage() {
  return (
    <main className={styles.page}>
      <div className="shell" style={{display: "grid", gap: "22px"}}>
        <div>
          <p className="eyebrow">Sell in under 3 minutes</p>
          <h1 className="sectionTitle">Set up your own stall without the stress.</h1>
        </div>

        <section className={styles.card}>
          <div className={styles.steps}>
            {steps.map((step, index) => (
              <div className={styles.step} key={step}>
                <strong>
                  Step {index + 1}. {step}
                </strong>
                <span className="muted">
                  Keep it simple, phone-first, and easy to finish in one sitting.
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
