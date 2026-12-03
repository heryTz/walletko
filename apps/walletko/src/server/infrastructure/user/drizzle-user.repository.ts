import { eq } from "drizzle-orm";
import type { UnitOfWork } from "src/server/domain/shared/unit-of-work";
import type { Id } from "src/server/domain/shared/value-object/id";
import type { Name } from "src/server/domain/shared/value-object/name";
import type { UserRepository } from "src/server/domain/user/user.repository";
import { user } from "src/server/infrastructure/db/schema";
import type { DrizzleTx } from "src/server/infrastructure/shared/drizzle-unit-of-work";

export class DrizzleUserRepository implements UserRepository {
  constructor(private uow: UnitOfWork<DrizzleTx>) {}

  async updateName(userId: Id, name: Name): Promise<void> {
    this.uow.register(async (tx) => {
      await tx
        .update(user)
        .set({ name: name.value, updatedAt: new Date() })
        .where(eq(user.id, userId.value));
    });
  }
}
