export type FiatCurrency = "NGN" | "GHS" | "KES" | "USD";

export interface OnrampQuote {
  provider: string;
  fiatAmount: number;
  fiatCurrency: FiatCurrency;
  usdcAmount: number;
  fee: number;
  expiresAt: string;
}

export interface OfframpQuote {
  provider: string;
  usdcAmount: number;
  fiatCurrency: FiatCurrency;
  fiatAmount: number;
  fee: number;
  expiresAt: string;
}
