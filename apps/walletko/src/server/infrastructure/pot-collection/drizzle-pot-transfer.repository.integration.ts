import { createId } from "@paralleldrive/cuid2";
import { eq } from "drizzle-orm";
import { makePot } from "src/server/domain/pot-collection/pot.factory";
import { PotTransfer } from "src/server/domain/pot-collection/pot-transfer";
import { Datetime } from "src/server/domain/shared/value-object/datetime";
import { Id } from "src/server/domain/shared/value-object/id";
import { Money } from "src/server/domain/shared/value-object/money";
import { Name } from "src/server/domain/shared/value-object/name";
import { transactions } from "src/server/infrastructure/db/schema";
import { DrizzlePotRepository } from "src/server/infrastructure/pot-collection/drizzle-pot.repository";
import { DrizzlePotTransferRepository } from "src/server/infrastructure/pot-collection/drizzle-pot-transfer.repository";
import { DrizzleUnitOfWork } from "src/server/infrastructure/shared/drizzle-unit-of-work";
import { createTestDb, type TestDb } from "tests/helpers/db";
import { insertPotAllocation, insertTransaction } from "tests/helpers/fixtures";
import { truncateAll } from "tests/helpers/truncate";

describe("DrizzlePotTransferRepository", () => {
  let db: TestDb;
  let cleanup: () => Promise<void>;

  beforeAll(async () => {
    ({ db, cleanup } = await createTestDb(`test_pot_transfer_${createId()}`));
  });

  afterAll(async () => {
    await cleanup();
  });

  beforeEach(async () => {
    await truncateAll(db);
  });

  const setup = async () => {
    const userId = Id.generate();
    const from = makePot({ userId });
    const to = makePot({ userId });
    const uow = new DrizzleUnitOfWork(db);
    const potRepo = new DrizzlePotRepository(db, uow);
    await potRepo.save(from);
    await potRepo.save(to);
    await uow.commit();
    const transfer = new PotTransfer({
      id: Id.generate(),
      name: new Name("Savings → Travel"),
      amount: Money.fromCents(2500),
      userId,
      fromPotId: from.data.id,
      targets: [{ potId: to.data.id, amount: Money.fromCents(2500) }],
      createdAt: new Datetime("2026-03-01T10:00:00Z"),
    });
    return {
      userId,
      from,
      to,
      transfer,
      uow,
      potRepo,
      repo: new DrizzlePotTransferRepository(uow),
    };
  };

  it("stores the transfer as a transfer transaction", async () => {
    const { userId, transfer, uow, repo } = await setup();

    await repo.save(transfer);
    await uow.commit();

    const [row] = await db
      .select()
      .from(transactions)
      .where(eq(transactions.id, transfer.data.id.value));
    expect(row).toMatchObject({
      type: "transfer",
      name: "Savings → Travel",
      amount: 2500,
      userId: userId.value,
      createdAt: new Date("2026-03-01T10:00:00Z"),
    });
  });

  it("moves the amount from the source pot to the target pot", async () => {
    const { userId, from, to, transfer, uow, potRepo, repo } = await setup();
    const income = await insertTransaction(db, {
      userId: userId.value,
      overrides: { type: "income", amount: 10000 },
    });
    await insertPotAllocation(db, {
      transactionId: income.id,
      potId: from.data.id.value,
      amount: 10000,
    });

    await repo.save(transfer);
    await uow.commit();

    const snapshots = await potRepo.findSnapshot(userId);
    const balances = Object.fromEntries(
      snapshots.map((s) => [s.data.pot.data.id.value, s.data.balance.rawCents]),
    );
    expect(balances).toEqual({
      [from.data.id.value]: 7500,
      [to.data.id.value]: 2500,
    });
  });

  it("writes nothing until the unit of work commits", async () => {
    const { transfer, repo } = await setup();

    await repo.save(transfer);

    const rows = await db
      .select()
      .from(transactions)
      .where(eq(transactions.id, transfer.data.id.value));
    expect(rows).toHaveLength(0);
  });
});
