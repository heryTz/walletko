import { Money } from "src/server/domain/shared/value-object/money";
import { Percentage } from "src/server/domain/shared/value-object/percentage";

describe("money", () => {
  it("holds the cents it is given", () => {
    expect(new Money(1033).rawCents).toBe(1033);
    expect(new Money(0).rawCents).toBe(0);
  });

  it.each([-1, 10.5, Number.NaN, Number.MAX_SAFE_INTEGER + 1])(
    "throws when built from %s",
    (cents) => {
      expect(() => new Money(cents)).toThrow(
        "Money must be a non-negative integer number of cents",
      );
    },
  );

  it("add cents", () => {
    const m1 = new Money(10);
    const m2 = new Money(20);
    const total = m1.add(m2);
    expect(total.rawCents).toBe(30);
  });

  it("substract cents", () => {
    const m1 = new Money(30);
    const m2 = new Money(10);
    const total = m1.substract(m2);
    expect(total.rawCents).toBe(20);
  });

  it("throws when substracting more than available", () => {
    const m1 = new Money(10);
    const m2 = new Money(30);
    expect(() => m1.substract(m2)).toThrow("Insufficient balance");
  });

  it("isLessThan returns true when less", () => {
    const m1 = new Money(10);
    const m2 = new Money(30);
    expect(m1.isLessThan(m2)).toBe(true);
  });

  it("isLessThan returns false when greater", () => {
    const m1 = new Money(30);
    const m2 = new Money(10);
    expect(m1.isLessThan(m2)).toBe(false);
  });

  it("isLessThan returns false when equal", () => {
    const m1 = new Money(10);
    const m2 = new Money(10);
    expect(m1.isLessThan(m2)).toBe(false);
  });

  it("percent of", () => {
    const m = new Money(5000).percentOf(new Percentage(25));
    expect(m.rawCents).toBe(1250);
  });

  it("takes a percentage without losing a cent to float error", () => {
    const m = new Money(100).percentOf(new Percentage(29));
    expect(m.rawCents).toBe(29);
  });

  it("rounds a percentage down to the cent", () => {
    const m = new Money(101).percentOf(new Percentage(50));
    expect(m.rawCents).toBe(50);
  });
});
