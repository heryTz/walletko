import { createId } from "@paralleldrive/cuid2";
import { makePot } from "src/server/domain/pot-collection/pot.factory";
import { Color } from "src/server/domain/shared/value-object/color";
import { Datetime } from "src/server/domain/shared/value-object/datetime";
import { Id } from "src/server/domain/shared/value-object/id";
import { Name } from "src/server/domain/shared/value-object/name";
import { Percentage } from "src/server/domain/shared/value-object/percentage";
import { DrizzlePotRepository } from "src/server/infrastructure/pot-collection/drizzle-pot.repository";
import { DrizzleUnitOfWork } from "src/server/infrastructure/shared/drizzle-unit-of-work";
import { createTestDb, type TestDb } from "tests/helpers/db";
import {
  insertExpenseAllocation,
  insertPotAllocation,
  insertTransaction,
} from "tests/helpers/fixtures";
import { truncateAll } from "tests/helpers/truncate";

describe("DrizzlePotRepository", () => {
  let db: TestDb;
  let cleanup: () => Promise<void>;

  beforeAll(async () => {
    ({ db, cleanup } = await createTestDb(`test_pot_repo_${createId()}`));
  });

  afterAll(async () => {
    await cleanup();
  });

  beforeEach(async () => {
    await truncateAll(db);
  });

  const makeRepo = () => {
    const uow = new DrizzleUnitOfWork(db);
    return { uow, repo: new DrizzlePotRepository(db, uow) };
  };

  it("persists a saved pot once the unit of work commits", async () => {
    const userId = Id.generate();
    const pot = makePot({
      name: new Name("Savings"),
      percentage: new Percentage(30),
      color: new Color("#ff0000"),
      isDefault: true,
      userId,
      createdAt: new Datetime("2026-03-01T10:00:00Z"),
    });
    const { uow, repo } = makeRepo();

    await repo.save(pot);
    expect(await repo.findAll(userId)).toHaveLength(0);
    await uow.commit();

    const [found] = await repo.findAll(userId);
    expect(found.data.id.value).toBe(pot.data.id.value);
    expect(found.data.name.value).toBe("Savings");
    expect(found.data.percentage.value).toBe(30);
    expect(found.data.color.value).toBe("#ff0000");
    expect(found.data.isDefault).toBe(true);
    expect(found.data.userId.value).toBe(userId.value);
    expect(found.data.createdAt.value).toEqual(
      new Date("2026-03-01T10:00:00Z"),
    );
    expect(found.data.updatedAt).toBeNull();
    expect(found.data.archivedAt).toBeNull();
  });

  it("updates name, percentage and color when saving an existing pot", async () => {
    const userId = Id.generate();
    const pot = makePot({ userId, percentage: new Percentage(30) });
    const { uow, repo } = makeRepo();
    await repo.save(pot);
    await uow.commit();

    pot.changeName(new Name("Renamed"));
    pot.changeColor(new Color("#00ff00"));
    pot.adjustPercentage(new Percentage(45));
    await repo.save(pot);
    await uow.commit();

    const [found] = await repo.findAll(userId);
    expect(found.data.name.value).toBe("Renamed");
    expect(found.data.color.value).toBe("#00ff00");
    expect(found.data.percentage.value).toBe(45);
    expect(found.data.updatedAt).not.toBeNull();
  });

  it("keeps isDefault as first written when saving an existing pot", async () => {
    const userId = Id.generate();
    const pot = makePot({ userId, isDefault: false });
    const { uow, repo } = makeRepo();
    await repo.save(pot);
    await uow.commit();

    await repo.save(makePot({ ...pot.data, isDefault: true }));
    await uow.commit();

    const [found] = await repo.findAll(userId);
    expect(found.data.isDefault).toBe(false);
  });

  describe("findAll", () => {
    it("returns only the user's active pots", async () => {
      const userId = Id.generate();
      const active = makePot({ userId });
      const archived = makePot({ userId });
      archived.archive();
      const { uow, repo } = makeRepo();
      await repo.save(active);
      await repo.save(archived);
      await repo.save(makePot({ userId: Id.generate() }));
      await uow.commit();

      const found = await repo.findAll(userId);

      expect(found.map((p) => p.data.id.value)).toEqual([active.data.id.value]);
    });
  });

  describe("findAllWithArchived", () => {
    it("returns the user's active and archived pots", async () => {
      const userId = Id.generate();
      const active = makePot({ userId });
      const archived = makePot({ userId });
      archived.archive();
      const { uow, repo } = makeRepo();
      await repo.save(active);
      await repo.save(archived);
      await repo.save(makePot({ userId: Id.generate() }));
      await uow.commit();

      const found = await repo.findAllWithArchived(userId);

      expect(found.map((p) => p.data.id.value).sort()).toEqual(
        [active.data.id.value, archived.data.id.value].sort(),
      );
      const foundArchived = found.find((p) =>
        p.data.id.isEqual(archived.data.id),
      );
      expect(foundArchived?.data.archivedAt).not.toBeNull();
    });
  });

  describe("findSnapshot", () => {
    it("computes each pot's balance as its allocations minus its expenses", async () => {
      const userId = Id.generate();
      const pot = makePot({ userId });
      const other = makePot({ userId });
      const { uow, repo } = makeRepo();
      await repo.save(pot);
      await repo.save(other);
      await uow.commit();
      const income = await insertTransaction(db, {
        userId: userId.value,
        overrides: { type: "income", amount: 15000 },
      });
      const expense = await insertTransaction(db, {
        userId: userId.value,
        overrides: { type: "expense", amount: 4000 },
      });
      await insertPotAllocation(db, {
        transactionId: income.id,
        potId: pot.data.id.value,
        amount: 10000,
      });
      await insertPotAllocation(db, {
        transactionId: income.id,
        potId: other.data.id.value,
        amount: 5000,
      });
      await insertExpenseAllocation(db, {
        transactionId: expense.id,
        potId: pot.data.id.value,
        amount: 4000,
      });

      const snapshots = await repo.findSnapshot(userId);

      const balances = Object.fromEntries(
        snapshots.map((s) => [
          s.data.pot.data.id.value,
          s.data.balance.rawCents,
        ]),
      );
      expect(balances).toEqual({
        [pot.data.id.value]: 6000,
        [other.data.id.value]: 5000,
      });
    });

    it("gives a zero balance to a pot without allocations", async () => {
      const userId = Id.generate();
      const pot = makePot({ userId, name: new Name("Empty") });
      const { uow, repo } = makeRepo();
      await repo.save(pot);
      await uow.commit();

      const [snapshot] = await repo.findSnapshot(userId);

      expect(snapshot.data.pot.data.name.value).toBe("Empty");
      expect(snapshot.data.balance.rawCents).toBe(0);
    });

    it("excludes archived pots and other users' pots", async () => {
      const userId = Id.generate();
      const active = makePot({ userId });
      const archived = makePot({ userId });
      archived.archive();
      const { uow, repo } = makeRepo();
      await repo.save(active);
      await repo.save(archived);
      await repo.save(makePot({ userId: Id.generate() }));
      await uow.commit();

      const snapshots = await repo.findSnapshot(userId);

      expect(snapshots.map((s) => s.data.pot.data.id.value)).toEqual([
        active.data.id.value,
      ]);
    });
  });
});
