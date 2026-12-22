import { z } from "zod";

export const INVALID_AMOUNT = "Enter an amount with at most two decimals.";

export const amountSchema = z
  .number({ error: INVALID_AMOUNT })
  .int(INVALID_AMOUNT)
  .positive("Amount must be greater than zero.");
