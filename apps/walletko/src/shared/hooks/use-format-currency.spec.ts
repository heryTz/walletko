import {
  humanizeFromCent,
  useFormatCurrency,
} from "src/shared/hooks/use-format-currency";

const GROUP = " ";
const BEFORE_SYMBOL = " ";

describe("formatFromCent", () => {
  const { formatFromCent } = useFormatCurrency();

  it("keeps the cent decimals", () => {
    expect(formatFromCent(465_812)).toBe(`4${GROUP}658,12${BEFORE_SYMBOL}Ar`);
  });

  it("pads whole amounts to two decimals", () => {
    expect(formatFromCent(50_000)).toBe(`500,00${BEFORE_SYMBOL}Ar`);
  });

  it("handles zero", () => {
    expect(formatFromCent(0)).toBe(`0,00${BEFORE_SYMBOL}Ar`);
  });

  it("handles negative amounts", () => {
    expect(formatFromCent(-465_812)).toBe(`-4${GROUP}658,12${BEFORE_SYMBOL}Ar`);
  });
});

describe("humanizeFromCent", () => {
  it("formats values under 1 000 Ar as plain", () => {
    expect(humanizeFromCent(50_000)).toBe("500 Ar");
  });

  it("formats values >= 1 000 Ar with K suffix", () => {
    expect(humanizeFromCent(4_500_000)).toBe("45K Ar");
  });

  it("formats values >= 1 000 000 Ar with M suffix", () => {
    expect(humanizeFromCent(124_000_000)).toBe("1.24M Ar");
  });

  it("strips trailing zeros after decimal", () => {
    expect(humanizeFromCent(200_000_000)).toBe("2M Ar");
    expect(humanizeFromCent(150_000_000)).toBe("1.5M Ar");
  });

  it("handles zero", () => {
    expect(humanizeFromCent(0)).toBe("0 Ar");
  });

  it("applies the same suffixes to negative values", () => {
    expect(humanizeFromCent(-4_500_000)).toBe("-45K Ar");
    expect(humanizeFromCent(-124_000_000)).toBe("-1.24M Ar");
    expect(humanizeFromCent(-200_000_000)).toBe("-2M Ar");
  });

  it("formats negative values under 1 000 Ar as plain", () => {
    expect(humanizeFromCent(-50_000)).toBe("-500 Ar");
  });
});
