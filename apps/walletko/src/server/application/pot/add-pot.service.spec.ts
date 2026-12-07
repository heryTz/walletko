import { AddPotService } from "src/server/application/pot/add-pot.service";
import { makePot } from "src/server/domain/pot-collection/pot.factory";
import type { PotRepository } from "src/server/domain/pot-collection/pot.repository";
import type { UnitOfWork } from "src/server/domain/shared/unit-of-work";
import { Id } from "src/server/domain/shared/value-object/id";
import { mockPort } from "tests/helpers/mock-port";

const userId = Id.generate().value;

const setup = () => {
  const defaultPot = makePot({ isDefault: true });
  const potRepo = mockPort<PotRepository>();
  const uow = mockPort<UnitOfWork>();
  potRepo.findAll.mockResolvedValue([defaultPot]);
  const service = new AddPotService({ potRepo, uow });
  return { defaultPot, potRepo, uow, service };
};

describe("AddPotService", () => {
  it("saves only the new pot, with its name and color", async () => {
    const { potRepo, service } = setup();

    const { id } = await service.execute({
      name: "Pot",
      color: "#ff0000",
      userId,
    });

    expect(potRepo.save).toHaveBeenCalledTimes(1);
    const [saved] = potRepo.save.mock.calls[0];
    expect(saved.data.id.value).toBe(id);
    expect(saved.data.name.value).toBe("Pot");
    expect(saved.data.color.value).toBe("#ff0000");
    expect(saved.data.isDefault).toBe(false);
  });

  it("commits the unit of work", async () => {
    const { uow, service } = setup();

    await service.execute({ name: "Pot", color: "#ff0000", userId });

    expect(uow.commit).toHaveBeenCalledTimes(1);
  });
});
