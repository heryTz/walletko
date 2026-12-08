import { AllocationRule } from "src/server/domain/allocation-rule/allocation-rule";
import { Criteria } from "src/server/domain/allocation-rule/criteria";
import { Id } from "src/server/domain/shared/value-object/id";
import { Money } from "src/server/domain/shared/value-object/money";
import { Percentage } from "src/server/domain/shared/value-object/percentage";

export type AllocationRuleInput = {
  criteria: { nameContains: string; tagIds: string[] };
  kind: "percentage" | "fixed";
  pours: { potId: string; value: number }[];
};

export const toCriteria = (input: AllocationRuleInput["criteria"]) =>
  new Criteria({
    nameContains: input.nameContains,
    tagIds: input.tagIds.map((tagId) => new Id(tagId)),
  });

export const toAllocationRule = (id: Id, input: AllocationRuleInput) => {
  const criteria = toCriteria(input.criteria);
  return input.kind === "percentage"
    ? new AllocationRule({
        id,
        criteria,
        kind: "percentage",
        pours: input.pours.map((p) => ({
          potId: new Id(p.potId),
          percentage: new Percentage(p.value),
        })),
      })
    : new AllocationRule({
        id,
        criteria,
        kind: "fixed",
        pours: input.pours.map((p) => ({
          potId: new Id(p.potId),
          amount: new Money(p.value),
        })),
      });
};
