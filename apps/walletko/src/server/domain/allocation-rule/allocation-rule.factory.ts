import type { Pot } from "../pot-collection/pot";
import { Id } from "../shared/value-object/id";
import { Money } from "../shared/value-object/money";
import { Percentage } from "../shared/value-object/percentage";
import type { Tag } from "../tag/tag";
import { AllocationPipe } from "./allocation-pipe";
import { AllocationRule } from "./allocation-rule";
import { Criteria } from "./criteria";

export type RuleSpec = {
  id?: Id;
  kind: "percentage" | "fixed";
  pours: [Pot, number][];
  criteria?: { nameContains?: string; tags?: Tag[] };
};

export function makeAllocationRule({
  id = Id.generate(),
  kind,
  pours,
  criteria: spec = {},
}: RuleSpec) {
  const criteria = new Criteria({
    nameContains: spec.nameContains ?? null,
    tagIds: (spec.tags ?? []).map((tag) => tag.data.id),
  });
  if (kind === "percentage") {
    return new AllocationRule({
      id,
      criteria,
      kind,
      pours: pours.map(([pot, value]) => ({
        potId: pot.data.id,
        percentage: new Percentage(value),
      })),
    });
  }
  return new AllocationRule({
    id,
    criteria,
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
