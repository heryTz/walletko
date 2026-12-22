import { makeAllocationPipe } from "src/server/domain/allocation-rule/allocation-rule.factory";
import { Income } from "src/server/domain/income/income";
import type { Pot } from "src/server/domain/pot-collection/pot";
import { makePot } from "src/server/domain/pot-collection/pot.factory";
import { Datetime } from "src/server/domain/shared/value-object/datetime";
import { Id } from "src/server/domain/shared/value-object/id";
import { Money } from "src/server/domain/shared/value-object/money";
import { Name } from "src/server/domain/shared/value-object/name";
import type { Tag } from "src/server/domain/tag/tag";
import { makeTag } from "src/server/domain/tag/tag.factory";

const userId = Id.generate();

const receive = (params: {
  amount: number;
  pots: Pot[];
  rules?: Parameters<typeof makeAllocationPipe>[0];
  name?: string;
  tags?: Tag[];
}) =>
  Income.create({
    name: new Name(params.name ?? "name"),
    amount: new Money(params.amount),
    tags: params.tags ?? [],
    pots: params.pots,
    pipe: makeAllocationPipe(params.rules ?? []),
    userId,
  });

const amountOf = (income: Income, pot: Pot) =>
  income.data.allocations.find((a) => a.data.potId.isEqual(pot.data.id))?.data
    .amount.rawCents;

describe("income", () => {
  describe("when there are no allocation rules", () => {
    it("gives the whole amount to the default pot", () => {
      const defaultPot = makePot({ isDefault: true });

      const income = receive({ amount: 10000, pots: [defaultPot] });

      expect(income.data.allocations).toHaveLength(1);
      expect(amountOf(income, defaultPot)).toBe(10000);
    });
  });

  describe("with a percentage rule", () => {
    it("pours each percentage of the amount and gives what passes on to the default pot", () => {
      const defaultPot = makePot({ isDefault: true });
      const savings = makePot({});
      const travel = makePot({});

      const income = receive({
        amount: 10000,
        pots: [defaultPot, savings, travel],
        rules: [
          {
            kind: "percentage",
            pours: [
              [savings, 50],
              [travel, 30],
            ],
          },
        ],
      });

      expect(amountOf(income, savings)).toBe(5000);
      expect(amountOf(income, travel)).toBe(3000);
      expect(amountOf(income, defaultPot)).toBe(2000);
    });

    it("gives the rounding cents to the default pot", () => {
      const defaultPot = makePot({ isDefault: true });
      const otherPot = makePot({});

      const income = receive({
        amount: 1001,
        pots: [defaultPot, otherPot],
        rules: [{ kind: "percentage", pours: [[otherPot, 50]] }],
      });

      expect(amountOf(income, otherPot)).toBe(500);
      expect(amountOf(income, defaultPot)).toBe(501);
    });
  });

  describe("with a fixed rule", () => {
    it("fills the pours in order, each capped by what is left", () => {
      const defaultPot = makePot({ isDefault: true });
      const rent = makePot({});
      const savings = makePot({});

      const income = receive({
        amount: 25000,
        pots: [defaultPot, rent, savings],
        rules: [
          {
            kind: "fixed",
            pours: [
              [rent, 20000],
              [savings, 10000],
            ],
          },
        ],
      });

      expect(amountOf(income, rent)).toBe(20000);
      expect(amountOf(income, savings)).toBe(5000);
      expect(amountOf(income, defaultPot)).toBe(0);
    });
  });

  describe("with several rules", () => {
    it("runs each rule on what the previous ones left", () => {
      const defaultPot = makePot({ isDefault: true });
      const rent = makePot({});
      const savings = makePot({});

      const income = receive({
        amount: 100000,
        pots: [defaultPot, rent, savings],
        rules: [
          { kind: "fixed", pours: [[rent, 60000]] },
          { kind: "percentage", pours: [[savings, 50]] },
        ],
      });

      expect(amountOf(income, rent)).toBe(60000);
      expect(amountOf(income, savings)).toBe(20000);
      expect(amountOf(income, defaultPot)).toBe(20000);
    });

    it("merges what several rules pour into the same pot into one allocation", () => {
      const defaultPot = makePot({ isDefault: true });
      const savings = makePot({});

      const income = receive({
        amount: 10000,
        pots: [defaultPot, savings],
        rules: [
          { kind: "fixed", pours: [[savings, 1000]] },
          { kind: "percentage", pours: [[savings, 50]] },
        ],
      });

      expect(
        income.data.allocations.filter((a) =>
          a.data.potId.isEqual(savings.data.id),
        ),
      ).toHaveLength(1);
      expect(amountOf(income, savings)).toBe(5500);
      expect(amountOf(income, defaultPot)).toBe(4500);
    });
  });

  describe("with rule criteria", () => {
    it("skips the rules the income does not match, passing everything on", () => {
      const defaultPot = makePot({ isDefault: true });
      const rent = makePot({});
      const savings = makePot({});
      const bonus = makeTag({ name: "bonus" });

      const income = receive({
        amount: 100000,
        name: "Salaire de mars",
        pots: [defaultPot, rent, savings],
        rules: [
          {
            kind: "fixed",
            pours: [[rent, 60000]],
            criteria: { nameContains: "SALAIRE" },
          },
          {
            kind: "percentage",
            pours: [[savings, 50]],
            criteria: { tags: [bonus] },
          },
        ],
      });

      expect(amountOf(income, rent)).toBe(60000);
      expect(amountOf(income, savings)).toBeUndefined();
      expect(amountOf(income, defaultPot)).toBe(40000);
    });

    it("applies a rule when the income has any of its tags", () => {
      const defaultPot = makePot({ isDefault: true });
      const savings = makePot({});
      const bonus = makeTag({ name: "bonus" });

      const income = receive({
        amount: 10000,
        tags: [makeTag({ name: "other" }), bonus],
        pots: [defaultPot, savings],
        rules: [
          {
            kind: "percentage",
            pours: [[savings, 50]],
            criteria: { tags: [bonus] },
          },
        ],
      });

      expect(amountOf(income, savings)).toBe(5000);
    });
  });

  it("does not allocate to a pot that receives nothing", () => {
    const defaultPot = makePot({ isDefault: true });
    const savings = makePot({});

    const income = receive({
      amount: 10000,
      pots: [defaultPot, savings],
      rules: [{ kind: "percentage", pours: [[savings, 0]] }],
    });

    expect(amountOf(income, savings)).toBeUndefined();
  });

  it("allocations sum exactly to the income amount", () => {
    const defaultPot = makePot({ isDefault: true });
    const a = makePot({});
    const b = makePot({});

    const income = receive({
      amount: 99,
      pots: [defaultPot, a, b],
      rules: [
        {
          kind: "percentage",
          pours: [
            [a, 33],
            [b, 34],
          ],
        },
      ],
    });

    const allocatedCents = income.data.allocations.reduce(
      (acc, cur) => acc + cur.data.amount.rawCents,
      0,
    );
    expect(allocatedCents).toBe(99);
  });

  it("throws when no default pot is provided", () => {
    expect(() => receive({ amount: 1000, pots: [makePot({})] })).toThrow(
      "No default pot provided",
    );
  });

  it("uses provided createdAt when given", () => {
    const customDate = new Date("2025-01-15");
    const income = Income.create({
      name: new Name("Salary"),
      amount: new Money(100000),
      tags: [],
      pots: [makePot({ isDefault: true })],
      pipe: makeAllocationPipe([]),
      userId,
      createdAt: new Datetime(customDate),
    });
    expect(income.data.createdAt.value).toEqual(customDate);
  });

  it("update changes name, date, and tags", () => {
    const income = receive({
      amount: 50000,
      pots: [makePot({ isDefault: true })],
    });

    const newDate = new Date("2025-03-01");
    income.update({
      name: new Name("New Name"),
      date: new Datetime(newDate),
      tags: [],
    });

    expect(income.data.name.value).toBe("New Name");
    expect(income.data.createdAt.value).toEqual(newDate);
    expect(income.data.updatedAt).not.toBeNull();
  });

  it("update does not change amount or allocations", () => {
    const income = receive({
      amount: 50000,
      pots: [makePot({ isDefault: true })],
    });

    income.update({
      name: new Name("Updated"),
      date: Datetime.now(),
      tags: [],
    });

    expect(income.data.amount.rawCents).toBe(50000);
    expect(income.data.allocations.length).toBe(1);
    expect(income.data.allocations[0].data.amount.rawCents).toBe(50000);
  });
});
