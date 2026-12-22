const AMOUNT_DRAFT = /^(\d*)\.?(\d{0,2})$/;

export function formatAmountDraft(cents: number): string {
  return cents === 0 || Number.isNaN(cents) ? "" : String(cents / 100);
}

export function parseAmountDraft(draft: string): number {
  const match = AMOUNT_DRAFT.exec(draft);
  if (!match) return Number.NaN;
  const [, whole, decimals] = match;
  const cents = Number(whole + decimals.padEnd(2, "0"));
  return Number.isSafeInteger(cents) ? cents : Number.NaN;
}

/**
 * Keeps what the user typed ("2.0", "2.00") instead of the value's canonical
 * form ("2"), so digits that do not change the number are not swallowed.
 */
export function syncAmountDraft(draft: string, cents: number): string {
  return Object.is(parseAmountDraft(draft), cents)
    ? draft
    : formatAmountDraft(cents);
}
