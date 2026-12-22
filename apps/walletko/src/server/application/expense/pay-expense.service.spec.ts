import { PayExpenseService } from "src/server/application/expense/pay-expense.service";
import type { ExpenseRepository } from "src/server/domain/expense/expense.repository";
import { makePotSnapshot } from "src/server/domain/pot-collection/pot.factory";
import type { PotRepository } from "src/server/domain/pot-collection/pot.repository";
import type { UnitOfWork } from "src/server/domain/shared/unit-of-work";
import { Id } from "src/server/domain/shared/value-object/id";
import { Money } from "src/server/domain/shared/value-object/money";
import { mockPort } from "tests/helpers/mock-port";

const userId = Id.generate().value;

const setup = () => {
  const snapshot = makePotSnapshot({ balance: new Money(2000) });
  const potRepo = mockPort<PotRepository>();
  const expenseRepo = mockPort<ExpenseRepository>();
  const uow = mockPort<UnitOfWork>();
  potRepo.findSnapshot.mockResolvedValue([snapshot]);
  const service = new PayExpenseService({ uow, potRepo, expenseRepo });
  return { potId: snapshot.data.pot.data.id.value, expenseRepo, uow, service };
};

describe("PayExpenseService", () => {
  it("saves the expense with its name, tags and allocations", async () => {
    const { potId, expenseRepo, service } = setup();

    await service.execute({
      name: "Car",
      drawFrom: [{ potId, amount: 1000 }],
      tags: [{ id: Id.generate().value, name: "tag1" }],
      userId,
    });

    const [saved] = expenseRepo.save.mock.calls[0];
    expect(saved.data.name.value).toBe("Car");
    expect(saved.data.userId.value).toBe(userId);
    expect(saved.data.tags.map((t) => t.data.name.value)).toEqual(["tag1"]);
    expect(
      saved.data.allocations.map((a) => ({
        potId: a.data.potId.value,
        amount: a.data.amount.rawCents,
      })),
    ).toEqual([{ potId, amount: 1000 }]);
  });

  it("returns the id of the saved expense", async () => {
    const { potId, expenseRepo, service } = setup();

    const result = await service.execute({
      name: "Car",
      drawFrom: [{ potId, amount: 1000 }],
      tags: [],
      userId,
    });

    const [saved] = expenseRepo.save.mock.calls[0];
    expect(result).toEqual({ id: saved.data.id.value });
  });

  it("commits the unit of work", async () => {
    const { potId, uow, service } = setup();

    await service.execute({
      name: "Car",
      drawFrom: [{ potId, amount: 1000 }],
      tags: [],
      userId,
    });

    expect(uow.commit).toHaveBeenCalledTimes(1);
  });

  it("throws without saving when no pot is drawn from", async () => {
    const { expenseRepo, uow, service } = setup();

    await expect(
      service.execute({ name: "Car", drawFrom: [], tags: [], userId }),
    ).rejects.toThrow("Expense requires at least one pot to draw from");
    expect(expenseRepo.save).not.toHaveBeenCalled();
    expect(uow.commit).not.toHaveBeenCalled();
  });

  it("throws without saving when the pot balance is insufficient", async () => {
    const { potId, expenseRepo, uow, service } = setup();

    await expect(
      service.execute({
        name: "Car",
        drawFrom: [{ potId, amount: 3000 }],
        tags: [],
        userId,
      }),
    ).rejects.toThrow("insufficient balance");
    expect(expenseRepo.save).not.toHaveBeenCalled();
    expect(uow.commit).not.toHaveBeenCalled();
  });
});
