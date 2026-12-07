import { ReceiveIncomeService } from "src/server/application/income/receive-income.service";
import type { IncomeRepository } from "src/server/domain/income/income.repository";
import { makePot } from "src/server/domain/pot-collection/pot.factory";
import type { PotRepository } from "src/server/domain/pot-collection/pot.repository";
import type { UnitOfWork } from "src/server/domain/shared/unit-of-work";
import { Id } from "src/server/domain/shared/value-object/id";
import { Percentage } from "src/server/domain/shared/value-object/percentage";
import { mockPort } from "tests/helpers/mock-port";

const userId = Id.generate().value;

const setup = () => {
  const incomeRepo = mockPort<IncomeRepository>();
  const potRepo = mockPort<PotRepository>();
  const uow = mockPort<UnitOfWork>();
  const pot = makePot({ percentage: new Percentage(100), isDefault: true });
  potRepo.findAll.mockResolvedValue([pot]);
  const service = new ReceiveIncomeService({ incomeRepo, potRepo, uow });
  return { incomeRepo, uow, pot, service };
};

describe("ReceiveIncomeService", () => {
  it("saves the income with its name, amount and tags", async () => {
    const { incomeRepo, service } = setup();

    await service.execute({
      name: "Mission",
      amount: 100,
      tags: [{ id: Id.generate().value, name: "tag" }],
      userId,
    });

    const [saved] = incomeRepo.save.mock.calls[0];
    expect(saved.data.name.value).toBe("Mission");
    expect(saved.data.amount.value).toBe(100);
    expect(saved.data.userId.value).toBe(userId);
    expect(saved.data.tags.map((t) => t.data.name.value)).toEqual(["tag"]);
  });

  it("allocates the amount across the user's pots", async () => {
    const { incomeRepo, pot, service } = setup();

    await service.execute({ name: "Mission", amount: 100, tags: [], userId });

    const [saved] = incomeRepo.save.mock.calls[0];
    expect(saved.data.allocations).toHaveLength(1);
    expect(saved.data.allocations[0].data.potId.value).toBe(pot.data.id.value);
    expect(saved.data.allocations[0].data.amount.value).toBe(100);
  });

  it("saves the income with the provided createdAt", async () => {
    const { incomeRepo, service } = setup();
    const createdAt = new Date("2025-06-01T14:30:00.000Z");

    await service.execute({
      name: "Mission",
      amount: 100,
      tags: [],
      userId,
      createdAt,
    });

    const [saved] = incomeRepo.save.mock.calls[0];
    expect(saved.data.createdAt.value).toEqual(createdAt);
  });

  it("returns the id of the saved income", async () => {
    const { incomeRepo, service } = setup();

    const result = await service.execute({
      name: "Mission",
      amount: 100,
      tags: [],
      userId,
    });

    const [saved] = incomeRepo.save.mock.calls[0];
    expect(result.id).toBe(saved.data.id.value);
  });

  it("commits the unit of work", async () => {
    const { uow, service } = setup();

    await service.execute({ name: "Mission", amount: 100, tags: [], userId });

    expect(uow.commit).toHaveBeenCalledTimes(1);
  });
});
