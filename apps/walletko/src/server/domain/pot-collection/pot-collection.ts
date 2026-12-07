import type { Color } from "../shared/value-object/color";
import { Datetime } from "../shared/value-object/datetime";
import { Id } from "../shared/value-object/id";
import type { Name } from "../shared/value-object/name";
import { Pot } from "./pot";

export class PotCollection {
  private pots: Pot[];

  constructor(params: { pots: Pot[] }) {
    if (params.pots.length === 0)
      throw new Error("Cannot create pot collection with empty pot");
    this.pots = params.pots;
  }

  addPot(name: Name, color: Color, userId: Id) {
    const newPot = new Pot({
      id: Id.generate(),
      name,
      color,
      isDefault: false,
      userId,
      createdAt: Datetime.now(),
      updatedAt: null,
      archivedAt: null,
    });
    this.pots.push(newPot);

    return newPot;
  }

  archivePot(potId: Id) {
    const pot = this.pots.find((p) => p.data.id.isEqual(potId));
    if (!pot) throw new Error("Pot not found");
    if (pot.data.isDefault) throw new Error("Cannot archive the default pot");
    pot.archive();
  }

  get potsData() {
    return this.pots;
  }
}
