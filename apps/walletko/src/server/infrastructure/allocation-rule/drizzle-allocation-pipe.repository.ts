import { asc, eq, inArray } from "drizzle-orm";
import { AllocationPipe } from "src/server/domain/allocation-rule/allocation-pipe";
import type { AllocationPipeRepository } from "src/server/domain/allocation-rule/allocation-pipe.repository";
import { AllocationRule } from "src/server/domain/allocation-rule/allocation-rule";
import type { UnitOfWork } from "src/server/domain/shared/unit-of-work";
import { Id } from "src/server/domain/shared/value-object/id";
import { Money } from "src/server/domain/shared/value-object/money";
import { Percentage } from "src/server/domain/shared/value-object/percentage";
import type { DrizzleDb } from "src/server/infrastructure/db/client";
import {
  allocationRulePours,
  allocationRules,
} from "src/server/infrastructure/db/schema";
import type { DrizzleTx } from "src/server/infrastructure/shared/drizzle-unit-of-work";

type PourRow = typeof allocationRulePours.$inferSelect;

export class DrizzleAllocationPipeRepository
  implements AllocationPipeRepository
{
  constructor(
    private db: DrizzleDb,
    private uow: UnitOfWork<DrizzleTx>,
  ) {}

  async findByUser(userId: Id): Promise<AllocationPipe> {
    const ruleRows = await this.db
      .select()
      .from(allocationRules)
      .where(eq(allocationRules.userId, userId.value))
      .orderBy(asc(allocationRules.position));
    const pourRows =
      ruleRows.length === 0
        ? []
        : await this.db
            .select()
            .from(allocationRulePours)
            .where(
              inArray(
                allocationRulePours.ruleId,
                ruleRows.map((r) => r.id),
              ),
            )
            .orderBy(asc(allocationRulePours.position));

    const rules = ruleRows.map((row) => {
      const pours = pourRows.filter((p) => p.ruleId === row.id);
      return this.toRule(row.id, row.kind, pours);
    });
    return new AllocationPipe({ userId, rules });
  }

  private toRule(
    id: string,
    kind: "percentage" | "fixed",
    pours: PourRow[],
  ): AllocationRule {
    if (kind === "percentage") {
      return new AllocationRule({
        id: new Id(id),
        kind,
        pours: pours.map((p) => ({
          potId: new Id(p.potId),
          percentage: new Percentage(p.value),
        })),
      });
    }
    return new AllocationRule({
      id: new Id(id),
      kind,
      pours: pours.map((p) => ({
        potId: new Id(p.potId),
        amount: Money.fromCents(p.value),
      })),
    });
  }

  async save(pipe: AllocationPipe): Promise<void> {
    const { userId, rules } = pipe.data;
    this.uow.register(async (tx) => {
      await tx
        .delete(allocationRules)
        .where(eq(allocationRules.userId, userId.value));
      if (rules.length === 0) return;
      await tx.insert(allocationRules).values(
        rules.map((rule, position) => ({
          id: rule.data.id.value,
          userId: userId.value,
          position,
          kind: rule.data.kind,
        })),
      );
      await tx.insert(allocationRulePours).values(
        rules.flatMap((rule) => {
          const { id, pours } = rule.data;
          return pours.map((pour, position) => ({
            ruleId: id.value,
            potId: pour.potId.value,
            position,
            value:
              "percentage" in pour
                ? pour.percentage.value
                : pour.amount.rawCents,
          }));
        }),
      );
    });
  }
}
