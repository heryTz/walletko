import { createId } from "@paralleldrive/cuid2";
import type { SavedView } from "src/server/domain/saved-view/saved-view";
import { makeSavedView } from "src/server/domain/saved-view/saved-view.factory";
import { Datetime } from "src/server/domain/shared/value-object/datetime";
import { Id } from "src/server/domain/shared/value-object/id";
import { Name } from "src/server/domain/shared/value-object/name";
import { DrizzleSavedViewRepository } from "src/server/infrastructure/saved-view/drizzle-saved-view.repository";
import { DrizzleUnitOfWork } from "src/server/infrastructure/shared/drizzle-unit-of-work";
import { createTestDb, type TestDb } from "tests/helpers/db";
import { truncateAll } from "tests/helpers/truncate";

describe("DrizzleSavedViewRepository", () => {
  let db: TestDb;
  let cleanup: () => Promise<void>;

  beforeAll(async () => {
    ({ db, cleanup } = await createTestDb(
      `test_saved_view_repo_${createId()}`,
    ));
  });

  afterAll(async () => {
    await cleanup();
  });

  beforeEach(async () => {
    await truncateAll(db);
  });

  const makeRepo = () => {
    const uow = new DrizzleUnitOfWork(db);
    const repo = new DrizzleSavedViewRepository(db, uow);
    const saveAll = async (...views: SavedView[]) => {
      for (const view of views) await repo.save(view);
      await uow.commit();
    };
    return { uow, repo, saveAll };
  };

  it("persists a saved view with all its fields once the unit of work commits", async () => {
    const userId = Id.generate().value;
    const tagId = Id.generate().value;
    const view = makeSavedView({
      name: "YouTube",
      description: "Video subscriptions",
      nameFilter: "youtube",
      tagIds: [tagId],
      userId,
    });
    const { uow, repo } = makeRepo();

    await repo.save(view);
    expect(await repo.findById(view.data.id, new Id(userId))).toBeNull();
    await uow.commit();

    const found = await repo.findById(view.data.id, new Id(userId));
    expect(found?.data.id.value).toBe(view.data.id.value);
    expect(found?.data.userId.value).toBe(userId);
    expect(found?.data.name.value).toBe("YouTube");
    expect(found?.data.description).toBe("Video subscriptions");
    expect(found?.data.nameFilter).toBe("youtube");
    expect(found?.data.tagIds).toEqual([tagId]);
  });

  it("keeps empty optional fields as null and no tags", async () => {
    const userId = Id.generate().value;
    const view = makeSavedView({ userId });
    const { repo, saveAll } = makeRepo();

    await saveAll(view);

    const found = await repo.findById(view.data.id, new Id(userId));
    expect(found?.data.description).toBeNull();
    expect(found?.data.nameFilter).toBeNull();
    expect(found?.data.tagIds).toEqual([]);
  });

  it("updates the fields when saving an existing view", async () => {
    const userId = Id.generate().value;
    const view = makeSavedView({ name: "Old", nameFilter: "old", userId });
    const { repo, saveAll } = makeRepo();
    await saveAll(view);
    const tagId = Id.generate().value;

    view.update({
      name: new Name("New"),
      description: "Updated",
      nameFilter: "new",
      tagIds: [tagId],
    });
    await saveAll(view);

    const found = await repo.findById(view.data.id, new Id(userId));
    expect(found?.data.name.value).toBe("New");
    expect(found?.data.description).toBe("Updated");
    expect(found?.data.nameFilter).toBe("new");
    expect(found?.data.tagIds).toEqual([tagId]);
  });

  it("keeps updatedAt null for a view that was never updated", async () => {
    const userId = Id.generate().value;
    const view = makeSavedView({ userId });
    const { repo, saveAll } = makeRepo();

    await saveAll(view);

    const found = await repo.findById(view.data.id, new Id(userId));
    expect(found?.data.updatedAt).toBeNull();
  });

  it("writes the view's own updatedAt when saving an existing view", async () => {
    const userId = Id.generate().value;
    const view = makeSavedView({ userId });
    const { repo, saveAll } = makeRepo();
    await saveAll(view);

    await saveAll(
      makeSavedView({
        id: view.data.id.value,
        userId,
        updatedAt: new Datetime("2026-03-01T10:00:00Z"),
      }),
    );

    const found = await repo.findById(view.data.id, new Id(userId));
    expect(found?.data.updatedAt?.value).toEqual(
      new Date("2026-03-01T10:00:00Z"),
    );
  });

  it("does not find another user's view by id", async () => {
    const view = makeSavedView({ userId: Id.generate().value });
    const { repo, saveAll } = makeRepo();
    await saveAll(view);

    const found = await repo.findById(view.data.id, Id.generate());

    expect(found).toBeNull();
  });

  describe("existsByName", () => {
    it("is true when the user owns a view with that name", async () => {
      const userId = Id.generate().value;
      const { repo, saveAll } = makeRepo();
      await saveAll(makeSavedView({ name: "YouTube", userId }));

      const exists = await repo.existsByName(
        new Name("YouTube"),
        new Id(userId),
      );

      expect(exists).toBe(true);
    });

    it("is false when only another user owns a view with that name", async () => {
      const { repo, saveAll } = makeRepo();
      await saveAll(
        makeSavedView({ name: "YouTube", userId: Id.generate().value }),
      );

      const exists = await repo.existsByName(
        new Name("YouTube"),
        Id.generate(),
      );

      expect(exists).toBe(false);
    });
  });

  describe("remove", () => {
    it("deletes the user's view once the unit of work commits", async () => {
      const userId = Id.generate().value;
      const view = makeSavedView({ userId });
      const { uow, repo, saveAll } = makeRepo();
      await saveAll(view);

      await repo.remove(view.data.id, new Id(userId));
      expect(await repo.findById(view.data.id, new Id(userId))).not.toBeNull();
      await uow.commit();

      expect(await repo.findById(view.data.id, new Id(userId))).toBeNull();
    });

    it("leaves another user's view in place", async () => {
      const userId = Id.generate().value;
      const view = makeSavedView({ userId });
      const { uow, repo, saveAll } = makeRepo();
      await saveAll(view);

      await repo.remove(view.data.id, Id.generate());
      await uow.commit();

      expect(await repo.findById(view.data.id, new Id(userId))).not.toBeNull();
    });
  });
});
