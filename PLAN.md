# Declutter Implementation Plan

## Purpose

This plan turns the system architecture in `Architecture.md` and `ext-Architecture.md` into a phased delivery roadmap. It is optimized for getting a usable V1 into users' hands quickly while preserving the long-term architecture for escrow, verification, and fiat on/offramp.

## Guiding Principles

- Build the trust core first: listings, escrow, release, refund, and dispute entry.
- Keep V1 focused on low-risk resale categories and a single stablecoin path.
- Treat fiat on/offramp as a separate engine with clear operational and compliance controls.
- Avoid governance, tokens, and DAO complexity until the core marketplace loop is stable.
- Design for indexability and auditability from day one.

## Recommended V1 Scope

### In scope

- Marketplace for gadgets, furniture, and appliances
- USDC-first escrow flow
- Smart-wallet based onboarding with gas abstraction
- Listing creation, browsing, buying, delivery confirmation, and disputes
- IPFS-backed listing metadata
- Event indexing and marketplace read APIs
- Basic KYC tiers for wallet funding and withdrawals
- One primary onramp corridor and one primary offramp corridor
- Admin-assisted dispute resolution

### Out of scope for V1

- Real estate transactions
- Vehicle ownership transfer flows
- Title transfer NFTs
- DAO jury disputes
- Platform token and on-chain governance
- AI verification in the critical transaction path
- Multi-country provider rollouts at launch
- Yield strategies on vault balances

## Workstreams

1. Smart contracts
2. Wallet and account abstraction
3. Backend and operational services
4. Metadata, storage, and indexing
5. Web frontend
6. Onramp/offramp engine
7. Compliance and verification
8. Security, testing, and launch readiness

## Phase Plan

### Phase 0: Project Foundation

Objective: create the repo, environments, and shared interfaces needed for parallel delivery.

Deliverables:

- Monorepo structure for `contracts`, `web`, `api`, `indexer`, and `services`
- Shared type definitions for listings, escrow, disputes, verification, wallet balances, and fiat conversion quotes
- Environment management for RPC, IPFS, database, queue, provider keys, and KYC credentials
- Local development stack for blockchain, backend, and frontend
- CI pipeline for linting, tests, and deployment previews

Dependencies:

- Decision on target chain for V1
- Agreement on primary stablecoin and provider strategy

Acceptance criteria:

- Team can run the full stack locally
- Shared types compile across apps
- CI runs on every push for the core packages

### Phase 1: Trust Core Contracts

Objective: deliver the minimum on-chain marketplace loop.

Deliverables:

- `ListingRegistry.sol`
- `EscrowManager.sol`
- `FeeVault.sol` with basic fee collection
- Event schema for listings, funding, release, refund, and dispute initiation
- Foundry test suite for all primary escrow transitions

Core scenarios:

- Seller creates listing
- Seller updates active listing metadata
- Seller cancels unfunded listing
- Buyer funds escrow in USDC
- Listing moves to under-offer state
- Buyer confirms delivery
- Seller receives payout minus fee
- Auto-release executes after deadline
- Either party raises dispute

Dependencies:

- Shared interfaces and contract deployment scripts
- USDC token address strategy for local, testnet, and production

Acceptance criteria:

- Contract tests cover happy paths and adversarial paths
- Escrow state machine is locked and documented
- Event emissions are stable enough for indexing

### Phase 2: Metadata and Read Layer

Objective: make listings usable in the product without direct chain reads for every view.

Deliverables:

- IPFS upload and pinning pipeline
- Metadata validation service
- Indexer for listing and escrow events
- Read API for marketplace feed, listing detail, seller profile, and active deals
- Retry and idempotency handling for metadata and event ingestion

Dependencies:

- Final event naming and payloads from Phase 1

Acceptance criteria:

- A created listing appears in indexed marketplace views
- Metadata can be fetched reliably from CID references
- Read APIs support category, price, and status filters

### Phase 3: Minimal Marketplace Frontend

Objective: ship the first usable user journey for listing and purchasing.

Deliverables:

- Marketplace feed
- Listing detail page
- Sell flow with metadata upload
- Deal dashboard with status tracking
- Basic reputation and verification badges as placeholders
- Transaction status and error handling states

Dependencies:

- Phase 1 contracts
- Phase 2 indexing and metadata services

Acceptance criteria:

- Seller can create and publish a listing end to end
- Buyer can browse listings and initiate a purchase
- User can track escrow status from the dashboard

### Phase 4: Smart Wallet and Gas Abstraction

Objective: replace crypto-native friction with a wallet model suitable for mainstream resale users.

Deliverables:

- `UserSmartWallet.sol`
- `Paymaster.sol`
- Wallet provisioning flow tied to signup
- Session key flow for user-authorized actions
- Sponsored transaction support for core wallet operations
- Recovery and session-limit controls

Dependencies:

- Decision on ERC-4337 stack and bundler strategy
- Backend session signing model

Acceptance criteria:

- User receives a deterministic wallet address
- User can perform marketplace actions without holding native gas token
- Purchase flow works from wallet-held USDC with minimal signing friction

### Phase 5: First Fiat Funding Corridor

Objective: let users move from fiat into wallet-held USDC.

Deliverables:

- Provider abstraction interface
- First provider adapter implementation
- Quote generation and expiry handling
- Onramp initiation flow and payment instructions
- Webhook validation and idempotent completion logic
- Wallet dashboard funding history

Recommended first corridor:

- `NGN -> USDC` with one provider that can support operational testing quickly

Dependencies:

- Smart wallet availability from Phase 4
- Backend audit logging and webhook infrastructure

Acceptance criteria:

- User can request a quote, fund via provider instructions, and receive USDC in wallet
- Duplicate webhook delivery does not duplicate wallet credit
- Quote expiry and failure states are clear in the UI

### Phase 6: Offramp and Withdrawal Safety

Objective: let users withdraw wallet USDC back to fiat while preserving user fund safety.

Deliverables:

- `OfframpManager.sol`
- Offramp order creation and tracking
- Withdrawal quote and confirmation flow
- KYC tier checks and withdrawal limits
- Settlement monitoring
- Refund path for failed settlements
- User-triggerable timeout recovery path

Dependencies:

- Phase 5 provider integration patterns
- KYC tier model

Acceptance criteria:

- User can request withdrawal and see settlement progress
- Failed settlement returns USDC to the user
- Stuck orders can be safely recovered after timeout

### Phase 7: Verification and Compliance Expansion

Objective: add trust and regulatory controls without blocking the base marketplace.

Deliverables:

- `VerificationHub.sol`
- KYC verification ingestion into the platform verification model
- AML screening hooks for onramp and offramp transactions
- Manual review queue and case states
- Listing verification workflow for higher-risk categories

Dependencies:

- Marketplace and wallet flows must already be stable
- KYC provider and sanctions screening provider selected

Acceptance criteria:

- User KYC status can gate funding and withdrawal limits
- Flagged transactions are held for manual review
- Verification records are queryable and auditable

### Phase 8: Dispute Resolution and Reputation

Objective: improve trust and retention once transaction volume justifies the added complexity.

Deliverables:

- `DisputeArbitrator.sol` with V1 admin-assisted resolution
- Evidence submission flow using IPFS references
- `ReputationLedger.sol`
- Reputation updates based on completed escrows and dispute outcomes
- Notification hooks for dispute milestones

Dependencies:

- Stable dispute initiation events in escrow
- Operational dispute handling process

Acceptance criteria:

- Users can submit evidence and track dispute progress
- Admin resolution updates escrow outcome correctly
- Reputation updates are deterministic and non-user-editable

### Phase 9: Launch Hardening

Objective: reduce risk before broader rollout.

Deliverables:

- Security review and audit preparation
- Abuse case testing for disputes, webhooks, wallet sessions, and settlement failures
- Monitoring for provider uptime, stale FX, stuck escrows, and stuck offramps
- Incident runbooks
- Legal and compliance review for market rollout copy and disclaimers

Dependencies:

- All critical flows implemented in staging

Acceptance criteria:

- High-severity contract and operational issues are resolved
- Monitoring covers all critical transaction states
- Support and operations teams have incident procedures

## Cross-Cutting Decisions To Lock Early

1. V1 chain choice: `Monad` or `Base`
2. V1 stablecoin contract and decimal handling
3. ERC-4337 bundler and paymaster stack
4. First onramp provider and first offramp provider
5. KYC and AML vendors
6. Indexing strategy and database choice
7. Admin operations model for disputes and compliance reviews

## Suggested Build Order Within the Repo

1. Scaffold monorepo and shared packages
2. Implement and test `ListingRegistry.sol` and `EscrowManager.sol`
3. Add metadata upload pipeline and indexer
4. Build the basic marketplace frontend
5. Introduce smart wallets and gas sponsorship
6. Add first onramp provider
7. Add first offramp provider
8. Add verification, KYC, and AML controls
9. Add dispute tooling and reputation
10. Harden for launch

## Major Risks

### Product risks

- Trying to support too many categories too early
- Requiring users to understand wallets before the product proves value
- Hiding balance states poorly and causing confusion around escrowed funds

### Technical risks

- Escrow logic bugs or incomplete state transition coverage
- Event schema churn that breaks indexing and UI assumptions
- Smart-wallet session security and recovery edge cases
- Webhook replay and duplicate settlement processing

### Operational risks

- Provider downtime or insufficient liquidity
- FX volatility causing quote slippage and support issues
- Manual review queues becoming a bottleneck
- Failed offramps locking user funds longer than expected

### Regulatory risks

- Expanding into fiat handling beyond the role of a technology platform
- Launching high-value property flows without jurisdiction-specific review
- Underestimating sanctions, AML, and record-keeping requirements

## What Success Looks Like For V1

- A seller can create a listing with images and price it in a way users understand
- A buyer can fund their wallet with fiat, purchase using wallet-held USDC, and track the deal
- Funds remain in escrow until delivery confirmation or dispute action
- A user can withdraw available funds back to fiat
- The platform can review transactions, audit key events, and recover safely from provider failures

## Recommended Immediate Next Steps

1. Lock the V1 chain, stablecoin, and first fiat corridor
2. Scaffold the monorepo and shared package boundaries
3. Start implementation with `ListingRegistry.sol` and `EscrowManager.sol`
4. Define the event schema before building the indexer and UI
