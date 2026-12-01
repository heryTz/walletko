import { createId } from "@paralleldrive/cuid2";
import { Id } from "src/server/domain/shared/value-object/id";
import { Name } from "src/server/domain/shared/value-object/name";
import { makeTag } from "src/server/domain/tag/tag.factory";
import { DrizzleTagRepository } from "src/server/infrastructure/tag/drizzle-tag.repository";
import { createTestDb, type TestDb } from "tests/helpers/db";
import { truncateAll } from "tests/helpers/truncate";

describe("DrizzleTagRepository", () => {
  let db: TestDb;
  let cleanup: () => Promise<void>;
  let repo: DrizzleTagRepository;

  beforeAll(async () => {
    ({ db, cleanup } = await createTestDb(`test_tag_repo_${createId()}`));
    repo = new DrizzleTagRepository(db);
  });

  afterAll(async () => {
    await cleanup();
  });

  beforeEach(async () => {
    await truncateAll(db);
  });

  it("finds a saved tag by id", async () => {
    const userId = Id.generate().value;
    const tag = makeTag({ name: "groceries", userId });

    await repo.save(tag);

    const found = await repo.findById(tag.data.id, new Id(userId));
    expect(found?.data.id.value).toBe(tag.data.id.value);
    expect(found?.data.name.value).toBe("groceries");
    expect(found?.data.userId.value).toBe(userId);
  });

  it("updates the name when saving an existing tag", async () => {
    const userId = Id.generate().value;
    const tag = makeTag({ name: "groceries", userId });
    await repo.save(tag);

    tag.rename(new Name("food"));
    await repo.save(tag);

    const found = await repo.findById(tag.data.id, new Id(userId));
    expect(found?.data.name.value).toBe("food");
  });

  it("does not find another user's tag by id", async () => {
    const tag = makeTag({ userId: Id.generate().value });
    await repo.save(tag);

    const found = await repo.findById(tag.data.id, Id.generate());

    expect(found).toBeNull();
  });

  it("lists only the user's tags", async () => {
    const userId = Id.generate().value;
    await repo.save(makeTag({ name: "groceries", userId }));
    await repo.save(makeTag({ name: "rent", userId }));
    await repo.save(makeTag({ name: "other", userId: Id.generate().value }));

    const found = await repo.findAll(new Id(userId));

    expect(found.map((t) => t.data.name.value).sort()).toEqual([
      "groceries",
      "rent",
    ]);
  });

  describe("existsByName", () => {
    it("is true when the user owns a tag with that name", async () => {
      const userId = Id.generate().value;
      await repo.save(makeTag({ name: "groceries", userId }));

      const exists = await repo.existsByName(
        new Name("groceries"),
        new Id(userId),
      );

      expect(exists).toBe(true);
    });

    it("is false when only another user owns a tag with that name", async () => {
      await repo.save(
        makeTag({ name: "groceries", userId: Id.generate().value }),
      );

      const exists = await repo.existsByName(
        new Name("groceries"),
        Id.generate(),
      );

      expect(exists).toBe(false);
    });
  });

  describe("remove", () => {
    it("deletes the user's tag", async () => {
      const userId = Id.generate().value;
      const tag = makeTag({ userId });
      await repo.save(tag);

      await repo.remove(tag.data.id, new Id(userId));

      expect(await repo.findById(tag.data.id, new Id(userId))).toBeNull();
    });

    it("leaves another user's tag in place", async () => {
      const userId = Id.generate().value;
      const tag = makeTag({ userId });
      await repo.save(tag);

      await repo.remove(tag.data.id, Id.generate());

      expect(await repo.findById(tag.data.id, new Id(userId))).not.toBeNull();
    });
  });
});
