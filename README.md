# Declutter

Declutter is an on-chain resale marketplace with escrow-first settlement, smart-wallet onboarding, and fiat-to-USDC funding rails.

## Workspace Layout

- `apps/web`: marketplace frontend
- `apps/api`: backend gateway and orchestration
- `apps/indexer`: event indexing and read models
- `apps/services`: operational workers and provider integrations
- `packages/shared`: shared TypeScript domain models
- `packages/contracts`: Foundry contracts for escrow, listings, fees, and later wallet primitives

## Current Status

- Architecture captured in `Architecture.md` and `ext-Architecture.md`
- Delivery roadmap captured in `PLAN.md`
- Phase 0 scaffolding started
- Trust-core contract skeleton added for `ListingRegistry`, `EscrowManager`, and `FeeVault`
