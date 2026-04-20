export const escrowStates = [
  "FUNDED",
  "CONFIRMED",
  "RELEASED",
  "REFUNDED",
  "DISPUTED"
] as const;

export type EscrowState = (typeof escrowStates)[number];

export interface EscrowRecord {
  escrowId: bigint;
  listingId: bigint;
  buyer: string;
  seller: string;
  amount: bigint;
  state: EscrowState;
  fundedAt: number;
  confirmDeadline: number;
  arbitrator: string;
  stablecoin: boolean;
  tokenAddress: string;
}
