import { and, eq } from "drizzle-orm";
import { SavedView } from "src/server/domain/saved-view/saved-view";
import type { SavedViewRepository } from "src/server/domain/saved-view/saved-view.repository";
import type { UnitOfWork } from "src/server/domain/shared/unit-of-work";
import { Datetime } from "src/server/domain/shared/value-object/datetime";
import { Id } from "src/server/domain/shared/value-object/id";
import { Name } from "src/server/domain/shared/value-object/name";
import type { DrizzleDb } from "src/server/infrastructure/db/client";
import { savedViews } from "src/server/infrastructure/db/schema";
import type { DrizzleTx } from "src/server/infrastructure/shared/drizzle-unit-of-work";

function rowToEntity(row: typeof savedViews.$inferSelect): SavedView {
  return new SavedView({
    id: new Id(row.id),
    userId: new Id(row.userId),
    name: new Name(row.name),
    description: row.description ?? null,
    nameFilter: row.nameFilter ?? null,
    tagIds: row.tagIds,
    createdAt: new Datetime(row.createdAt),
    updatedAt: row.updatedAt ? new Datetime(row.updatedAt) : null,
  });
}

export class DrizzleSavedViewRepository implements SavedViewRepository {
  constructor(
    private db: DrizzleDb,
    private uow: UnitOfWork<DrizzleTx>,
  ) {}

  async save(view: SavedView): Promise<void> {
    const d = view.data;
    this.uow.register(async (tx) => {
      await tx
        .insert(savedViews)
        .values({
          id: d.id.value,
          userId: d.userId.value,
          name: d.name.value,
          description: d.description,
          nameFilter: d.nameFilter,
          tagIds: d.tagIds,
          createdAt: d.createdAt.value,
          updatedAt: d.updatedAt?.value ?? null,
        })
        .onConflictDoUpdate({
          target: savedViews.id,
          set: {
            name: d.name.value,
            description: d.description,
            nameFilter: d.nameFilter,
            tagIds: d.tagIds,
            updatedAt: d.updatedAt?.value ?? null,
          },
        });
    });
  }

  async findById(id: Id, userId: Id): Promise<SavedView | null> {
    const [row] = await this.db
      .select()
      .from(savedViews)
      .where(
        and(eq(savedViews.id, id.value), eq(savedViews.userId, userId.value)),
      );
    return row ? rowToEntity(row) : null;
  }

  async existsByName(name: Name, userId: Id): Promise<boolean> {
    const [row] = await this.db
      .select({ id: savedViews.id })
      .from(savedViews)
      .where(
        and(
          eq(savedViews.name, name.value),
          eq(savedViews.userId, userId.value),
        ),
      );
    return !!row;
  }

  async remove(id: Id, userId: Id): Promise<void> {
    this.uow.register(async (tx) => {
      await tx
        .delete(savedViews)
        .where(
          and(eq(savedViews.id, id.value), eq(savedViews.userId, userId.value)),
        );
    });
  }
}
