# On-Chain Declutter Platform — Architecture Document

---

## 1. System Overview

The platform is a decentralized peer-to-peer resale marketplace where listings, payments, escrow, verification, and dispute resolution are governed by smart contracts. The core trust guarantee is: **funds never leave escrow until delivery or ownership transfer is cryptographically confirmed.** Everything else—UI, logistics, verification—is layered on top of that primitive.

---

## 2. Architecture Layers

```
┌──────────────────────────────────────────────────────────────────┐
│                        CLIENT LAYER                              │
│        Next.js Web App  │  React Native Mobile App              │
└──────────────────────────────┬───────────────────────────────────┘
                               │
┌──────────────────────────────▼───────────────────────────────────┐
│                      API / GATEWAY LAYER                         │
│   FastAPI (or Node)  │  Auth (SIWE)  │  IPFS Upload Gateway     │
└──────────────────────────────┬───────────────────────────────────┘
                               │
┌──────────────────────────────▼───────────────────────────────────┐
│                     OFF-CHAIN SERVICES                           │
│  Listing Indexer  │  Oracle Service  │  Notification Service    │
│  AI Verifier      │  Dispute Engine  │  Logistics Connector     │
└──────────────────────────────┬───────────────────────────────────┘
                               │
┌──────────────────────────────▼───────────────────────────────────┐
│                    SMART CONTRACT LAYER                          │
│  ListingRegistry  │  EscrowManager  │  DisputeArbitrator        │
│  VerificationHub  │  ReputationLedger│  FeeVault                │
└──────────────────────────────┬───────────────────────────────────┘
                               │
┌──────────────────────────────▼───────────────────────────────────┐
│                    BLOCKCHAIN / STORAGE                          │
│   EVM Chain (Monad / Base / Polygon)  │  IPFS  │  The Graph     │
└──────────────────────────────────────────────────────────────────┘
```

---

## 3. Smart Contract Architecture

This is the trust core. Every contract is upgradeable via a transparent proxy (OpenZeppelin) except the EscrowManager, which is intentionally immutable to prevent admin rug risk.

### 3.1 `ListingRegistry.sol`

The canonical on-chain source of truth for every listing.

```
struct Listing {
    uint256 listingId;
    address seller;
    ListingCategory category;   // GADGET | FURNITURE | APPLIANCE | VEHICLE | REAL_ESTATE
    uint256 priceWei;
    bytes32 metadataHash;       // IPFS CID hash — title, description, images
    ListingStatus status;       // ACTIVE | UNDER_OFFER | SOLD | CANCELLED | DISPUTED
    uint64  createdAt;
    uint64  expiresAt;
    bool    requiresVerification;
    uint8   conditionScore;     // 1–10, set by VerificationHub or self-declared
}
```

Key functions:
- `createListing(...)` — emits `ListingCreated`, stores hash pointer to IPFS metadata
- `updateListing(id, newMetadataHash)` — seller only, only when status is ACTIVE
- `cancelListing(id)` — seller only, no active escrow check
- `markUnderOffer(id, escrowId)` — called by EscrowManager on purchase initiation

**Category-specific rules are enforced here**: real estate listings must have `requiresVerification = true` and cannot be activated without a VerificationHub approval token.

---

### 3.2 `EscrowManager.sol`

The financial heart. Immutable. Handles the full lifecycle of a deal.

```
struct Escrow {
    uint256 escrowId;
    uint256 listingId;
    address buyer;
    address seller;
    uint256 amount;             // ETH or ERC-20 stablecoin (USDC preferred)
    EscrowState state;          // FUNDED | CONFIRMED | RELEASED | REFUNDED | DISPUTED
    uint64  fundedAt;
    uint64  confirmDeadline;    // buyer must confirm or auto-release triggers
    address arbitrator;         // set at creation from DisputeArbitrator registry
    bool    stablecoin;
    address tokenAddress;
}
```

State machine:

```
FUNDED ──► CONFIRMED ──► RELEASED (to seller)
   │                         ▲
   │          [dispute]      │
   └──────► DISPUTED ────────┘
               │
               └──► REFUNDED (to buyer)
```

Key functions:
- `fundEscrow(listingId)` — payable; locks ETH or pulls ERC-20; calls `ListingRegistry.markUnderOffer`
- `confirmDelivery(escrowId)` — buyer confirms receipt; releases funds to seller minus platform fee
- `raiseDispute(escrowId, evidenceHash)` — either party; transitions to DISPUTED; locks both parties
- `autoRelease(escrowId)` — callable by anyone after `confirmDeadline`; protect seller from ghost buyers
- `emergencyRefund(escrowId)` — DisputeArbitrator only

**Fee model**: Platform takes a basis-point fee (e.g., 150 bps = 1.5%) on `confirmDelivery`, routed to `FeeVault`. High-value categories (vehicle, real estate) can have a different fee tier set by governance.

---

### 3.3 `VerificationHub.sol`

Manages external and internal verification of listings and identities.

```
struct VerificationRecord {
    uint256 targetId;          // listingId or address (for KYC)
    VerificationType vType;    // ITEM_CONDITION | OWNERSHIP_TITLE | KYC | LOGISTICS_PARTNER
    address verifier;          // whitelisted oracle address
    bytes32 reportHash;        // IPFS hash of verification report
    uint8   score;
    bool    approved;
    uint64  issuedAt;
    uint64  expiresAt;
}
```

Key mechanisms:
- **Verifier Registry**: platform-controlled whitelist of trusted verifiers (inspection agents, logistics providers, KYC oracles)
- Real estate and vehicle listings: `ListingRegistry` queries `VerificationHub.isApproved(listingId)` before allowing activation
- KYC/identity: stored as address-level records; sellers above a threshold value must pass KYC
- Condition scores from verified inspections override self-declared scores in `ListingRegistry`

---

### 3.4 `DisputeArbitrator.sol`

Three-tier dispute resolution:

**Tier 1 — Automated**: For listings under a value threshold (e.g., <$200 equivalent), a Chainlink oracle can check delivery confirmation from a logistics partner and auto-resolve.

**Tier 2 — DAO Jury**: Randomly selected token-staked jurors (platform token holders) vote on evidence submitted as IPFS hashes. Majority verdict executes escrow release or refund. Jurors earn a share of the escrowed fee for participating.

**Tier 3 — Admin Override**: Multi-sig (3-of-5) platform admin keys for edge cases — fraud, legal holds, sanctions. Logged on-chain with mandatory reason hash.

```
struct Dispute {
    uint256 escrowId;
    address initiator;
    bytes32 evidenceHashBuyer;
    bytes32 evidenceHashSeller;
    DisputeTier tier;
    DisputeVerdict verdict;     // PENDING | FAVOR_BUYER | FAVOR_SELLER | SPLIT
    uint256 splitBps;           // for partial refunds
    address[] jurors;
    mapping(address => Vote) votes;
    uint64 deadline;
}
```

---

### 3.5 `ReputationLedger.sol`

Immutable reputation scores. Cannot be gamed by creating new wallets because scores are weighted by:
- Number of completed transactions
- Total volume transacted
- Dispute win/loss ratio
- Verification badge status (KYC'd, verified seller)

Scores are written only by EscrowManager and DisputeArbitrator. No user input. Exposed as a read-only reputation oracle for the frontend.

---

### 3.6 `FeeVault.sol`

Accumulates protocol fees. Controlled by governance (timelock + multi-sig). Supports:
- Fee withdrawal to treasury
- Fee redistribution to jurors and verifiers
- Protocol-owned liquidity seeding

---

## 4. Off-Chain Services

These are trust-minimized helpers — they produce signed attestations that contracts verify, they never hold funds.

### 4.1 Listing Indexer

A subgraph (The Graph Protocol) indexes all contract events in real time:
- `ListingCreated`, `ListingCancelled`, `EscrowFunded`, `EscrowReleased`, `DisputeRaised`

The frontend queries this subgraph rather than calling contracts directly for read-heavy operations. This keeps RPC costs low and search fast.

### 4.2 IPFS Metadata Service

All listing content (images, descriptions, documents, inspection reports) is stored on IPFS. The on-chain record only stores the CID hash. The backend pins content via Pinata or a self-hosted IPFS cluster. For high-value items (real estate), documents are stored encrypted and unlocked only to the buyer post-escrow-release via Lit Protocol access control.

### 4.3 Oracle / Verification Service

A FastAPI service that:
- Integrates with logistics APIs (DHL, UPS, local courier partners) to get signed delivery confirmations
- Submits those confirmations to `VerificationHub` via a whitelisted oracle EOA
- For real estate: connects to land registry APIs or title verification services, mints a verification record on-chain
- For vehicles: VIN check, lien status — same pattern

Chainlink Functions can be used here for trustless oracle calls where the data source supports it.

### 4.4 AI Verifier (Optional Enhancement)

An LLM-powered service (Claude API via your existing setup) that:
- Analyzes listing images for condition vs. claimed condition score discrepancy
- Flags suspicious listings (stock images, price anomalies, duplicate content)
- Generates a confidence score that feeds into the `VerificationHub` as a soft signal

This never gates transactions — it's advisory metadata surfaced in the UI.

### 4.5 Notification Service

Webhooks + push notifications for key escrow events. Off-chain entirely; reads from the subgraph event stream. No trust dependencies.

---

## 5. Data Flow: End-to-End Transaction

**Listing Flow:**
```
Seller → Frontend → IPFS (upload images/docs) → get CID
       → Backend validates metadata → 
       → ListingRegistry.createListing(metadataHash=CID, price, category, ...)
       → Subgraph indexes ListingCreated event
       → Listing appears in marketplace
```

**Purchase Flow:**
```
Buyer → selects listing → Frontend calls EscrowManager.fundEscrow(listingId) with payment
      → EscrowManager locks funds, calls ListingRegistry.markUnderOffer
      → Seller notified off-chain via notification service
      → Seller ships / arranges handoff
      → Buyer receives item
      → Buyer calls EscrowManager.confirmDelivery(escrowId)
      → Funds released to seller minus fee → FeeVault gets fee
      → ReputationLedger updated for both parties
```

**Dispute Flow:**
```
Either party → EscrowManager.raiseDispute(escrowId, evidenceHash)
             → DisputeArbitrator activated (tier determined by value)
             → Both parties submit evidence (IPFS hashes)
             → Tier 1: Oracle resolves automatically OR
             → Tier 2: Jurors selected, vote within deadline
             → Verdict executes escrow action
             → ReputationLedger penalizes losing party if bad faith detected
```

---

## 6. Frontend Architecture

**Stack**: Next.js 14 (App Router) + wagmi v2 + viem + RainbowKit

**Key screens:**
- Marketplace feed (filterable by category, location tag, price, verification status)
- Listing detail (images from IPFS, condition score, seller reputation badge, verification badge)
- Sell flow (multi-step form → IPFS upload → `createListing` transaction)
- Active deals dashboard (escrow status, confirm delivery CTA, raise dispute CTA)
- Reputation profile (on-chain history, badges, completed transactions)

**Auth**: Sign-In with Ethereum (SIWE) — no email/password. Wallet is identity.

**Stablecoin UX**: Abstract the ETH/stablecoin choice. Default to USDC to eliminate price volatility during escrow hold period. ETH as secondary option. Frontend handles `approve()` before `fundEscrow()` transparently.

---

## 7. Category-Specific Logic

| Category | Verification Required | Escrow Hold Period | Auto-Release | Special Logic |
|---|---|---|---|---|
| Gadgets / Electronics | Optional | 3 days | Yes | AI condition check |
| Furniture / Appliances | Optional | 5 days | Yes | Logistics partner hook |
| Vehicles | Mandatory (VIN) | 7 days | No | Title transfer NFT |
| Real Estate | Mandatory (title) | 30 days | No | Encrypted docs, legal hold |

**Title Transfer NFT**: For vehicles and real estate, a non-transferable NFT (soulbound) is minted to the buyer's address upon escrow release. It contains a pointer to the signed ownership document on IPFS. This is a UX/record-keeping feature, not a legal title replacement — but it's a cryptographic proof of the transaction record.

---

## 8. Security Architecture

**Smart contract risks and mitigations:**

- **Reentrancy**: EscrowManager uses `ReentrancyGuard` + checks-effects-interactions pattern on all fund movements
- **Oracle manipulation**: Verifier oracle is whitelisted EOA; disputes can override oracle verdicts via DAO jury
- **Seller griefing**: Auto-release after `confirmDeadline` prevents seller funds being locked indefinitely
- **Buyer griefing**: Dispute requires staking a small bond (e.g., 1% of escrow value) to prevent spam disputes; bond returned if dispute is won
- **Admin keys**: Multi-sig timelock on all admin functions except emergency pause (2-of-3 fast-path for exploits)
- **Upgradability**: ListingRegistry and VerificationHub are upgradeable; EscrowManager is not — funds logic is final
- **Price oracle**: Use Chainlink price feeds to enforce minimum listing price sanity checks and convert category fee tiers to USD-denominated thresholds regardless of ETH price

---

## 9. Blockchain Selection

**Recommended: Monad or Base**

Monad is the natural fit given your existing stack — parallel EVM execution means the escrow and listing contracts can handle high concurrent transaction volume without the gas spikes that would make small-item trades economically unviable. The UX problem with on-chain marketplaces is gas cost per action; Monad's throughput solves this.

Base as a fallback gives access to Coinbase's onramp infrastructure which is valuable for onboarding non-crypto-native users who are the core demographic of a declutter marketplace.

If deploying to Monad: use Anvil for local dev (already in your stack), Foundry for all contract work, and confirm Chainlink oracle availability on Monad testnet before committing to it as the oracle layer.

---

## 10. Token Economics (Optional Layer)

A platform token is not required for V1 but enables the dispute jury and governance model:

- Staked to become a juror (slashable for bad votes)
- Earned by verified sellers for completed transactions (liquidity mining)
- Used for fee discounts at higher tier
- Governs fee basis points and verifier whitelist via on-chain governance

Keep this out of V1. Governance tokens add regulatory surface area and complexity. Ship the core escrow + listing product first.

---

## 11. Recommended Build Order

1. **`EscrowManager` + `ListingRegistry`** — core loop, local Anvil dev, full Foundry test suite
2. **IPFS integration + subgraph** — listing creation and search
3. **Next.js frontend** — basic list/buy/confirm flow with wagmi
4. **`VerificationHub` + oracle service** — verification pipeline for high-value categories
5. **`DisputeArbitrator`** — Tier 1 (auto) first, Tier 2 (jury) after token launch
6. **`ReputationLedger` + `FeeVault`** — polish layer
7. **AI verifier** — layer on top, never in the critical path

---

**Critical watch-outs:**
- Real estate on-chain is legally uncharted in most jurisdictions — position title transfer NFTs as records, not legal instruments, and include disclaimers until jurisdiction-specific legal review is done
- USDC as default escrow currency requires `approve()` UX — abstract this or users will drop off at the buy step
- Escrow hold periods need careful calibration by category; too short creates delivery dispute risk, too long kills seller liquidity
- Dispute bond mechanism must be low enough to not deter legitimate disputes but high enough to prevent spam — start at 1–2% and tune with data
