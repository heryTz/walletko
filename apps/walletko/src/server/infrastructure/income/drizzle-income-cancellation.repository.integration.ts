import { createId } from "@paralleldrive/cuid2";
import { eq } from "drizzle-orm";
import { IncomeCancellation } from "src/server/domain/income/income-cancellation";
import { Datetime } from "src/server/domain/shared/value-object/datetime";
import { Id } from "src/server/domain/shared/value-object/id";
import { Money } from "src/server/domain/shared/value-object/money";
import { Name } from "src/server/domain/shared/value-object/name";
import {
  expenseAllocations,
  transactions,
} from "src/server/infrastructure/db/schema";
import { DrizzleIncomeCancellationRepository } from "src/server/infrastructure/income/drizzle-income-cancellation.repository";
import { DrizzleUnitOfWork } from "src/server/infrastructure/shared/drizzle-unit-of-work";
import { createTestDb, type TestDb } from "tests/helpers/db";
import { insertPot, insertTransaction } from "tests/helpers/fixtures";
import { truncateAll } from "tests/helpers/truncate";

describe("DrizzleIncomeCancellationRepository", () => {
  let db: TestDb;
  let cleanup: () => Promise<void>;

  beforeAll(async () => {
    ({ db, cleanup } = await createTestDb(
      `test_income_cancel_repo_${createId()}`,
    ));
  });

  afterAll(async () => {
    await cleanup();
  });

  beforeEach(async () => {
    await truncateAll(db);
  });

  const makeCancellation = (
    override: Partial<ConstructorParameters<typeof IncomeCancellation>[0]>,
  ) =>
    new IncomeCancellation({
      id: Id.generate(),
      cancelsTransactionId: Id.generate(),
      name: new Name("Cancellation: Salary"),
      amount: new Money(7500),
      userId: Id.generate(),
      lines: [],
      createdAt: new Datetime("2026-03-02T00:00:00.000Z"),
      ...override,
    });

  const save = async (cancellation: IncomeCancellation) => {
    const uow = new DrizzleUnitOfWork(db);
    await new DrizzleIncomeCancellationRepository(uow).save(cancellation);
    await uow.commit();
  };

  it("records the cancellation as an income_cancellation transaction", async () => {
    const userId = Id.generate().value;
    const income = await insertTransaction(db, { userId });
    const cancellation = makeCancellation({
      cancelsTransactionId: new Id(income.id),
      userId: new Id(userId),
    });

    await save(cancellation);

    const [row] = await db
      .select()
      .from(transactions)
      .where(eq(transactions.id, cancellation.data.id.value));
    expect(row).toMatchObject({
      type: "income_cancellation",
      name: "Cancellation: Salary",
      amount: 7500,
      userId,
      cancelsTransactionId: income.id,
      createdAt: new Date("2026-03-02T00:00:00.000Z"),
    });
  });

  it("records one take-back allocation per line", async () => {
    const userId = Id.generate().value;
    const potA = await insertPot(db, { userId });
    const potB = await insertPot(db, { userId });
    const cancellation = makeCancellation({
      userId: new Id(userId),
      lines: [
        { potId: new Id(potA.id), amount: new Money(5000) },
        { potId: new Id(potB.id), amount: new Money(2500) },
      ],
    });

    await save(cancellation);

    const rows = await db
      .select({
        potId: expenseAllocations.potId,
        amount: expenseAllocations.amount,
      })
      .from(expenseAllocations)
      .where(eq(expenseAllocations.transactionId, cancellation.data.id.value));
    expect(rows.sort((a, b) => a.potId.localeCompare(b.potId))).toEqual(
      [
        { potId: potA.id, amount: 5000 },
        { potId: potB.id, amount: 2500 },
      ].sort((a, b) => a.potId.localeCompare(b.potId)),
    );
  });

  it("records no allocations when there are no lines", async () => {
    const cancellation = makeCancellation({});

    await save(cancellation);

    const rows = await db
      .select()
      .from(expenseAllocations)
      .where(eq(expenseAllocations.transactionId, cancellation.data.id.value));
    expect(rows).toEqual([]);
  });
});
