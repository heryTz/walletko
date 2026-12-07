import { createId } from "@paralleldrive/cuid2";
import { DrizzleListTopPotsQuery } from "src/server/infrastructure/dashboard/drizzle-list-top-pots.query";
import { createTestDb, type TestDb } from "tests/helpers/db";
import {
  insertExpenseAllocation,
  insertPot,
  insertPotAllocation,
  insertTransaction,
} from "tests/helpers/fixtures";
import { truncateAll } from "tests/helpers/truncate";

describe("DrizzleListTopPotsQuery", () => {
  let db: TestDb;
  let cleanup: () => Promise<void>;
  let query: DrizzleListTopPotsQuery;

  beforeAll(async () => {
    ({ db, cleanup } = await createTestDb(`test_top_pots_${createId()}`));
    query = new DrizzleListTopPotsQuery(db);
  });

  afterAll(async () => {
    await cleanup();
  });

  beforeEach(async () => {
    await truncateAll(db);
  });

  const insertPotWithBalance = async (
    userId: string,
    balance: number,
    overrides: { isDefault?: boolean } = {},
  ) => {
    const pot = await insertPot(db, { userId, overrides });
    const tx = await insertTransaction(db, { userId });
    await insertPotAllocation(db, {
      transactionId: tx.id,
      potId: pot.id,
      amount: balance,
    });
    return pot;
  };

  it("default pot is always returned first regardless of balance", async () => {
    const userId = createId();
    const defaultPot = await insertPotWithBalance(userId, 500, {
      isDefault: true,
    });
    await insertPotWithBalance(userId, 8000);
    await insertPotWithBalance(userId, 6000);

    const results = await query.execute(userId, 10);

    expect(results[0].id).toBe(defaultPot.id);
  });

  it("non-default pots are ordered by balance descending", async () => {
    const userId = createId();
    await insertPotWithBalance(userId, 100, { isDefault: true });
    const mid = await insertPotWithBalance(userId, 5000);
    const high = await insertPotWithBalance(userId, 8000);
    const low = await insertPotWithBalance(userId, 2000);

    const results = await query.execute(userId, 10);

    expect(results.map((r) => r.id).slice(1)).toEqual([
      high.id,
      mid.id,
      low.id,
    ]);
  });

  it("respects the limit parameter", async () => {
    const userId = createId();
    await insertPot(db, { userId });
    await insertPot(db, { userId });
    await insertPot(db, { userId });
    await insertPot(db, { userId });
    await insertPot(db, { userId });

    const results = await query.execute(userId, 4);

    expect(results).toHaveLength(4);
  });

  it("returns all pots when user has fewer than limit", async () => {
    const userId = createId();
    await insertPot(db, { userId });
    await insertPot(db, { userId });

    const results = await query.execute(userId, 4);

    expect(results).toHaveLength(2);
  });

  it("does not return archived pots", async () => {
    const userId = createId();
    const active = await insertPot(db, { userId });
    await insertPot(db, { userId, overrides: { archivedAt: new Date() } });

    const results = await query.execute(userId, 10);

    expect(results).toHaveLength(1);
    expect(results[0].id).toBe(active.id);
  });

  it("does not return another user's pots", async () => {
    const userA = createId();
    const userB = createId();
    await insertPot(db, { userId: userA });

    const results = await query.execute(userB, 10);

    expect(results).toHaveLength(0);
  });

  it("balances are income minus expense", async () => {
    const userId = createId();
    const pot = await insertPot(db, { userId });
    const incomeTx = await insertTransaction(db, { userId });
    const expenseTx = await insertTransaction(db, {
      userId,
      overrides: { type: "expense" },
    });
    await insertPotAllocation(db, {
      transactionId: incomeTx.id,
      potId: pot.id,
      amount: 2000,
    });
    await insertExpenseAllocation(db, {
      transactionId: expenseTx.id,
      potId: pot.id,
      amount: 500,
    });

    const results = await query.execute(userId, 1);

    expect(results[0].balance).toBe(1500);
  });
});
