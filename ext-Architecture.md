## Onramp / Offramp Engine — Architecture Addendum

This extends the base architecture. The core design principle: **users think in fiat, the protocol operates in USDC.** The engine is the translation layer between those two worlds, and it must be invisible enough that a market trader in Lagos or Nairobi can use it without understanding what USDC is.

---

## 1. System Position

```
┌──────────────────────────────────────────────────────────────────────┐
│                          CLIENT LAYER                                │
│         Funding Modal  │  Wallet Dashboard  │  Withdrawal Flow      │
└──────────────────────────────┬───────────────────────────────────────┘
                               │
┌──────────────────────────────▼───────────────────────────────────────┐
│                    ONRAMP / OFFRAMP ENGINE                           │
│                                                                      │
│  ┌─────────────────┐   ┌─────────────────┐   ┌──────────────────┐  │
│  │  Provider Router │   │   FX Rate Oracle │   │ Compliance Layer │  │
│  └────────┬────────┘   └────────┬────────┘   └────────┬─────────┘  │
│           │                     │                      │             │
│  ┌────────▼────────┐   ┌────────▼────────┐   ┌────────▼─────────┐  │
│  │  Onramp Service  │   │  Offramp Service │   │   KYC / AML      │  │
│  └────────┬────────┘   └────────┬────────┘   └──────────────────┘  │
└───────────┼─────────────────────┼────────────────────────────────────┘
            │                     │
┌───────────▼─────────────────────▼────────────────────────────────────┐
│              PROVIDER ABSTRACTION LAYER                              │
│  Yellow Card │ Kotani Pay │ Transak │ Flutterwave │ MoonPay │ ...    │
└──────────────────────────────────────────────────────────────────────┘
            │                     │
┌───────────▼─────────────────────▼────────────────────────────────────┐
│              SMART WALLET LAYER  (ERC-4337)                         │
│   UserSmartWallet.sol  │  Paymaster.sol  │  USDC (ERC-20)           │
└──────────────────────────────────────────────────────────────────────┘
```

---

## 2. User Wallet Model

This is the foundational decision the entire engine depends on. **Use ERC-4337 Account Abstraction (smart wallets), not EOAs.**

The target demographic — someone decluttering furniture in Accra or electronics in Nairobi — will not manage a seed phrase. Smart wallets solve this: the wallet is created server-side at signup, the user authenticates with phone + PIN (or social login), and the platform's bundler submits transactions on their behalf.

### `UserSmartWallet.sol`

Each user gets a deterministic smart wallet address derived from their identity hash (phone number or email, hashed). The wallet is deployed on first funding via `CREATE2` so the address is predictable before deployment.

```solidity
// Core capabilities
- Holds USDC (ERC-20)
- Can approve EscrowManager to pull funds for purchases
- Owner actions gated by platform's session key (signed by backend on user request)
- Guardian recovery (phone OTP or email)
- Spending limits per session (anti-compromise protection)
```

**Gas abstraction via `Paymaster.sol`**: The platform sponsors all gas in exchange for deducting a small USDC service fee per transaction. Users never see gas — they see a flat "network fee" line item in fiat equivalent.

```
User sees:    "Transfer fee: ₦150"
What happens: Paymaster pays gas in ETH, deducts 0.10 USDC from user wallet
```

---

## 3. Provider Abstraction Layer

No single provider covers all target markets reliably. The router maintains a ranked list per currency and falls back automatically.

### Supported Currencies and Primary Providers

| Currency | Country | Onramp Providers | Offramp Providers | Payment Rails |
|---|---|---|---|---|
| NGN | Nigeria | Yellow Card, Transak, Bitnob | Yellow Card, Paycrest, Bitnob | Bank transfer, USSD |
| GHS | Ghana | Yellow Card, Kotani Pay | Yellow Card, Chipper Cash | Mobile Money (MTN MoMo, Vodafone Cash) |
| KES | Kenya | Kotani Pay, Yellow Card | Kotani Pay, Bitnob | M-Pesa, bank transfer |
| USD | Global | Transak, MoonPay | Transak, MoonPay | Card, wire |
| USDC | Global | Direct deposit | Direct withdrawal | On-chain |

**Provider selection logic** (evaluated in order):
1. User's previously used provider (sticky preference)
2. Lowest fee for requested amount
3. Fastest settlement time
4. Provider uptime (health-checked every 60s by a cron job)

### Provider Adapter Interface

All provider integrations implement a single interface so the router is provider-agnostic:

```typescript
interface PaymentProvider {
  // Onramp
  createOnrampQuote(params: {
    fiatAmount: number;
    fiatCurrency: FiatCurrency;
    destinationAddress: string;
  }): Promise<OnrampQuote>;
  
  initiateOnramp(quoteId: string): Promise<PaymentInstructions>;
  getOnrampStatus(txRef: string): Promise<TxStatus>;
  
  // Offramp
  createOfframpQuote(params: {
    usdcAmount: number;
    fiatCurrency: FiatCurrency;
    destinationAccount: BankOrMobileMoneyAccount;
  }): Promise<OfframpQuote>;
  
  initiateOfframp(quoteId: string, signedApproval: string): Promise<OfframpOrder>;
  getOfframpStatus(orderId: string): Promise<TxStatus>;
  
  // Health
  healthCheck(): Promise<ProviderHealth>;
}
```

Each provider (Yellow Card, Kotani, etc.) is a concrete implementation of this interface. Switching providers or adding new ones requires only a new adapter class — the rest of the engine is unchanged.

---

## 4. FX Rate Oracle

Exchange rates must be real-time and manipulation-resistant because they directly determine how much USDC a user receives.

**Architecture**: A hybrid oracle — off-chain aggregation with on-chain commitment.

```
Off-chain rate sources:
  ├── Yellow Card API (NGN/USDC, GHS/USDC, KES/USDC rates)
  ├── Binance P2P rate feed (market reference)
  ├── CBN / Central bank official rate (floor/ceiling reference)
  └── CoinGecko / CoinMarketCap (USD/USDC peg)

Aggregation logic:
  ├── Median of 3+ sources
  ├── Outlier rejection (>5% deviation from median dropped)
  └── Staleness check (reject rates older than 60 seconds)

On-chain commitment:
  └── FXOracle.sol stores signed rate hashes every 5 minutes
       ├── Used to audit historical rates for disputes
       └── Not used for real-time quoting (too slow) — off-chain oracle is live
```

### `FXOracle.sol`

```solidity
struct RateCommitment {
    bytes32 currencyPair;    // keccak256("NGN/USDC")
    uint256 rate;            // scaled 1e6
    uint256 spread;          // platform spread in bps
    uint64  timestamp;
    bytes   signature;       // signed by oracle operator EOA
}

function commitRate(RateCommitment calldata r) external onlyOracle
function getLatestRate(bytes32 pair) external view returns (uint256 rate, uint64 age)
function getRateAtTime(bytes32 pair, uint64 t) external view returns (uint256)  // for dispute auditing
```

**Spread model**: Platform earns on FX conversion (in addition to transaction fees). Spread is set per currency pair and market condition — wider spread during volatility, tighter in stable periods. Transparent in the UI at quote time.

---

## 5. Onramp Flow

```
1. User taps "Add Funds" → selects NGN, enters ₦50,000

2. Frontend → Onramp Service:
   POST /quote { fiatAmount: 50000, currency: "NGN", userId }

3. Onramp Service:
   a. Fetches live NGN/USDC rate from FX Oracle
   b. Queries top 2 providers for their rates + fees
   c. Returns best quote: { usdcAmount: 29.84, fee: ₦500, provider: "yellow_card", expiresIn: 120s }

4. User confirms quote → Onramp Service calls provider adapter:
   initiateOnramp(quoteId) → returns PaymentInstructions {
     type: "BANK_TRANSFER",
     accountName: "Yellow Card Nigeria Ltd",
     accountNumber: "0123456789",
     bankName: "GTBank",
     reference: "YC-TXN-9283",
     expiresAt: "2024-01-15T14:35:00Z"
   }

5. User makes bank transfer in their banking app (off-platform)

6. Provider webhook → Onramp Service:
   { event: "payment.confirmed", txRef: "YC-TXN-9283", usdcAmount: 29.84 }

7. Onramp Service:
   a. Verifies webhook signature
   b. Checks txRef not already processed (idempotency key)
   c. Calls provider to release USDC to user's smart wallet address
   d. Records transaction in DB + emits on-chain event via PlatformLedger

8. USDC lands in user's smart wallet
9. Push notification: "₦50,000 → 29.84 USDC added to your wallet"
```

**USSD fallback for feature phones (Nigeria/Ghana)**: Integrate with Africa's Talking or a telco USSD gateway so users without smartphones can initiate funding via `*384*amount#`. The USSD session triggers the same onramp flow server-side, sending payment instructions via SMS.

---

## 6. Offramp Flow

```
1. User taps "Withdraw" → selects NGN, enters 25 USDC
   → Platform shows: "You'll receive ₦41,250 to your GTBank account"

2. User confirms → Frontend requests signed approval:
   UserSmartWallet approves OfframpManager to pull 25 USDC

3. Offramp Service:
   a. Validates user KYC tier against withdrawal amount
   b. Checks daily/weekly withdrawal limits (anti-fraud)
   c. Creates offramp order with provider

4. OfframpManager.sol atomically:
   a. Pulls 25 USDC from user wallet
   b. Holds in OfframpVault (short-term — max 24h settlement window)
   c. Emits OfframpInitiated event with orderId

5. Offramp Service monitors provider for settlement:
   provider.getOfframpStatus(orderId) polling every 30s

6. Provider settles fiat to user's bank account (T+0 to T+1 depending on rail)

7. On settlement confirmation:
   a. OfframpVault releases USDC to provider settlement wallet
   b. On-chain OfframpSettled event emitted
   c. Push notification: "25 USDC → ₦41,250 sent to your GTBank ****4521"

8. If settlement fails (bank reject, wrong account):
   a. USDC returned to user smart wallet from OfframpVault
   b. User notified with failure reason
```

### `OfframpManager.sol`

The on-chain piece of the offramp. Minimal — it holds USDC temporarily and provides an auditable record.

```solidity
struct OfframpOrder {
    bytes32 orderId;
    address user;
    uint256 usdcAmount;
    bytes32 fiatCurrencyHash;    // keccak256("NGN")
    uint256 fiatAmount;          // for audit record
    OfframpStatus status;        // PENDING | SETTLED | FAILED | REFUNDED
    uint64  createdAt;
    uint64  settledAt;
}

function initiateOfframp(bytes32 orderId, uint256 amount) external  // called by OfframpService
function markSettled(bytes32 orderId) external onlyOfframpService
function refund(bytes32 orderId) external onlyOfframpService       // returns USDC to user wallet
```

---

## 7. Compliance Layer

Fiat on/offramp is a regulated activity in every target market. This layer is non-optional.

### KYC Tiers

| Tier | Verification | Daily Limit | Cumulative Limit |
|---|---|---|---|
| 0 — Unverified | None | $0 | $0 |
| 1 — Basic | Phone + BVN/NIN (NG) or Ghana Card (GH) or National ID (KE) | $200 | $1,000/mo |
| 2 — Standard | Tier 1 + selfie liveness check | $2,000 | $10,000/mo |
| 3 — Enhanced | Tier 2 + proof of address + source of funds | Unlimited | Unlimited |

KYC is handled by integrating a provider like **Smile Identity** (best African coverage — supports BVN, NIN, Ghana Card, Kenyan National ID, selfie verification). The result is stored as a `VerificationRecord` in the existing `VerificationHub.sol` — KYC is just another verification type.

### AML Screening

Every onramp and offramp transaction is screened:
- Wallet address against **Chainalysis** or **Elliptic** sanctions/risk lists
- Bank account / mobile money number against OFAC and local watchlists
- Velocity checks (sudden spike in transaction volume triggers manual review queue)
- Structuring detection (multiple small transactions that sum near a reporting threshold)

Flagged transactions go into a manual review queue — funds held in the vault, user notified of "pending review." Auto-cleared or escalated within 24h.

---

## 8. Wallet Dashboard UX

The user's wallet view must bridge fiat mental models and USDC reality:

```
┌─────────────────────────────────────────┐
│  My Wallet                              │
│                                         │
│  Balance: 47.23 USDC                   │
│  ≈ ₦78,430 NGN  •  GH₵ 72.50          │  ← live conversion shown
│                                         │
│  [+ Add Funds]     [→ Withdraw]         │
│                                         │
│  In Escrow: 15.00 USDC                 │  ← locked in active deals
│  Available: 32.23 USDC                 │
│                                         │
│  Recent                                 │
│  ↑ Funded ₦50,000 → 29.84 USDC  2h ago│
│  ↓ Sale of iPhone 13: +12.50 USDC  1d  │
│  → Escrow locked: Dining Table  2d ago  │
└─────────────────────────────────────────┘
```

Key UX rules:
- Always show USDC as primary, fiat equivalent as secondary. Users need to learn the USDC mental model gradually — showing both builds that bridge.
- "In Escrow" balance is locked and clearly distinguished from available balance — prevents the UX confusion of "I have 47 USDC but can't withdraw."
- Quote expiry countdown shown during checkout — FX rates expire in 2 minutes, so the user must act on a quote before it refreshes.

---

## 9. Escrow Integration

The onramp/offramp engine connects to the core escrow in one critical place: **when a buyer initiates a purchase, funds are pulled from their smart wallet USDC balance, not from a fresh transaction.**

This changes the UX from "approve → pay → wait for confirmation" to "tap Buy → done." The USDC is already in the wallet; the escrow approval is a wallet session key operation that the Paymaster handles gaslessly.

```
Old flow:  User sees listing → initiates payment → connects wallet → approves USDC → 
           signs transaction → waits for confirmation → escrow funded

New flow:  User sees listing → taps Buy → confirm dialog → escrow funded
                                                    ↑
                                    USDC already in smart wallet,
                                    session key handles approval silently
```

This is the single biggest UX improvement the wallet model provides, and it's only possible because the onramp pre-loaded USDC into the smart wallet.

---

## 10. Revenue from the Engine

The onramp/offramp is not just infrastructure — it's a direct revenue stream:

- **FX spread**: 0.5–1.5% on every fiat↔USDC conversion, captured in the FX Oracle spread config
- **Withdrawal fee**: Flat fee per offramp (e.g., ₦100–₦500 depending on amount), covers provider costs + margin
- **Float yield**: USDC sitting in the OfframpVault between initiation and settlement can be deployed to Aave or Compound for yield. Settlement windows of 12–24h on African bank rails make this materially valuable at scale.

---

## 11. Critical Risks and Mitigations

**Provider liquidity risk**: Yellow Card or Kotani may not have enough fiat liquidity for a large offramp. Mitigation: cap single offramp orders at $5,000 equivalent, split larger orders across providers automatically. Maintain a liquidity dashboard internally.

**FX volatility (NGN specifically)**: The Nigerian naira has historically been volatile and subject to CBN intervention. Mitigation: quotes expire in 120 seconds, platform holds USDC not NGN, all internal accounting is in USDC. The FX risk is the provider's problem, not the platform's — the platform sells a fixed USDC amount and the provider delivers the fiat.

**Regulatory exposure**: Operating fiat onramp in Nigeria requires either a PSB license or a partnership with a licensed entity. Ghana requires EMI licensing. Kenya's CBK has specific crypto guidelines. **In V1, operate purely through licensed provider partners (Yellow Card, Kotani are licensed) rather than holding fiat directly.** This keeps the platform in the "technology layer" not the "financial services" layer from a regulatory standpoint.

**Failed settlement / stuck funds**: The OfframpVault's `refund()` function must be callable by the user after a timeout (e.g., 48h) even without OfframpService action — a circuit breaker so users are never locked out of their USDC by an operational failure.