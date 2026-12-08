import { asc, eq, inArray } from "drizzle-orm";
import { AllocationPipe } from "src/server/domain/allocation-rule/allocation-pipe";
import type { AllocationPipeRepository } from "src/server/domain/allocation-rule/allocation-pipe.repository";
import { AllocationRule } from "src/server/domain/allocation-rule/allocation-rule";
import { Criteria } from "src/server/domain/allocation-rule/criteria";
import type { UnitOfWork } from "src/server/domain/shared/unit-of-work";
import { Id } from "src/server/domain/shared/value-object/id";
import { Money } from "src/server/domain/shared/value-object/money";
import { Percentage } from "src/server/domain/shared/value-object/percentage";
import type { DrizzleDb } from "src/server/infrastructure/db/client";
import {
  allocationRulePours,
  allocationRules,
  allocationRuleTags,
} from "src/server/infrastructure/db/schema";
import type { DrizzleTx } from "src/server/infrastructure/shared/drizzle-unit-of-work";

type RuleRow = typeof allocationRules.$inferSelect;
type PourRow = typeof allocationRulePours.$inferSelect;
type TagRow = typeof allocationRuleTags.$inferSelect;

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
    if (ruleRows.length === 0) return new AllocationPipe({ userId, rules: [] });
    const ruleIds = ruleRows.map((r) => r.id);
    const [pourRows, tagRows] = await Promise.all([
      this.db
        .select()
        .from(allocationRulePours)
        .where(inArray(allocationRulePours.ruleId, ruleIds))
        .orderBy(asc(allocationRulePours.position)),
      this.db
        .select()
        .from(allocationRuleTags)
        .where(inArray(allocationRuleTags.ruleId, ruleIds)),
    ]);

    const rules = ruleRows.map((row) =>
      this.toRule(
        row,
        pourRows.filter((p) => p.ruleId === row.id),
        tagRows.filter((t) => t.ruleId === row.id),
      ),
    );
    return new AllocationPipe({ userId, rules });
  }

  private toRule(
    { id, kind, nameContains }: RuleRow,
    pours: PourRow[],
    tags: TagRow[],
  ): AllocationRule {
    const criteria = new Criteria({
      nameContains,
      tagIds: tags.map((t) => new Id(t.tagId)),
    });
    if (kind === "percentage") {
      return new AllocationRule({
        id: new Id(id),
        criteria,
        kind,
        pours: pours.map((p) => ({
          potId: new Id(p.potId),
          percentage: new Percentage(p.value),
        })),
      });
    }
    return new AllocationRule({
      id: new Id(id),
      criteria,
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
          nameContains: rule.data.criteria.nameContains,
        })),
      );
      const ruleTags = rules.flatMap((rule) =>
        rule.data.criteria.tagIds.map((tagId) => ({
          ruleId: rule.data.id.value,
          tagId: tagId.value,
        })),
      );
      if (ruleTags.length > 0) {
        await tx.insert(allocationRuleTags).values(ruleTags);
      }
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
