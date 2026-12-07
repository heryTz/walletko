import type { Pot } from "../pot-collection/pot";
import { Datetime } from "../shared/value-object/datetime";
import { Id } from "../shared/value-object/id";
import type { Money } from "../shared/value-object/money";
import type { Name } from "../shared/value-object/name";
import type { Tag } from "../tag/tag";
import { PotAllocation } from "./pot-allocation";

type IncomeProps = {
  id: Id;
  name: Name;
  amount: Money;
  userId: Id;
  createdAt: Datetime;
  updatedAt: Datetime | null;
  tags: Tag[];
  allocations: PotAllocation[];
};

export class Income {
  private props: IncomeProps;

  constructor(params: IncomeProps) {
    this.props = params;
  }

  static create(params: {
    name: Name;
    amount: Money;
    tags: Tag[];
    pots: Pot[];
    userId: Id;
    createdAt?: Datetime;
  }) {
    const defaultPot = params.pots.find((pot) => pot.data.isDefault);
    if (!defaultPot) {
      throw new Error("No default pot provided");
    }
    const incomeId = Id.generate();
    const allocate = (pot: Pot, amount: Money) =>
      new PotAllocation({
        id: Id.generate(),
        incomeId,
        potId: pot.data.id,
        amount,
        createdAt: Datetime.now(),
        updatedAt: null,
      });
    const otherAllocations = params.pots
      .filter((pot) => pot !== defaultPot)
      .map((pot) =>
        allocate(pot, params.amount.percentOf(pot.data.percentage)),
      );
    const remainder = otherAllocations.reduce(
      (left, allocation) => left.substract(allocation.data.amount),
      params.amount,
    );
    const allocations = [allocate(defaultPot, remainder), ...otherAllocations];
    return new Income({
      id: incomeId,
      name: params.name,
      amount: params.amount,
      userId: params.userId,
      tags: params.tags,
      allocations,
      createdAt: params.createdAt ?? Datetime.now(),
      updatedAt: null,
    });
  }

  update(params: { name: Name; date: Datetime; tags: Tag[] }): void {
    this.props.name = params.name;
    this.props.createdAt = params.date;
    this.props.tags = params.tags;
    this.props.updatedAt = Datetime.now();
  }

  get data() {
    return { ...this.props };
  }
}
