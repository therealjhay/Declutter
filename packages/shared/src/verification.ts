export const verificationTypes = [
  "ITEM_CONDITION",
  "OWNERSHIP_TITLE",
  "KYC",
  "LOGISTICS_PARTNER"
] as const;

export type VerificationType = (typeof verificationTypes)[number];

export interface VerificationRecord {
  targetId: string;
  verificationType: VerificationType;
  verifier: string;
  reportHash: string;
  score: number;
  approved: boolean;
  issuedAt: number;
  expiresAt: number;
}
