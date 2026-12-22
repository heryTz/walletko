import { Expense } from "src/server/domain/expense/expense";
import {
  makePot,
  makePotSnapshot,
} from "src/server/domain/pot-collection/pot.factory";
import { Id } from "src/server/domain/shared/value-object/id";
import { Money } from "src/server/domain/shared/value-object/money";
import { Name } from "src/server/domain/shared/value-object/name";

const userId = Id.generate();

describe("expense", () => {
  it("throws when empty pots provided", () => {
    const selectedPot = makePot({});
    expect(() =>
      Expense.create({
        name: new Name("Expense"),
        selectedPots: [{ id: selectedPot.data.id, amount: new Money(1000) }],
        pots: [],
        tags: [],
        userId,
      }),
    ).toThrow();
  });

  it("throws when empty selected pots provided", () => {
    const potaSnapshot = makePotSnapshot({});
    expect(() =>
      Expense.create({
        name: new Name("Expense"),
        selectedPots: [],
        pots: [potaSnapshot],
        tags: [],
        userId,
      }),
    ).toThrow();
  });

  it("throws when a selected pot does not exist", () => {
    const potSnapshot = makePotSnapshot({});
    expect(() =>
      Expense.create({
        name: new Name("Expense"),
        selectedPots: [{ id: Id.generate(), amount: new Money(1000) }],
        pots: [potSnapshot],
        tags: [],
        userId,
      }),
    ).toThrow();
  });

  it("throws when a selected pot has insufficient balance", () => {
    const potSnapshot = makePotSnapshot({ balance: new Money(10000) });
    expect(() =>
      Expense.create({
        name: new Name("Expense"),
        selectedPots: [
          { id: potSnapshot.data.pot.data.id, amount: new Money(10100) },
        ],
        pots: [potSnapshot],
        tags: [],
        userId,
      }),
    ).toThrow();
  });

  it("allows spending the exact pot balance", () => {
    const potSnapshot = makePotSnapshot({ balance: new Money(10000) });
    const expense = Expense.create({
      name: new Name("Expense"),
      selectedPots: [
        { id: potSnapshot.data.pot.data.id, amount: new Money(10000) },
      ],
      pots: [potSnapshot],
      tags: [],
      userId,
    });
    expect(expense.data.amount.rawCents).toBe(10000);
    expect(expense.data.allocations[0].data.amount.rawCents).toBe(10000);
  });

  it("adds up the selected pots to the cent", () => {
    const snapshots = [makePotSnapshot({}), makePotSnapshot({})];
    const expense = Expense.create({
      name: new Name("Expense"),
      selectedPots: [
        { id: snapshots[0].data.pot.data.id, amount: new Money(29) },
        { id: snapshots[1].data.pot.data.id, amount: new Money(113) },
      ],
      pots: snapshots,
      tags: [],
      userId,
    });
    expect(expense.data.amount.rawCents).toBe(142);
  });
});
