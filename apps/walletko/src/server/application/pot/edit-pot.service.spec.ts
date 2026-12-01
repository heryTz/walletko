import { EditPotService } from "src/server/application/pot/edit-pot.service";
import { makePot } from "src/server/domain/pot-collection/pot.factory";
import type { PotRepository } from "src/server/domain/pot-collection/pot.repository";
import type { UnitOfWork } from "src/server/domain/shared/unit-of-work";
import { Id } from "src/server/domain/shared/value-object/id";
import { Percentage } from "src/server/domain/shared/value-object/percentage";
import { mockPort } from "tests/helpers/mock-port";

const userId = Id.generate().value;

const setup = () => {
  const pot = makePot({ percentage: new Percentage(60) });
  const other = makePot({ percentage: new Percentage(40) });
  const potRepo = mockPort<PotRepository>();
  const uow = mockPort<UnitOfWork>();
  potRepo.findAll.mockResolvedValue([pot, other]);
  const service = new EditPotService({ potRepo, uow });
  return { pot, potRepo, uow, service };
};

describe("EditPotService", () => {
  it("saves the target pot with its new name", async () => {
    const { pot, potRepo, service } = setup();

    await service.execute({
      potId: pot.data.id.value,
      name: "Renamed",
      color: pot.data.color.value,
      userId,
    });

    const [saved] = potRepo.save.mock.calls[0];
    expect(saved.data.id.value).toBe(pot.data.id.value);
    expect(saved.data.name.value).toBe("Renamed");
  });

  it("saves the target pot with its new color", async () => {
    const { pot, potRepo, service } = setup();

    await service.execute({
      potId: pot.data.id.value,
      name: pot.data.name.value,
      color: "#ff0000",
      userId,
    });

    const [saved] = potRepo.save.mock.calls[0];
    expect(saved.data.id.value).toBe(pot.data.id.value);
    expect(saved.data.color.value).toBe("#ff0000");
  });

  it("commits the unit of work once", async () => {
    const { pot, uow, service } = setup();

    await service.execute({
      potId: pot.data.id.value,
      name: pot.data.name.value,
      color: pot.data.color.value,
      userId,
    });

    expect(uow.commit).toHaveBeenCalledTimes(1);
  });

  it("throws without saving when the pot is not found", async () => {
    const { potRepo, service } = setup();

    await expect(
      service.execute({
        potId: Id.generate().value,
        name: "Renamed",
        color: "#ff0000",
        userId,
      }),
    ).rejects.toThrow("Pot not found");
    expect(potRepo.save).not.toHaveBeenCalled();
  });
});
