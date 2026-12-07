// Stripe money system like

import type { Percentage } from "./percentage";

// Cents system allow us to have deterministic amount, without floating issue
export class Money {
  private cents: number;

  constructor(amount: number) {
    if (amount < 0) throw new Error("Money amount cannot be negative");
    this.cents = Math.floor(Number((amount * 100).toPrecision(15)));
  }

  get value() {
    return this.cents / 100;
  }

  get rawCents() {
    return this.cents;
  }

  add(other: Money) {
    return Money.fromCents(this.cents + other.rawCents);
  }

  isLessThan(other: Money) {
    return this.cents < other.rawCents;
  }

  isLessOrEqualThan(other: Money) {
    return this.cents <= other.rawCents;
  }

  substract(other: Money) {
    if (this.isLessThan(other)) throw new Error("Insufficient balance");
    return Money.fromCents(this.cents - other.rawCents);
  }

  percentOf(percentage: Percentage) {
    return Money.fromCents((this.cents * percentage.value) / 100);
  }

  static fromCents(cents: number) {
    if (cents < 0) throw new Error("Money amount cannot be negative");
    const money = new Money(0);
    money.cents = Math.floor(cents);
    return money;
  }
}
