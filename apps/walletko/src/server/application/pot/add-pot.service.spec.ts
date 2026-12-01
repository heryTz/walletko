import { AddPotService } from "src/server/application/pot/add-pot.service";
import { makePot } from "src/server/domain/pot-collection/pot.factory";
import type { PotRepository } from "src/server/domain/pot-collection/pot.repository";
import type { UnitOfWork } from "src/server/domain/shared/unit-of-work";
import { Id } from "src/server/domain/shared/value-object/id";
import { Percentage } from "src/server/domain/shared/value-object/percentage";
import { mockPort } from "tests/helpers/mock-port";

const userId = Id.generate().value;

const setup = () => {
  const defaultPot = makePot({
    percentage: new Percentage(100),
    isDefault: true,
  });
  const potRepo = mockPort<PotRepository>();
  const uow = mockPort<UnitOfWork>();
  potRepo.findAll.mockResolvedValue([defaultPot]);
  const service = new AddPotService({ potRepo, uow });
  return { defaultPot, potRepo, uow, service };
};

describe("AddPotService", () => {
  it("saves the new pot with its name, color and percentage", async () => {
    const { defaultPot, potRepo, service } = setup();

    const { id } = await service.execute({
      name: "Pot",
      percentage: 10,
      color: "#ff0000",
      otherPots: [{ id: defaultPot.data.id.value, percentage: 90 }],
      userId,
    });

    const saved = potRepo.save.mock.calls
      .map(([pot]) => pot)
      .find((pot) => pot.data.id.value === id);
    expect(saved?.data.name.value).toBe("Pot");
    expect(saved?.data.percentage.value).toBe(10);
    expect(saved?.data.color.value).toBe("#ff0000");
    expect(saved?.data.isDefault).toBe(false);
  });

  it("saves the other pots with their adjusted percentages", async () => {
    const { defaultPot, potRepo, service } = setup();

    await service.execute({
      name: "Pot",
      percentage: 10,
      color: "#ff0000",
      otherPots: [{ id: defaultPot.data.id.value, percentage: 90 }],
      userId,
    });

    const saved = potRepo.save.mock.calls
      .map(([pot]) => pot)
      .find((pot) => pot.data.id.isEqual(defaultPot.data.id));
    expect(saved?.data.percentage.value).toBe(90);
  });

  it("commits the unit of work", async () => {
    const { defaultPot, uow, service } = setup();

    await service.execute({
      name: "Pot",
      percentage: 10,
      color: "#ff0000",
      otherPots: [{ id: defaultPot.data.id.value, percentage: 90 }],
      userId,
    });

    expect(uow.commit).toHaveBeenCalledTimes(1);
  });
});
