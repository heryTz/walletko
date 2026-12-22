import { CancelExpenseService } from "src/server/application/expense/cancel-expense.service";
import type { Expense } from "src/server/domain/expense/expense";
import { makeExpense } from "src/server/domain/expense/expense.factory";
import type { ExpenseRepository } from "src/server/domain/expense/expense.repository";
import { makeExpenseAllocation } from "src/server/domain/expense/expense-allocation.factory";
import type { ExpenseCancellationRepository } from "src/server/domain/expense/expense-cancellation.repository";
import type { Pot } from "src/server/domain/pot-collection/pot";
import { makePot } from "src/server/domain/pot-collection/pot.factory";
import type { PotRepository } from "src/server/domain/pot-collection/pot.repository";
import type { UnitOfWork } from "src/server/domain/shared/unit-of-work";
import { Datetime } from "src/server/domain/shared/value-object/datetime";
import { Id } from "src/server/domain/shared/value-object/id";
import { Money } from "src/server/domain/shared/value-object/money";
import { mockPort } from "tests/helpers/mock-port";

const userId = Id.generate().value;

const setup = ({ expense, pots }: { expense: Expense | null; pots: Pot[] }) => {
  const expenseRepo = mockPort<ExpenseRepository>();
  const potRepo = mockPort<PotRepository>();
  const cancellationRepo = mockPort<ExpenseCancellationRepository>();
  const uow = mockPort<UnitOfWork>();
  expenseRepo.findOne.mockResolvedValue(expense);
  potRepo.findAllWithArchived.mockResolvedValue(pots);
  const service = new CancelExpenseService({
    expenseRepo,
    potRepo,
    cancellationRepo,
    uow,
  });
  return { expenseRepo, cancellationRepo, uow, service };
};

const savedLines = (
  cancellationRepo: ReturnType<typeof setup>["cancellationRepo"],
) =>
  cancellationRepo.save.mock.calls[0][0].data.lines.map((l) => ({
    potId: l.potId.value,
    amount: l.amount.rawCents,
  }));

const archived = () => new Datetime("2026-02-01");

describe("CancelExpenseService", () => {
  it("marks the expense canceled for the user", async () => {
    const defaultPot = makePot({ isDefault: true });
    const expense = makeExpense({});
    const { expenseRepo, service } = setup({ expense, pots: [defaultPot] });

    await service.execute({ expenseId: expense.data.id.value, userId });

    const [canceledId, ownerId] = expenseRepo.markCanceled.mock.calls[0];
    expect(canceledId.value).toBe(expense.data.id.value);
    expect(ownerId.value).toBe(userId);
  });

  it("saves a cancellation refunding each pot", async () => {
    const defaultPot = makePot({ isDefault: true });
    const potA = makePot({});
    const potB = makePot({});
    const expense = makeExpense({
      allocations: [
        makeExpenseAllocation({ potId: potA.data.id, amount: new Money(5000) }),
        makeExpenseAllocation({ potId: potB.data.id, amount: new Money(2500) }),
      ],
    });
    const { cancellationRepo, service } = setup({
      expense,
      pots: [defaultPot, potA, potB],
    });

    await service.execute({ expenseId: expense.data.id.value, userId });

    const [saved] = cancellationRepo.save.mock.calls[0];
    expect(saved.data.cancelsTransactionId.value).toBe(expense.data.id.value);
    expect(savedLines(cancellationRepo)).toEqual(
      expect.arrayContaining([
        { potId: potA.data.id.value, amount: 5000 },
        { potId: potB.data.id.value, amount: 2500 },
      ]),
    );
    expect(savedLines(cancellationRepo)).toHaveLength(2);
  });

  it("commits the unit of work", async () => {
    const defaultPot = makePot({ isDefault: true });
    const expense = makeExpense({});
    const { uow, service } = setup({ expense, pots: [defaultPot] });

    await service.execute({ expenseId: expense.data.id.value, userId });

    expect(uow.commit).toHaveBeenCalledTimes(1);
  });

  it("redirects an archived pot's refund to the default pot", async () => {
    const defaultPot = makePot({ isDefault: true });
    const livePot = makePot({});
    const archivedPot = makePot({ archivedAt: archived() });
    const expense = makeExpense({
      allocations: [
        makeExpenseAllocation({
          potId: livePot.data.id,
          amount: new Money(5000),
        }),
        makeExpenseAllocation({
          potId: archivedPot.data.id,
          amount: new Money(2500),
        }),
      ],
    });
    const { cancellationRepo, service } = setup({
      expense,
      pots: [defaultPot, livePot, archivedPot],
    });

    await service.execute({ expenseId: expense.data.id.value, userId });

    expect(savedLines(cancellationRepo)).toEqual(
      expect.arrayContaining([
        { potId: livePot.data.id.value, amount: 5000 },
        { potId: defaultPot.data.id.value, amount: 2500 },
      ]),
    );
    expect(savedLines(cancellationRepo)).toHaveLength(2);
  });

  it("merges refunds from multiple archived pots into a single default-pot line", async () => {
    const defaultPot = makePot({ isDefault: true });
    const archivedA = makePot({ archivedAt: archived() });
    const archivedB = makePot({ archivedAt: archived() });
    const expense = makeExpense({
      allocations: [
        makeExpenseAllocation({
          potId: archivedA.data.id,
          amount: new Money(5000),
        }),
        makeExpenseAllocation({
          potId: archivedB.data.id,
          amount: new Money(2500),
        }),
      ],
    });
    const { cancellationRepo, service } = setup({
      expense,
      pots: [defaultPot, archivedA, archivedB],
    });

    await service.execute({ expenseId: expense.data.id.value, userId });

    expect(savedLines(cancellationRepo)).toEqual([
      { potId: defaultPot.data.id.value, amount: 7500 },
    ]);
  });

  it("throws without writing when the expense does not exist", async () => {
    const { expenseRepo, cancellationRepo, uow, service } = setup({
      expense: null,
      pots: [makePot({ isDefault: true })],
    });

    await expect(
      service.execute({ expenseId: Id.generate().value, userId }),
    ).rejects.toThrow("Expense not found");
    expect(expenseRepo.markCanceled).not.toHaveBeenCalled();
    expect(cancellationRepo.save).not.toHaveBeenCalled();
    expect(uow.commit).not.toHaveBeenCalled();
  });

  it("throws without writing when the user has no default pot", async () => {
    const expense = makeExpense({});
    const { expenseRepo, cancellationRepo, uow, service } = setup({
      expense,
      pots: [makePot({})],
    });

    await expect(
      service.execute({ expenseId: expense.data.id.value, userId }),
    ).rejects.toThrow("Default pot not found");
    expect(expenseRepo.markCanceled).not.toHaveBeenCalled();
    expect(cancellationRepo.save).not.toHaveBeenCalled();
    expect(uow.commit).not.toHaveBeenCalled();
  });
});
