import { createId } from "@paralleldrive/cuid2";
import { eq } from "drizzle-orm";
import { ExpenseCancellation } from "src/server/domain/expense/expense-cancellation";
import { Datetime } from "src/server/domain/shared/value-object/datetime";
import { Id } from "src/server/domain/shared/value-object/id";
import { Money } from "src/server/domain/shared/value-object/money";
import { Name } from "src/server/domain/shared/value-object/name";
import {
  potAllocations,
  transactions,
} from "src/server/infrastructure/db/schema";
import { DrizzleExpenseCancellationRepository } from "src/server/infrastructure/expense/drizzle-expense-cancellation.repository";
import { DrizzleUnitOfWork } from "src/server/infrastructure/shared/drizzle-unit-of-work";
import { createTestDb, type TestDb } from "tests/helpers/db";
import { insertPot, insertTransaction } from "tests/helpers/fixtures";
import { truncateAll } from "tests/helpers/truncate";

describe("DrizzleExpenseCancellationRepository", () => {
  let db: TestDb;
  let cleanup: () => Promise<void>;

  beforeAll(async () => {
    ({ db, cleanup } = await createTestDb(
      `test_expense_cancellation_repo_${createId()}`,
    ));
  });

  afterAll(async () => {
    await cleanup();
  });

  beforeEach(async () => {
    await truncateAll(db);
  });

  it("stores the cancellation as a transaction with one allocation per line", async () => {
    const userId = Id.generate().value;
    const potA = await insertPot(db, { userId });
    const potB = await insertPot(db, { userId });
    const expense = await insertTransaction(db, {
      userId,
      overrides: { type: "canceled_expense", amount: 7500 },
    });
    const cancellation = new ExpenseCancellation({
      id: Id.generate(),
      cancelsTransactionId: new Id(expense.id),
      name: new Name("Cancellation: Car"),
      amount: new Money(7500),
      userId: new Id(userId),
      lines: [
        { potId: new Id(potA.id), amount: new Money(5000) },
        { potId: new Id(potB.id), amount: new Money(2500) },
      ],
      createdAt: new Datetime("2026-03-02"),
    });
    const uow = new DrizzleUnitOfWork(db);
    const repo = new DrizzleExpenseCancellationRepository(uow);

    await repo.save(cancellation);
    await uow.commit();

    const [row] = await db
      .select()
      .from(transactions)
      .where(eq(transactions.id, cancellation.data.id.value));
    expect(row).toMatchObject({
      type: "expense_cancellation",
      name: "Cancellation: Car",
      amount: 7500,
      userId,
      cancelsTransactionId: expense.id,
      createdAt: new Date("2026-03-02"),
    });
    const lines = await db
      .select({ potId: potAllocations.potId, amount: potAllocations.amount })
      .from(potAllocations)
      .where(eq(potAllocations.transactionId, cancellation.data.id.value));
    expect(lines).toEqual(
      expect.arrayContaining([
        { potId: potA.id, amount: 5000 },
        { potId: potB.id, amount: 2500 },
      ]),
    );
    expect(lines).toHaveLength(2);
  });

  it("writes nothing until the unit of work commits", async () => {
    const userId = Id.generate().value;
    const expense = await insertTransaction(db, { userId });
    const cancellation = new ExpenseCancellation({
      id: Id.generate(),
      cancelsTransactionId: new Id(expense.id),
      name: new Name("Cancellation: Car"),
      amount: new Money(1000),
      userId: new Id(userId),
      lines: [],
      createdAt: Datetime.now(),
    });
    const repo = new DrizzleExpenseCancellationRepository(
      new DrizzleUnitOfWork(db),
    );

    await repo.save(cancellation);

    const rows = await db
      .select()
      .from(transactions)
      .where(eq(transactions.id, cancellation.data.id.value));
    expect(rows).toEqual([]);
  });
});
