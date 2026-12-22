import { UpdateIncomeService } from "src/server/application/income/update-income.service";
import { makeIncome } from "src/server/domain/income/income.factory";
import type { IncomeRepository } from "src/server/domain/income/income.repository";
import type { UnitOfWork } from "src/server/domain/shared/unit-of-work";
import { Id } from "src/server/domain/shared/value-object/id";
import { Money } from "src/server/domain/shared/value-object/money";
import { Name } from "src/server/domain/shared/value-object/name";
import { mockPort } from "tests/helpers/mock-port";

const userId = Id.generate().value;

const setup = () => {
  const income = makeIncome({
    name: new Name("Original"),
    amount: new Money(30000),
    userId: new Id(userId),
  });
  const incomeRepo = mockPort<IncomeRepository>();
  const uow = mockPort<UnitOfWork>();
  incomeRepo.findOne.mockResolvedValue(income);
  const service = new UpdateIncomeService({ incomeRepo, uow });
  return { income, incomeRepo, uow, service };
};

describe("UpdateIncomeService", () => {
  it("updates the name, date and tags of the income", async () => {
    const { income, incomeRepo, service } = setup();
    const newDate = new Date("2025-06-01");

    await service.execute({
      id: income.data.id.value,
      name: "Updated Name",
      date: newDate,
      tags: [{ id: Id.generate().value, name: "salary" }],
      userId,
    });

    const [updated] = incomeRepo.update.mock.calls[0];
    expect(updated.data.id.value).toBe(income.data.id.value);
    expect(updated.data.name.value).toBe("Updated Name");
    expect(updated.data.createdAt.value).toEqual(newDate);
    expect(updated.data.tags.map((t) => t.data.name.value)).toEqual(["salary"]);
  });

  it("keeps the amount unchanged", async () => {
    const { income, incomeRepo, service } = setup();

    await service.execute({
      id: income.data.id.value,
      name: "Updated",
      date: new Date(),
      tags: [],
      userId,
    });

    const [updated] = incomeRepo.update.mock.calls[0];
    expect(updated.data.amount.rawCents).toBe(30000);
  });

  it("commits the unit of work", async () => {
    const { income, uow, service } = setup();

    await service.execute({
      id: income.data.id.value,
      name: "Updated",
      date: new Date(),
      tags: [],
      userId,
    });

    expect(uow.commit).toHaveBeenCalledTimes(1);
  });

  it("throws without writing when the income is not found", async () => {
    const { incomeRepo, uow, service } = setup();
    incomeRepo.findOne.mockResolvedValue(null);

    await expect(
      service.execute({
        id: Id.generate().value,
        name: "Ghost",
        date: new Date(),
        tags: [],
        userId,
      }),
    ).rejects.toThrow("Income not found");
    expect(incomeRepo.update).not.toHaveBeenCalled();
    expect(uow.commit).not.toHaveBeenCalled();
  });
});
