export type PotWithBalanceDTO = {
  id: string;
  name: string;
  color: string;
  isDefault: boolean;
  createdAt: Date;
  balance: number; // in cents
};
