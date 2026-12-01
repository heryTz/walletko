import { createId } from "@paralleldrive/cuid2";
import { eq } from "drizzle-orm";
import { Id } from "src/server/domain/shared/value-object/id";
import { Name } from "src/server/domain/shared/value-object/name";
import { user } from "src/server/infrastructure/db/schema";
import { DrizzleUserRepository } from "src/server/infrastructure/user/drizzle-user.repository";
import { createTestDb, type TestDb } from "tests/helpers/db";
import { truncateAll } from "tests/helpers/truncate";

describe("DrizzleUserRepository", () => {
  let db: TestDb;
  let cleanup: () => Promise<void>;
  let repo: DrizzleUserRepository;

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
    repo = new DrizzleUserRepository(db);
  });

  afterAll(async () => {
    await cleanup();
  });

  beforeEach(async () => {
    await truncateAll(db);
  });

  describe("updateName", () => {
    it("renames the user and bumps updatedAt", async () => {
      const row = await insertUser("Alice");

      await repo.updateName(new Id(row.id), new Name("Alicia"));

      const updated = await findUser(row.id);
      expect(updated.name).toBe("Alicia");
      expect(updated.updatedAt.getTime()).toBeGreaterThan(
        row.updatedAt.getTime(),
      );
    });

    it("leaves other users untouched", async () => {
      const target = await insertUser("Alice");
      const other = await insertUser("Bob");

      await repo.updateName(new Id(target.id), new Name("Alicia"));

      expect((await findUser(other.id)).name).toBe("Bob");
    });
  });
});
