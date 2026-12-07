import type { PotRepository } from "src/server/domain/pot-collection/pot.repository";
import { PotCollection } from "src/server/domain/pot-collection/pot-collection";
import type { UnitOfWork } from "src/server/domain/shared/unit-of-work";
import { Color } from "src/server/domain/shared/value-object/color";
import { Id } from "src/server/domain/shared/value-object/id";
import { Name } from "src/server/domain/shared/value-object/name";

type AddPotCommand = {
  name: string;
  color: string;
  userId: string;
};

export class AddPotService {
  constructor(
    private ctx: {
      potRepo: PotRepository;
      uow: UnitOfWork;
    },
  ) {}

  async execute(cmd: AddPotCommand) {
    const userId = new Id(cmd.userId);
    const pots = await this.ctx.potRepo.findAll(userId);
    const potCollection = new PotCollection({ pots });
    const newPot = potCollection.addPot(
      new Name(cmd.name),
      new Color(cmd.color),
      userId,
    );
    await this.ctx.potRepo.save(newPot);
    await this.ctx.uow.commit();
    return { id: newPot.data.id.value };
  }
}
