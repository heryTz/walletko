import { Income } from "src/server/domain/income/income";
import type { Pot } from "src/server/domain/pot-collection/pot";
import { makePot } from "src/server/domain/pot-collection/pot.factory";
import { Datetime } from "src/server/domain/shared/value-object/datetime";
import { Id } from "src/server/domain/shared/value-object/id";
import { Money } from "src/server/domain/shared/value-object/money";
import { Name } from "src/server/domain/shared/value-object/name";
import { Percentage } from "src/server/domain/shared/value-object/percentage";

const userId = Id.generate();

describe("income", () => {
  describe("when the percentages leave rounding cents", () => {
    it("gives the remainder to the default pot", () => {
      const defaultPot = makePot({
        percentage: new Percentage(50),
        isDefault: true,
      });
      const otherPot = makePot({ percentage: new Percentage(50) });

      const income = Income.create({
        name: new Name("name"),
        amount: new Money(10.01),
        tags: [],
        pots: [otherPot, defaultPot],
        userId,
      });

      const amountOf = (pot: Pot) =>
        income.data.allocations.find((a) => a.data.potId.isEqual(pot.data.id))
          ?.data.amount.value;
      expect(amountOf(defaultPot)).toBe(5.01);
      expect(amountOf(otherPot)).toBe(5);
    });
  });

  it("allocations sum exactly to the income amount", () => {
    const pots = [
      makePot({ percentage: new Percentage(33), isDefault: true }),
      makePot({ percentage: new Percentage(33) }),
      makePot({ percentage: new Percentage(34) }),
    ];

    const income = Income.create({
      name: new Name("name"),
      amount: new Money(0.99),
      tags: [],
      pots,
      userId,
    });

    const allocatedCents = income.data.allocations.reduce(
      (acc, cur) => acc + cur.data.amount.rawCents,
      0,
    );
    expect(allocatedCents).toBe(99);
  });

  it("allocations sum exactly to the income amount when cents do not survive a float round trip", () => {
    const pots = [
      makePot({ percentage: new Percentage(29), isDefault: true }),
      makePot({ percentage: new Percentage(71) }),
    ];

    const income = Income.create({
      name: new Name("name"),
      amount: new Money(1),
      tags: [],
      pots,
      userId,
    });

    const allocatedCents = income.data.allocations.reduce(
      (acc, cur) => acc + cur.data.amount.rawCents,
      0,
    );
    expect(allocatedCents).toBe(100);
  });

  it("throws when no default pot is provided", () => {
    expect(() =>
      Income.create({
        name: new Name("name"),
        amount: new Money(10),
        pots: [makePot({ percentage: new Percentage(100) })],
        tags: [],
        userId,
      }),
    ).toThrow("No default pot provided");
  });

  it("uses provided createdAt when given", () => {
    const customDate = new Date("2025-01-15");
    const income = Income.create({
      name: new Name("Salary"),
      amount: new Money(1000),
      tags: [],
      pots: [makePot({ percentage: new Percentage(100), isDefault: true })],
      userId,
      createdAt: new Datetime(customDate),
    });
    expect(income.data.createdAt.value).toEqual(customDate);
  });

  it("update changes name, date, and tags", () => {
    const pots = [
      makePot({ percentage: new Percentage(100), isDefault: true }),
    ];
    const income = Income.create({
      name: new Name("Old Name"),
      amount: new Money(500),
      tags: [],
      pots,
      userId,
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
    const pots = [
      makePot({ percentage: new Percentage(100), isDefault: true }),
    ];
    const income = Income.create({
      name: new Name("Salary"),
      amount: new Money(500),
      tags: [],
      pots,
      userId,
    });

    income.update({
      name: new Name("Updated"),
      date: Datetime.now(),
      tags: [],
    });

    expect(income.data.amount.value).toBe(500);
    expect(income.data.allocations.length).toBe(1);
    expect(income.data.allocations[0].data.amount.value).toBe(500);
  });
});
