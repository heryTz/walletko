import type { Pot } from "../pot-collection/pot";
import type { Id } from "../shared/value-object/id";
import type { Money } from "../shared/value-object/money";
import type { AllocationRule, Poured } from "./allocation-rule";

type AllocationPipeProps = {
  userId: Id;
  rules: AllocationRule[];
};

export class AllocationPipe {
  private props: AllocationPipeProps;

  constructor(params: AllocationPipeProps) {
    this.props = params;
  }

  allocate(amount: Money, defaultPotId: Id): Poured[] {
    const merged: Poured[] = [];
    const add = ({ potId, amount }: Poured) => {
      const existing = merged.find((m) => m.potId.isEqual(potId));
      if (existing) existing.amount = existing.amount.add(amount);
      else merged.push({ potId, amount });
    };
    let left = amount;
    for (const rule of this.props.rules) {
      for (const poured of rule.pour(left)) {
        left = left.substract(poured.amount);
        add(poured);
      }
    }
    add({ potId: defaultPotId, amount: left });
    return merged.filter(
      (m) => m.potId.isEqual(defaultPotId) || m.amount.rawCents > 0,
    );
  }

  addRule(rule: AllocationRule, activePots: Pot[]) {
    this.assertPotsActive(rule, activePots);
    this.props.rules.push(rule);
  }

  replaceRule(rule: AllocationRule, activePots: Pot[]) {
    const index = this.indexOf(rule.data.id);
    this.assertPotsActive(rule, activePots);
    this.props.rules[index] = rule;
  }

  deleteRule(ruleId: Id) {
    this.props.rules.splice(this.indexOf(ruleId), 1);
  }

  reorder(ruleIds: Id[]) {
    const rules = ruleIds.map((id) => this.props.rules[this.indexOf(id)]);
    if (
      rules.length !== this.props.rules.length ||
      new Set(rules).size !== rules.length
    ) {
      throw new Error("The order must list every allocation rule once");
    }
    this.props.rules = rules;
  }

  removePot(potId: Id) {
    this.props.rules = this.props.rules.flatMap((rule) => {
      if (!rule.usesPot(potId)) return [rule];
      const remaining = rule.withoutPot(potId);
      return remaining ? [remaining] : [];
    });
  }

  private indexOf(ruleId: Id) {
    const index = this.props.rules.findIndex((r) => r.data.id.isEqual(ruleId));
    if (index === -1) throw new Error("Allocation rule not found");
    return index;
  }

  private assertPotsActive(rule: AllocationRule, activePots: Pot[]) {
    const missing = rule.potIds.find(
      (potId) => !activePots.some((pot) => pot.data.id.isEqual(potId)),
    );
    if (missing) throw new Error("Pot not found");
  }

  get data() {
    return { ...this.props, rules: [...this.props.rules] };
  }
}
