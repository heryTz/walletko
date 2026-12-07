import { AllocationRule } from "src/server/domain/allocation-rule/allocation-rule";
import { Id } from "src/server/domain/shared/value-object/id";
import { Money } from "src/server/domain/shared/value-object/money";
import { Percentage } from "src/server/domain/shared/value-object/percentage";

export type AllocationRuleInput = {
  kind: "percentage" | "fixed";
  pours: { potId: string; value: number }[];
};

export const toAllocationRule = (id: Id, input: AllocationRuleInput) =>
  input.kind === "percentage"
    ? new AllocationRule({
        id,
        kind: "percentage",
        pours: input.pours.map((p) => ({
          potId: new Id(p.potId),
          percentage: new Percentage(p.value),
        })),
      })
    : new AllocationRule({
        id,
        kind: "fixed",
        pours: input.pours.map((p) => ({
          potId: new Id(p.potId),
          amount: new Money(p.value),
        })),
      });
