import { createId } from "@paralleldrive/cuid2";
import { eq } from "drizzle-orm";
import { makeExpense } from "src/server/domain/expense/expense.factory";
import { makeExpenseAllocation } from "src/server/domain/expense/expense-allocation.factory";
import { Datetime } from "src/server/domain/shared/value-object/datetime";
import { Id } from "src/server/domain/shared/value-object/id";
import { Money } from "src/server/domain/shared/value-object/money";
import { Name } from "src/server/domain/shared/value-object/name";
import { makeTag } from "src/server/domain/tag/tag.factory";
import { transactions } from "src/server/infrastructure/db/schema";
import { DrizzleExpenseRepository } from "src/server/infrastructure/expense/drizzle-expense.repository";
import { DrizzleUnitOfWork } from "src/server/infrastructure/shared/drizzle-unit-of-work";
import { createTestDb, type TestDb } from "tests/helpers/db";
import { insertPot } from "tests/helpers/fixtures";
import { truncateAll } from "tests/helpers/truncate";

describe("DrizzleExpenseRepository", () => {
  let db: TestDb;
  let cleanup: () => Promise<void>;

  beforeAll(async () => {
    ({ db, cleanup } = await createTestDb(`test_expense_repo_${createId()}`));
  });

  afterAll(async () => {
    await cleanup();
  });

  beforeEach(async () => {
    await truncateAll(db);
  });

  const makeRepo = () => {
    const uow = new DrizzleUnitOfWork(db);
    return { uow, repo: new DrizzleExpenseRepository(db, uow) };
  };

  const saveExpense = async (userId: string) => {
    const pot = await insertPot(db, { userId });
    const id = Id.generate();
    const expense = makeExpense({
      id,
      name: new Name("Car"),
      amount: new Money(7500),
      userId: new Id(userId),
      createdAt: new Datetime("2026-03-01"),
      tags: [makeTag({ name: "transport", userId })],
      allocations: [
        makeExpenseAllocation({
          expenseId: id,
          potId: new Id(pot.id),
          amount: new Money(7500),
        }),
      ],
    });
    const { uow, repo } = makeRepo();
    await repo.save(expense);
    await uow.commit();
    return { expense, pot };
  };

  it("finds a saved expense with its allocations and tags", async () => {
    const userId = Id.generate().value;
    const { expense, pot } = await saveExpense(userId);

    const found = await makeRepo().repo.findOne(
      expense.data.id,
      new Id(userId),
    );

    expect(found?.data.name.value).toBe("Car");
    expect(found?.data.amount.rawCents).toBe(7500);
    expect(found?.data.userId.value).toBe(userId);
    expect(found?.data.createdAt.value).toEqual(new Date("2026-03-01"));
    expect(
      found?.data.allocations.map((a) => ({
        potId: a.data.potId.value,
        amount: a.data.amount.rawCents,
      })),
    ).toEqual([{ potId: pot.id, amount: 7500 }]);
    expect(found?.data.tags.map((t) => t.data.name.value)).toEqual([
      "transport",
    ]);
  });

  it("writes nothing until the unit of work commits", async () => {
    const userId = Id.generate().value;
    const expense = makeExpense({ userId: new Id(userId) });
    const { repo } = makeRepo();

    await repo.save(expense);

    expect(await repo.findOne(expense.data.id, new Id(userId))).toBeNull();
  });

  it("does not find another user's expense", async () => {
    const { expense } = await saveExpense(Id.generate().value);

    const found = await makeRepo().repo.findOne(expense.data.id, Id.generate());

    expect(found).toBeNull();
  });

  describe("update", () => {
    it("replaces the name, date and tags", async () => {
      const userId = Id.generate().value;
      const { expense } = await saveExpense(userId);
      expense.update({
        name: new Name("Bus"),
        date: new Datetime("2026-04-01"),
        tags: [makeTag({ name: "commute", userId })],
      });

      const { uow, repo } = makeRepo();
      await repo.update(expense);
      await uow.commit();

      const found = await repo.findOne(expense.data.id, new Id(userId));
      expect(found?.data.name.value).toBe("Bus");
      expect(found?.data.createdAt.value).toEqual(new Date("2026-04-01"));
      expect(found?.data.tags.map((t) => t.data.name.value)).toEqual([
        "commute",
      ]);
      expect(found?.data.amount.rawCents).toBe(7500);
    });

    it("removes every tag when updated with none", async () => {
      const userId = Id.generate().value;
      const { expense } = await saveExpense(userId);
      expense.update({
        name: expense.data.name,
        date: expense.data.createdAt,
        tags: [],
      });

      const { uow, repo } = makeRepo();
      await repo.update(expense);
      await uow.commit();

      const found = await repo.findOne(expense.data.id, new Id(userId));
      expect(found?.data.tags).toEqual([]);
    });

    it("leaves another user's expense tags untouched", async () => {
      const userId = Id.generate().value;
      const { expense } = await saveExpense(userId);
      const attackerId = Id.generate();
      const forged = makeExpense({
        id: expense.data.id,
        userId: attackerId,
        tags: [makeTag({ name: "hijacked", userId: attackerId.value })],
      });
      const { uow, repo } = makeRepo();

      await repo.update(forged);
      await uow.commit();

      const found = await repo.findOne(expense.data.id, new Id(userId));
      expect(found?.data.tags.map((t) => t.data.name.value)).toEqual([
        "transport",
      ]);
    });
  });

  describe("markCanceled", () => {
    it("turns the expense into a canceled expense", async () => {
      const userId = Id.generate().value;
      const { expense } = await saveExpense(userId);

      const { uow, repo } = makeRepo();
      await repo.markCanceled(expense.data.id, new Id(userId));
      await uow.commit();

      const [row] = await db
        .select({ type: transactions.type })
        .from(transactions)
        .where(eq(transactions.id, expense.data.id.value));
      expect(row.type).toBe("canceled_expense");
      expect(await repo.findOne(expense.data.id, new Id(userId))).toBeNull();
    });

    it("fails the commit when the expense belongs to another user", async () => {
      const { expense } = await saveExpense(Id.generate().value);

      const { uow, repo } = makeRepo();
      await repo.markCanceled(expense.data.id, Id.generate());

      await expect(uow.commit()).rejects.toThrow(
        "Expense is not active and cannot be cancelled",
      );
    });

    it("fails the commit when the expense is already canceled", async () => {
      const userId = Id.generate().value;
      const { expense } = await saveExpense(userId);
      const first = makeRepo();
      await first.repo.markCanceled(expense.data.id, new Id(userId));
      await first.uow.commit();

      const { uow, repo } = makeRepo();
      await repo.markCanceled(expense.data.id, new Id(userId));

      await expect(uow.commit()).rejects.toThrow(
        "Expense is not active and cannot be cancelled",
      );
    });
  });
});
