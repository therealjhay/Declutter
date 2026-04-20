export interface WalletBalance {
  availableUsdc: string;
  inEscrowUsdc: string;
  fiatCurrency?: string;
  fiatEquivalent?: string;
}

export interface SessionPolicy {
  sessionKey: string;
  expiresAt: number;
  maxSpendUsdc: string;
}
