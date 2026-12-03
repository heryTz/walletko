import { createId } from "@paralleldrive/cuid2";
import { eq } from "drizzle-orm";
import { Id } from "src/server/domain/shared/value-object/id";
import { Name } from "src/server/domain/shared/value-object/name";
import { user } from "src/server/infrastructure/db/schema";
import { DrizzleUnitOfWork } from "src/server/infrastructure/shared/drizzle-unit-of-work";
import { DrizzleUserRepository } from "src/server/infrastructure/user/drizzle-user.repository";
import { createTestDb, type TestDb } from "tests/helpers/db";
import { truncateAll } from "tests/helpers/truncate";

describe("DrizzleUserRepository", () => {
  let db: TestDb;
  let cleanup: () => Promise<void>;

  const insertUser = async (name: string) => {
    const createdAt = new Date("2026-01-01T00:00:00Z");
    const [row] = await db
      .insert(user)
      .values({
        id: Id.generate().value,
        name,
        email: `${createId()}@example.com`,
        emailVerified: true,
        createdAt,
        updatedAt: createdAt,
      })
      .returning();
    return row;
  };

  const findUser = async (id: string) => {
    const [row] = await db.select().from(user).where(eq(user.id, id));
    return row;
  };

  beforeAll(async () => {
    ({ db, cleanup } = await createTestDb(`test_user_repo_${createId()}`));
  });

  afterAll(async () => {
    await cleanup();
  });

  beforeEach(async () => {
    await truncateAll(db);
  });

  const makeRepo = () => {
    const uow = new DrizzleUnitOfWork(db);
    return { uow, repo: new DrizzleUserRepository(uow) };
  };

  describe("updateName", () => {
    it("renames the user and bumps updatedAt once the unit of work commits", async () => {
      const row = await insertUser("Alice");
      const { uow, repo } = makeRepo();

      await repo.updateName(new Id(row.id), new Name("Alicia"));
      expect((await findUser(row.id)).name).toBe("Alice");
      await uow.commit();

      const updated = await findUser(row.id);
      expect(updated.name).toBe("Alicia");
      expect(updated.updatedAt.getTime()).toBeGreaterThan(
        row.updatedAt.getTime(),
      );
    });

    it("leaves other users untouched", async () => {
      const target = await insertUser("Alice");
      const other = await insertUser("Bob");
      const { uow, repo } = makeRepo();

      await repo.updateName(new Id(target.id), new Name("Alicia"));
      await uow.commit();

      expect((await findUser(other.id)).name).toBe("Bob");
    });
  });
});
