// Stripe money system like

import type { Percentage } from "./percentage";

// Cents system allow us to have deterministic amount, without floating issue
export class Money {
  constructor(readonly cents: number) {
    if (!Number.isSafeInteger(cents) || cents < 0) {
      throw new Error("Money must be a non-negative integer number of cents");
    }
  }

  add(other: Money) {
    return new Money(this.cents + other.cents);
  }

  isLessThan(other: Money) {
    return this.cents < other.cents;
  }

  isLessOrEqualThan(other: Money) {
    return this.cents <= other.cents;
  }

  substract(other: Money) {
    if (this.isLessThan(other)) throw new Error("Insufficient balance");
    return new Money(this.cents - other.cents);
  }

  percentOf(percentage: Percentage) {
    return new Money(Math.floor((this.cents * percentage.value) / 100));
  }
}
