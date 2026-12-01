import { EditAllocationService } from "src/server/application/pot/edit-allocation.service";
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
  const service = new EditAllocationService({ potRepo, uow });
  return { pot, other, potRepo, uow, service };
};

describe("EditAllocationService", () => {
  it("saves every pot with its new percentage", async () => {
    const { pot, other, potRepo, service } = setup();

    await service.execute({
      allPots: [
        { id: pot.data.id.value, percentage: 70 },
        { id: other.data.id.value, percentage: 30 },
      ],
      userId,
    });

    const saved = potRepo.save.mock.calls.map(([p]) => ({
      id: p.data.id.value,
      percentage: p.data.percentage.value,
    }));
    expect(saved).toEqual(
      expect.arrayContaining([
        { id: pot.data.id.value, percentage: 70 },
        { id: other.data.id.value, percentage: 30 },
      ]),
    );
  });

  it("commits the unit of work once", async () => {
    const { pot, other, uow, service } = setup();

    await service.execute({
      allPots: [
        { id: pot.data.id.value, percentage: 60 },
        { id: other.data.id.value, percentage: 40 },
      ],
      userId,
    });

    expect(uow.commit).toHaveBeenCalledTimes(1);
  });
});
