import { createId } from "@paralleldrive/cuid2";
import { Id } from "src/server/domain/shared/value-object/id";
import { Name } from "src/server/domain/shared/value-object/name";
import type { Tag } from "src/server/domain/tag/tag";
import { makeTag } from "src/server/domain/tag/tag.factory";
import { DrizzleUnitOfWork } from "src/server/infrastructure/shared/drizzle-unit-of-work";
import { DrizzleTagRepository } from "src/server/infrastructure/tag/drizzle-tag.repository";
import { createTestDb, type TestDb } from "tests/helpers/db";
import { truncateAll } from "tests/helpers/truncate";

describe("DrizzleTagRepository", () => {
  let db: TestDb;
  let cleanup: () => Promise<void>;

  beforeAll(async () => {
    ({ db, cleanup } = await createTestDb(`test_tag_repo_${createId()}`));
  });

  afterAll(async () => {
    await cleanup();
  });

  beforeEach(async () => {
    await truncateAll(db);
  });

  const makeRepo = () => {
    const uow = new DrizzleUnitOfWork(db);
    const repo = new DrizzleTagRepository(db, uow);
    const saveAll = async (...tags: Tag[]) => {
      for (const tag of tags) await repo.save(tag);
      await uow.commit();
    };
    return { uow, repo, saveAll };
  };

  it("persists a saved tag once the unit of work commits", async () => {
    const userId = Id.generate().value;
    const tag = makeTag({ name: "groceries", userId });
    const { uow, repo } = makeRepo();

    await repo.save(tag);
    expect(await repo.findById(tag.data.id, new Id(userId))).toBeNull();
    await uow.commit();

    const found = await repo.findById(tag.data.id, new Id(userId));
    expect(found?.data.id.value).toBe(tag.data.id.value);
    expect(found?.data.name.value).toBe("groceries");
    expect(found?.data.userId.value).toBe(userId);
  });

  it("updates the name when saving an existing tag", async () => {
    const userId = Id.generate().value;
    const tag = makeTag({ name: "groceries", userId });
    const { repo, saveAll } = makeRepo();
    await saveAll(tag);

    tag.rename(new Name("food"));
    await saveAll(tag);

    const found = await repo.findById(tag.data.id, new Id(userId));
    expect(found?.data.name.value).toBe("food");
  });

  it("does not find another user's tag by id", async () => {
    const tag = makeTag({ userId: Id.generate().value });
    const { repo, saveAll } = makeRepo();
    await saveAll(tag);

    const found = await repo.findById(tag.data.id, Id.generate());

    expect(found).toBeNull();
  });

  it("lists only the user's tags", async () => {
    const userId = Id.generate().value;
    const { repo, saveAll } = makeRepo();
    await saveAll(
      makeTag({ name: "groceries", userId }),
      makeTag({ name: "rent", userId }),
      makeTag({ name: "other", userId: Id.generate().value }),
    );

    const found = await repo.findAll(new Id(userId));

    expect(found.map((t) => t.data.name.value).sort()).toEqual([
      "groceries",
      "rent",
    ]);
  });

  describe("existsByName", () => {
    it("is true when the user owns a tag with that name", async () => {
      const userId = Id.generate().value;
      const { repo, saveAll } = makeRepo();
      await saveAll(makeTag({ name: "groceries", userId }));

      const exists = await repo.existsByName(
        new Name("groceries"),
        new Id(userId),
      );

      expect(exists).toBe(true);
    });

    it("is false when only another user owns a tag with that name", async () => {
      const { repo, saveAll } = makeRepo();
      await saveAll(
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
    it("deletes the user's tag once the unit of work commits", async () => {
      const userId = Id.generate().value;
      const tag = makeTag({ userId });
      const { uow, repo, saveAll } = makeRepo();
      await saveAll(tag);

      await repo.remove(tag.data.id, new Id(userId));
      expect(await repo.findById(tag.data.id, new Id(userId))).not.toBeNull();
      await uow.commit();

      expect(await repo.findById(tag.data.id, new Id(userId))).toBeNull();
    });

    it("leaves another user's tag in place", async () => {
      const userId = Id.generate().value;
      const tag = makeTag({ userId });
      const { uow, repo, saveAll } = makeRepo();
      await saveAll(tag);

      await repo.remove(tag.data.id, Id.generate());
      await uow.commit();

      expect(await repo.findById(tag.data.id, new Id(userId))).not.toBeNull();
    });
  });
});
