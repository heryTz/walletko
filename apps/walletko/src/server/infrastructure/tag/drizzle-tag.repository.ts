import { and, eq } from "drizzle-orm";
import type { UnitOfWork } from "src/server/domain/shared/unit-of-work";
import { Datetime } from "src/server/domain/shared/value-object/datetime";
import { Id } from "src/server/domain/shared/value-object/id";
import { Name } from "src/server/domain/shared/value-object/name";
import { Tag } from "src/server/domain/tag/tag";
import type { TagRepository } from "src/server/domain/tag/tag.repository";
import type { DrizzleDb } from "src/server/infrastructure/db/client";
import { tags } from "src/server/infrastructure/db/schema";
import type { DrizzleTx } from "src/server/infrastructure/shared/drizzle-unit-of-work";

export class DrizzleTagRepository implements TagRepository {
  constructor(
    private db: DrizzleDb,
    private uow: UnitOfWork<DrizzleTx>,
  ) {}

  async findAll(userId: Id): Promise<Tag[]> {
    const rows = await this.db
      .select()
      .from(tags)
      .where(eq(tags.userId, userId.value));
    return rows.map(
      (row) =>
        new Tag({
          id: new Id(row.id),
          name: new Name(row.name),
          userId,
          createdAt: new Datetime(row.createdAt),
          updatedAt: null,
        }),
    );
  }

  async save(tag: Tag): Promise<void> {
    const d = tag.data;
    this.uow.register(async (tx) => {
      await tx
        .insert(tags)
        .values({
          id: d.id.value,
          name: d.name.value,
          userId: d.userId.value,
          createdAt: d.createdAt.value,
        })
        .onConflictDoUpdate({
          target: tags.id,
          set: { name: d.name.value },
        });
    });
  }

  async findById(id: Id, userId: Id): Promise<Tag | null> {
    const [row] = await this.db
      .select()
      .from(tags)
      .where(and(eq(tags.id, id.value), eq(tags.userId, userId.value)));
    if (!row) return null;
    return new Tag({
      id: new Id(row.id),
      name: new Name(row.name),
      userId,
      createdAt: new Datetime(row.createdAt),
      updatedAt: null,
    });
  }

  async existsByName(name: Name, userId: Id): Promise<boolean> {
    const [row] = await this.db
      .select({ id: tags.id })
      .from(tags)
      .where(and(eq(tags.name, name.value), eq(tags.userId, userId.value)));
    return !!row;
  }

  async remove(id: Id, userId: Id): Promise<void> {
    this.uow.register(async (tx) => {
      await tx
        .delete(tags)
        .where(and(eq(tags.id, id.value), eq(tags.userId, userId.value)));
    });
  }
}
