import { UpdateExpenseService } from "src/server/application/expense/update-expense.service";
import { makeExpense } from "src/server/domain/expense/expense.factory";
import type { ExpenseRepository } from "src/server/domain/expense/expense.repository";
import type { UnitOfWork } from "src/server/domain/shared/unit-of-work";
import { Id } from "src/server/domain/shared/value-object/id";
import { Money } from "src/server/domain/shared/value-object/money";
import { mockPort } from "tests/helpers/mock-port";

const userId = Id.generate().value;

const setup = () => {
  const expense = makeExpense({
    userId: new Id(userId),
    amount: new Money(100000),
  });
  const expenseRepo = mockPort<ExpenseRepository>();
  const uow = mockPort<UnitOfWork>();
  expenseRepo.findOne.mockResolvedValue(expense);
  const service = new UpdateExpenseService({ expenseRepo, uow });
  return { expense, expenseRepo, uow, service };
};

describe("UpdateExpenseService", () => {
  it("updates the expense's name, date and tags", async () => {
    const { expense, expenseRepo, service } = setup();
    const newDate = new Date("2025-06-01");

    await service.execute({
      id: expense.data.id.value,
      name: "Updated Name",
      date: newDate,
      tags: [{ id: Id.generate().value, name: "food" }],
      userId,
    });

    const [updated] = expenseRepo.update.mock.calls[0];
    expect(updated.data.id.value).toBe(expense.data.id.value);
    expect(updated.data.name.value).toBe("Updated Name");
    expect(updated.data.createdAt.value).toEqual(newDate);
    expect(updated.data.tags.map((t) => t.data.name.value)).toEqual(["food"]);
  });

  it("keeps the amount unchanged", async () => {
    const { expense, expenseRepo, service } = setup();

    await service.execute({
      id: expense.data.id.value,
      name: "Updated",
      date: new Date(),
      tags: [],
      userId,
    });

    const [updated] = expenseRepo.update.mock.calls[0];
    expect(updated.data.amount.rawCents).toBe(100000);
  });

  it("commits the unit of work", async () => {
    const { expense, uow, service } = setup();

    await service.execute({
      id: expense.data.id.value,
      name: "Updated",
      date: new Date(),
      tags: [],
      userId,
    });

    expect(uow.commit).toHaveBeenCalledTimes(1);
  });

  it("throws without updating when the expense is not found", async () => {
    const { expenseRepo, uow, service } = setup();
    expenseRepo.findOne.mockResolvedValue(null);

    await expect(
      service.execute({
        id: Id.generate().value,
        name: "Ghost",
        date: new Date(),
        tags: [],
        userId,
      }),
    ).rejects.toThrow("Expense not found");
    expect(expenseRepo.update).not.toHaveBeenCalled();
    expect(uow.commit).not.toHaveBeenCalled();
  });
});
