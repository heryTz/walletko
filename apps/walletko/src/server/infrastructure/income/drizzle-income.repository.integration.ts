import { createId } from "@paralleldrive/cuid2";
import { eq } from "drizzle-orm";
import { makeIncome } from "src/server/domain/income/income.factory";
import { makePotAllocation } from "src/server/domain/income/pot-allocation.factory";
import { Datetime } from "src/server/domain/shared/value-object/datetime";
import { Id } from "src/server/domain/shared/value-object/id";
import { Money } from "src/server/domain/shared/value-object/money";
import { Name } from "src/server/domain/shared/value-object/name";
import { makeTag } from "src/server/domain/tag/tag.factory";
import { transactions } from "src/server/infrastructure/db/schema";
import { DrizzleIncomeRepository } from "src/server/infrastructure/income/drizzle-income.repository";
import { DrizzleUnitOfWork } from "src/server/infrastructure/shared/drizzle-unit-of-work";
import { createTestDb, type TestDb } from "tests/helpers/db";
import { insertPot } from "tests/helpers/fixtures";
import { truncateAll } from "tests/helpers/truncate";

describe("DrizzleIncomeRepository", () => {
  let db: TestDb;
  let cleanup: () => Promise<void>;

  beforeAll(async () => {
    ({ db, cleanup } = await createTestDb(`test_income_repo_${createId()}`));
  });

  afterAll(async () => {
    await cleanup();
  });

  beforeEach(async () => {
    await truncateAll(db);
  });

  const makeRepo = () => {
    const uow = new DrizzleUnitOfWork(db);
    return { uow, repo: new DrizzleIncomeRepository(db, uow) };
  };

  const savedIncome = async (userId: string) => {
    const pot = await insertPot(db, { userId });
    const income = makeIncome({
      name: new Name("Salary"),
      amount: new Money(10000),
      userId: new Id(userId),
      createdAt: new Datetime("2026-03-01T10:00:00.000Z"),
      tags: [makeTag({ name: "work", userId })],
      allocations: [
        makePotAllocation({ potId: new Id(pot.id), amount: new Money(10000) }),
      ],
    });
    const { uow, repo } = makeRepo();
    await repo.save(income);
    await uow.commit();
    return { income, pot };
  };

  describe("save", () => {
    it("persists the income with its allocations and tags", async () => {
      const userId = Id.generate().value;
      const { income, pot } = await savedIncome(userId);

      const found = await makeRepo().repo.findOne(
        income.data.id,
        new Id(userId),
      );

      expect(found?.data.name.value).toBe("Salary");
      expect(found?.data.amount.rawCents).toBe(10000);
      expect(found?.data.userId.value).toBe(userId);
      expect(found?.data.createdAt.value).toEqual(
        new Date("2026-03-01T10:00:00.000Z"),
      );
      expect(
        found?.data.allocations.map((a) => ({
          potId: a.data.potId.value,
          amount: a.data.amount.rawCents,
        })),
      ).toEqual([{ potId: pot.id, amount: 10000 }]);
      expect(found?.data.tags.map((t) => t.data.name.value)).toEqual(["work"]);
    });

    it("writes nothing until the unit of work commits", async () => {
      const userId = Id.generate().value;
      const pot = await insertPot(db, { userId });
      const income = makeIncome({
        userId: new Id(userId),
        allocations: [makePotAllocation({ potId: new Id(pot.id) })],
      });
      const { repo } = makeRepo();

      await repo.save(income);

      expect(await repo.findOne(income.data.id, new Id(userId))).toBeNull();
    });
  });

  describe("findOne", () => {
    it("does not find another user's income", async () => {
      const { income } = await savedIncome(Id.generate().value);

      const found = await makeRepo().repo.findOne(
        income.data.id,
        Id.generate(),
      );

      expect(found).toBeNull();
    });
  });

  describe("update", () => {
    it("replaces the name, date and tags but keeps the amount", async () => {
      const userId = Id.generate().value;
      const { income } = await savedIncome(userId);
      income.update({
        name: new Name("Bonus"),
        date: new Datetime("2026-04-01T00:00:00.000Z"),
        tags: [makeTag({ name: "extra", userId })],
      });
      const { uow, repo } = makeRepo();

      await repo.update(income);
      await uow.commit();

      const found = await repo.findOne(income.data.id, new Id(userId));
      expect(found?.data.name.value).toBe("Bonus");
      expect(found?.data.createdAt.value).toEqual(
        new Date("2026-04-01T00:00:00.000Z"),
      );
      expect(found?.data.tags.map((t) => t.data.name.value)).toEqual(["extra"]);
      expect(found?.data.amount.rawCents).toBe(10000);
    });

    it("leaves another user's income untouched", async () => {
      const userId = Id.generate().value;
      const { income } = await savedIncome(userId);
      const forged = makeIncome({
        id: income.data.id,
        name: new Name("Hijacked"),
        userId: Id.generate(),
      });
      const { uow, repo } = makeRepo();

      await repo.update(forged);
      await uow.commit();

      const found = await repo.findOne(income.data.id, new Id(userId));
      expect(found?.data.name.value).toBe("Salary");
    });

    it("leaves another user's income tags untouched", async () => {
      const userId = Id.generate().value;
      const { income } = await savedIncome(userId);
      const attackerId = Id.generate();
      const forged = makeIncome({
        id: income.data.id,
        userId: attackerId,
        tags: [makeTag({ name: "hijacked", userId: attackerId.value })],
      });
      const { uow, repo } = makeRepo();

      await repo.update(forged);
      await uow.commit();

      const found = await repo.findOne(income.data.id, new Id(userId));
      expect(found?.data.tags.map((t) => t.data.name.value)).toEqual(["work"]);
    });
  });

  describe("delete", () => {
    it("removes the user's income", async () => {
      const userId = Id.generate().value;
      const { income } = await savedIncome(userId);
      const { uow, repo } = makeRepo();

      await repo.delete(income.data.id, new Id(userId));
      await uow.commit();

      expect(await repo.findOne(income.data.id, new Id(userId))).toBeNull();
    });

    it("leaves another user's income in place", async () => {
      const userId = Id.generate().value;
      const { income } = await savedIncome(userId);
      const { uow, repo } = makeRepo();

      await repo.delete(income.data.id, Id.generate());
      await uow.commit();

      expect(await repo.findOne(income.data.id, new Id(userId))).not.toBeNull();
    });
  });

  describe("markCanceled", () => {
    it("turns the income into a canceled income", async () => {
      const userId = Id.generate().value;
      const { income } = await savedIncome(userId);
      const { uow, repo } = makeRepo();

      await repo.markCanceled(income.data.id, new Id(userId));
      await uow.commit();

      const [row] = await db
        .select({ type: transactions.type })
        .from(transactions)
        .where(eq(transactions.id, income.data.id.value));
      expect(row.type).toBe("canceled_income");
      expect(await repo.findOne(income.data.id, new Id(userId))).toBeNull();
    });

    it("fails the commit when the income is already canceled", async () => {
      const userId = Id.generate().value;
      const { income } = await savedIncome(userId);
      const first = makeRepo();
      await first.repo.markCanceled(income.data.id, new Id(userId));
      await first.uow.commit();
      const { uow, repo } = makeRepo();

      await repo.markCanceled(income.data.id, new Id(userId));

      await expect(uow.commit()).rejects.toThrow(
        "Income is not active and cannot be cancelled",
      );
    });

    it("fails the commit for another user's income", async () => {
      const { income } = await savedIncome(Id.generate().value);
      const { uow, repo } = makeRepo();

      await repo.markCanceled(income.data.id, Id.generate());

      await expect(uow.commit()).rejects.toThrow(
        "Income is not active and cannot be cancelled",
      );
    });
  });
});
