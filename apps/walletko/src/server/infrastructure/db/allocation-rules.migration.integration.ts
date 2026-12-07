import { createId } from "@paralleldrive/cuid2";
import { sql } from "drizzle-orm";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Id } from "src/server/domain/shared/value-object/id";
import { DrizzleAllocationPipeRepository } from "src/server/infrastructure/allocation-rule/drizzle-allocation-pipe.repository";
import { DrizzleUnitOfWork } from "src/server/infrastructure/shared/drizzle-unit-of-work";
import { createTestDb, MIGRATIONS_FOLDER, type TestDb } from "tests/helpers/db";

describe("allocation rules migration", () => {
  let db: TestDb;
  let cleanup: () => Promise<void>;

  beforeAll(async () => {
    ({ db, cleanup } = await createTestDb(
      `test_rules_migration_${createId()}`,
      {
        upTo: "0002_saved_view_nullable_updated_at",
      },
    ));
  });

  afterAll(async () => {
    await cleanup();
  });

  const insertPot = async (
    userId: string,
    percentage: number,
    { isDefault = false, archived = false } = {},
  ) => {
    const id = createId();
    await db.execute(sql`
      INSERT INTO pots (id, name, percentage, color, is_default, user_id, archived_at)
      VALUES (${id}, 'Pot', ${percentage}, '#4fb8b2', ${isDefault}, ${userId},
        ${archived ? new Date() : null})
    `);
    return id;
  };

  it("turns each user's split into one percentage rule over their active pots", async () => {
    const userId = createId();
    const otherUserId = createId();
    const defaultPot = await insertPot(userId, 50, { isDefault: true });
    const savings = await insertPot(userId, 30);
    const travel = await insertPot(userId, 20);
    await insertPot(userId, 0, { archived: true });
    const otherDefault = await insertPot(otherUserId, 100, { isDefault: true });

    await migrate(db, { migrationsFolder: MIGRATIONS_FOLDER });

    const repo = new DrizzleAllocationPipeRepository(
      db,
      new DrizzleUnitOfWork(db),
    );
    const pourValues = async (user: string) =>
      (await repo.findByUser(new Id(user))).data.rules.map((rule) => ({
        kind: rule.data.kind,
        pours: rule.data.pours.map((p) => ({
          potId: p.potId.value,
          value: "percentage" in p ? p.percentage.value : null,
        })),
      }));
    expect(await pourValues(userId)).toEqual([
      {
        kind: "percentage",
        pours: expect.arrayContaining([
          { potId: defaultPot, value: 50 },
          { potId: savings, value: 30 },
          { potId: travel, value: 20 },
        ]),
      },
    ]);
    expect((await pourValues(userId))[0].pours).toHaveLength(3);
    expect(await pourValues(otherUserId)).toEqual([
      { kind: "percentage", pours: [{ potId: otherDefault, value: 100 }] },
    ]);
  });
});
