import type { UnitOfWork } from "src/server/domain/shared/unit-of-work";
import type { DrizzleDb } from "src/server/infrastructure/db/client";

export type DrizzleTx = Parameters<Parameters<DrizzleDb["transaction"]>[0]>[0];

export class DrizzleUnitOfWork implements UnitOfWork<DrizzleTx> {
  constructor(private db: DrizzleDb) {}

  private ops: ((tx: DrizzleTx) => Promise<void>)[] = [];

  register(op: (tx: DrizzleTx) => Promise<void>): void {
    this.ops.push(op);
  }

  async commit(): Promise<void> {
    const ops = this.ops;
    this.ops = [];
    if (ops.length === 0) return;
    await this.db.transaction(async (tx) => {
      for (const op of ops) {
        await op(tx);
      }
    });
  }
}
