import {
  formatAmountDraft,
  parseAmountDraft,
  syncAmountDraft,
} from "src/shared/lib/amount-draft";

describe("formatAmountDraft", () => {
  it("renders an empty draft for the zero placeholder", () => {
    expect(formatAmountDraft(0)).toBe("");
  });

  it("renders an empty draft for an invalid amount", () => {
    expect(formatAmountDraft(Number.NaN)).toBe("");
  });

  it("renders cents as the decimal amount", () => {
    expect(formatAmountDraft(200)).toBe("2");
    expect(formatAmountDraft(250)).toBe("2.5");
    expect(formatAmountDraft(29)).toBe("0.29");
  });
});

describe("parseAmountDraft", () => {
  it("treats an empty draft as zero", () => {
    expect(parseAmountDraft("")).toBe(0);
  });

  it.each([
    ["2", 200],
    ["2.0", 200],
    ["2.5", 250],
    ["2.", 200],
    [".5", 50],
    ["0.29", 29],
    ["1.13", 113],
    ["19.99", 1999],
    ["34000000", 3400000000],
  ])("parses %s into cents", (draft, cents) => {
    expect(parseAmountDraft(draft)).toBe(cents);
  });

  it.each(["1.999", "1.000", "-5", "1e3", "abc", "99999999999999999"])(
    "rejects %s",
    (draft) => {
      expect(parseAmountDraft(draft)).toBeNaN();
    },
  );

  it("reads back every amount it formats", () => {
    for (let cents = 0; cents < 100_000; cents++) {
      if (parseAmountDraft(formatAmountDraft(cents)) !== cents) {
        throw new Error(`${cents} does not survive the round trip`);
      }
    }
  });
});

describe("syncAmountDraft", () => {
  it("keeps a trailing zero the draft already spells out", () => {
    expect(syncAmountDraft("2.0", 200)).toBe("2.0");
    expect(syncAmountDraft("2.00", 200)).toBe("2.00");
  });

  it("keeps a leading zero the draft already spells out", () => {
    expect(syncAmountDraft("0", 0)).toBe("0");
  });

  it("keeps drafts whose value already matches", () => {
    expect(syncAmountDraft("2.5", 250)).toBe("2.5");
    expect(syncAmountDraft("", 0)).toBe("");
  });

  it("keeps an invalid draft so it can be corrected", () => {
    expect(syncAmountDraft("1.999", Number.NaN)).toBe("1.999");
  });

  it("adopts the value when the draft spells out a different number", () => {
    expect(syncAmountDraft("2.00", 500)).toBe("5");
    expect(syncAmountDraft("2.5", 0)).toBe("");
  });
});
