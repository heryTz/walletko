import type { Id } from "../shared/value-object/id";
import type { Money } from "../shared/value-object/money";
import type { Percentage } from "../shared/value-object/percentage";

export type PercentagePour = { potId: Id; percentage: Percentage };
export type FixedPour = { potId: Id; amount: Money };

export type AllocationRuleProps =
  | { id: Id; kind: "percentage"; pours: PercentagePour[] }
  | { id: Id; kind: "fixed"; pours: FixedPour[] };

export type Poured = { potId: Id; amount: Money };

export class AllocationRule {
  private props: AllocationRuleProps;

  constructor(params: AllocationRuleProps) {
    const pours: { potId: Id }[] = params.pours;
    if (pours.length === 0) {
      throw new Error("An allocation rule needs at least one pour");
    }
    const duplicated = pours.find(
      (pour, i) => pours.findIndex((p) => p.potId.isEqual(pour.potId)) !== i,
    );
    if (duplicated) {
      throw new Error("A pot appears at most once in an allocation rule");
    }
    if (params.kind === "percentage") {
      const total = params.pours.reduce(
        (sum, pour) => sum + pour.percentage.value,
        0,
      );
      if (total > 100) {
        throw new Error("Percentage pours cannot total more than 100");
      }
    }
    this.props = params;
  }

  pour(available: Money): Poured[] {
    if (this.props.kind === "percentage") {
      return this.props.pours.map((pour) => ({
        potId: pour.potId,
        amount: available.percentOf(pour.percentage),
      }));
    }
    let left = available;
    return this.props.pours.map((pour) => {
      const amount = pour.amount.isLessOrEqualThan(left) ? pour.amount : left;
      left = left.substract(amount);
      return { potId: pour.potId, amount };
    });
  }

  get potIds(): Id[] {
    const pours: { potId: Id }[] = this.props.pours;
    return pours.map((pour) => pour.potId);
  }

  usesPot(potId: Id) {
    return this.potIds.some((id) => id.isEqual(potId));
  }

  withoutPot(potId: Id): AllocationRule | null {
    const props = this.props;
    const pours =
      props.kind === "percentage"
        ? {
            kind: props.kind,
            pours: props.pours.filter((p) => !p.potId.isEqual(potId)),
          }
        : {
            kind: props.kind,
            pours: props.pours.filter((p) => !p.potId.isEqual(potId)),
          };
    return pours.pours.length === 0
      ? null
      : new AllocationRule({ id: props.id, ...pours });
  }

  get data() {
    return { ...this.props };
  }
}
