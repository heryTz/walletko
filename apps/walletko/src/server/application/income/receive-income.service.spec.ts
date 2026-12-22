import { ReceiveIncomeService } from "src/server/application/income/receive-income.service";
import type { AllocationPipeRepository } from "src/server/domain/allocation-rule/allocation-pipe.repository";
import { makeAllocationPipe } from "src/server/domain/allocation-rule/allocation-rule.factory";
import type { IncomeRepository } from "src/server/domain/income/income.repository";
import { makePot } from "src/server/domain/pot-collection/pot.factory";
import type { PotRepository } from "src/server/domain/pot-collection/pot.repository";
import type { UnitOfWork } from "src/server/domain/shared/unit-of-work";
import { Id } from "src/server/domain/shared/value-object/id";
import { mockPort } from "tests/helpers/mock-port";

const userId = Id.generate().value;

const setup = () => {
  const incomeRepo = mockPort<IncomeRepository>();
  const potRepo = mockPort<PotRepository>();
  const pipeRepo = mockPort<AllocationPipeRepository>();
  const uow = mockPort<UnitOfWork>();
  const pot = makePot({ isDefault: true });
  const savings = makePot({});
  potRepo.findAll.mockResolvedValue([pot, savings]);
  pipeRepo.findByUser.mockResolvedValue(makeAllocationPipe([]));
  const service = new ReceiveIncomeService({
    incomeRepo,
    potRepo,
    pipeRepo,
    uow,
  });
  return { incomeRepo, pipeRepo, uow, pot, savings, service };
};

describe("ReceiveIncomeService", () => {
  it("saves the income with its name, amount and tags", async () => {
    const { incomeRepo, service } = setup();

    await service.execute({
      name: "Mission",
      amount: 10000,
      tags: [{ id: Id.generate().value, name: "tag" }],
      userId,
    });

    const [saved] = incomeRepo.save.mock.calls[0];
    expect(saved.data.name.value).toBe("Mission");
    expect(saved.data.amount.rawCents).toBe(10000);
    expect(saved.data.userId.value).toBe(userId);
    expect(saved.data.tags.map((t) => t.data.name.value)).toEqual(["tag"]);
  });

  it("allocates the amount through the user's allocation rules", async () => {
    const { incomeRepo, pipeRepo, pot, savings, service } = setup();
    pipeRepo.findByUser.mockResolvedValue(
      makeAllocationPipe([{ kind: "percentage", pours: [[savings, 40]] }]),
    );

    await service.execute({ name: "Mission", amount: 10000, tags: [], userId });

    const [saved] = incomeRepo.save.mock.calls[0];
    const allocated = saved.data.allocations.map((a) => ({
      potId: a.data.potId.value,
      cents: a.data.amount.rawCents,
    }));
    expect(allocated).toEqual(
      expect.arrayContaining([
        { potId: savings.data.id.value, cents: 4000 },
        { potId: pot.data.id.value, cents: 6000 },
      ]),
    );
  });

  it("saves the income with the provided createdAt", async () => {
    const { incomeRepo, service } = setup();
    const createdAt = new Date("2025-06-01T14:30:00.000Z");

    await service.execute({
      name: "Mission",
      amount: 10000,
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
      amount: 10000,
      tags: [],
      userId,
    });

    const [saved] = incomeRepo.save.mock.calls[0];
    expect(result.id).toBe(saved.data.id.value);
  });

  it("commits the unit of work", async () => {
    const { uow, service } = setup();

    await service.execute({ name: "Mission", amount: 10000, tags: [], userId });

    expect(uow.commit).toHaveBeenCalledTimes(1);
  });
});
