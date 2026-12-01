import { redistributeExcludingLocked } from "./allocation-sliders";

const pots = (...percentages: number[]) =>
  percentages.map((percentage, i) => ({
    id: String(i),
    name: `Pot ${i}`,
    percentage,
  }));

const percentagesOf = (result: { percentage: number }[]) =>
  result.map((p) => p.percentage);

describe("redistributeExcludingLocked", () => {
  it("lets a pot go down to 0 and gives its share to the others", () => {
    const result = redistributeExcludingLocked(pots(50, 50), "1", 0, new Set());
    expect(percentagesOf(result)).toEqual([100, 0]);
  });

  it("lets a pot go up to 100 and drains every other pot to 0", () => {
    const result = redistributeExcludingLocked(
      pots(40, 30, 30),
      "0",
      100,
      new Set(),
    );
    expect(percentagesOf(result)).toEqual([100, 0, 0]);
  });

  it("redistributes proportionally to the other pots", () => {
    const result = redistributeExcludingLocked(
      pots(20, 60, 20),
      "0",
      60,
      new Set(),
    );
    expect(percentagesOf(result)).toEqual([60, 30, 10]);
  });

  it("spreads evenly when every other pot is at 0", () => {
    const result = redistributeExcludingLocked(
      pots(100, 0, 0),
      "0",
      0,
      new Set(),
    );
    expect(percentagesOf(result)).toEqual([0, 50, 50]);
  });

  it("never produces a negative share when rounding", () => {
    const result = redistributeExcludingLocked(
      pots(97, 1, 1, 1, 0),
      "0",
      96,
      new Set(),
    );
    expect(result.every((p) => p.percentage >= 0)).toBe(true);
    expect(percentagesOf(result).reduce((s, v) => s + v, 0)).toBe(100);
  });

  it("keeps locked pots untouched and caps the change to what is left", () => {
    const result = redistributeExcludingLocked(
      pots(30, 40, 30),
      "0",
      100,
      new Set(["1"]),
    );
    expect(percentagesOf(result)).toEqual([60, 40, 0]);
  });

  it("does not change anything when every other pot is locked", () => {
    const result = redistributeExcludingLocked(
      pots(30, 70),
      "0",
      0,
      new Set(["1"]),
    );
    expect(percentagesOf(result)).toEqual([30, 70]);
  });
});
