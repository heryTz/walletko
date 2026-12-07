import type { Pot } from "../pot-collection/pot";
import { Id } from "../shared/value-object/id";
import { Money } from "../shared/value-object/money";
import { Percentage } from "../shared/value-object/percentage";
import { AllocationPipe } from "./allocation-pipe";
import { AllocationRule } from "./allocation-rule";

export type RuleSpec = {
  id?: Id;
  kind: "percentage" | "fixed";
  pours: [Pot, number][];
};

export function makeAllocationRule({
  id = Id.generate(),
  kind,
  pours,
}: RuleSpec) {
  if (kind === "percentage") {
    return new AllocationRule({
      id,
      kind,
      pours: pours.map(([pot, value]) => ({
        potId: pot.data.id,
        percentage: new Percentage(value),
      })),
    });
  }
  return new AllocationRule({
    id,
    kind,
    pours: pours.map(([pot, value]) => ({
      potId: pot.data.id,
      amount: new Money(value),
    })),
  });
}

export function makeAllocationPipe(
  rules: RuleSpec[],
  userId: Id = Id.generate(),
) {
  return new AllocationPipe({ userId, rules: rules.map(makeAllocationRule) });
}
