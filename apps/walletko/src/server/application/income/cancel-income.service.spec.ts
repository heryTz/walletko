import { CancelIncomeService } from "src/server/application/income/cancel-income.service";
import { CancelIncomeBlockedError } from "src/server/domain/income/cancel-income-blocked.error";
import type { Income } from "src/server/domain/income/income";
import { makeIncome } from "src/server/domain/income/income.factory";
import type { IncomeRepository } from "src/server/domain/income/income.repository";
import type { IncomeCancellationRepository } from "src/server/domain/income/income-cancellation.repository";
import { makePotAllocation } from "src/server/domain/income/pot-allocation.factory";
import type { Pot } from "src/server/domain/pot-collection/pot";
import {
  makePot,
  makePotSnapshot,
} from "src/server/domain/pot-collection/pot.factory";
import type { PotRepository } from "src/server/domain/pot-collection/pot.repository";
import type { PotSnapshot } from "src/server/domain/pot-collection/value-object/pot-snapshot";
import type { UnitOfWork } from "src/server/domain/shared/unit-of-work";
import { Datetime } from "src/server/domain/shared/value-object/datetime";
import { Id } from "src/server/domain/shared/value-object/id";
import { Money } from "src/server/domain/shared/value-object/money";
import { Name } from "src/server/domain/shared/value-object/name";
import { mockPort } from "tests/helpers/mock-port";

const userId = Id.generate().value;

const setup = ({
  income = null,
  snapshots = [],
  pots = [],
}: {
  income?: Income | null;
  snapshots?: PotSnapshot[];
  pots?: Pot[];
} = {}) => {
  const incomeRepo = mockPort<IncomeRepository>();
  const potRepo = mockPort<PotRepository>();
  const cancellationRepo = mockPort<IncomeCancellationRepository>();
  const uow = mockPort<UnitOfWork>();
  incomeRepo.findOne.mockResolvedValue(income);
  potRepo.findSnapshot.mockResolvedValue(snapshots);
  potRepo.findAllWithArchived.mockResolvedValue(pots);
  const service = new CancelIncomeService({
    incomeRepo,
    potRepo,
    cancellationRepo,
    uow,
  });
  return { incomeRepo, cancellationRepo, uow, service };
};

describe("CancelIncomeService", () => {
  it("throws when the income does not exist", async () => {
    const { service } = setup();

    await expect(
      service.execute({ incomeId: Id.generate().value, userId }),
    ).rejects.toThrow("Income not found");
  });

  describe("when every funded pot still holds its allocation", () => {
    const potA = makePot({ name: new Name("Pot 1") });
    const potB = makePot({ name: new Name("Pot 2") });
    const income = makeIncome({
      allocations: [
        makePotAllocation({ potId: potA.data.id, amount: new Money(5000) }),
        makePotAllocation({ potId: potB.data.id, amount: new Money(2500) }),
      ],
    });
    const snapshots = [
      makePotSnapshot({ pot: potA, balance: new Money(5000) }),
      makePotSnapshot({ pot: potB, balance: new Money(2500) }),
    ];

    it("marks the income canceled", async () => {
      const { incomeRepo, service } = setup({ income, snapshots });

      await service.execute({ incomeId: income.data.id.value, userId });

      const [canceledId, ownerId] = incomeRepo.markCanceled.mock.calls[0];
      expect(canceledId.value).toBe(income.data.id.value);
      expect(ownerId.value).toBe(userId);
    });

    it("records a take-back line per funded pot", async () => {
      const { cancellationRepo, service } = setup({ income, snapshots });

      await service.execute({ incomeId: income.data.id.value, userId });

      const [saved] = cancellationRepo.save.mock.calls[0];
      expect(saved.data.cancelsTransactionId.value).toBe(income.data.id.value);
      const lines = saved.data.lines
        .map((l) => ({ potId: l.potId.value, amount: l.amount.rawCents }))
        .sort((a, b) => a.potId.localeCompare(b.potId));
      const expected = [
        { potId: potA.data.id.value, amount: 5000 },
        { potId: potB.data.id.value, amount: 2500 },
      ].sort((a, b) => a.potId.localeCompare(b.potId));
      expect(lines).toEqual(expected);
    });

    it("commits the unit of work", async () => {
      const { uow, service } = setup({ income, snapshots });

      await service.execute({ incomeId: income.data.id.value, userId });

      expect(uow.commit).toHaveBeenCalledTimes(1);
    });
  });

  it("allows cancellation at the exact floor (balance equals allocation)", async () => {
    const pot = makePot({});
    const income = makeIncome({
      allocations: [
        makePotAllocation({ potId: pot.data.id, amount: new Money(5000) }),
      ],
    });
    const { incomeRepo, service } = setup({
      income,
      snapshots: [makePotSnapshot({ pot, balance: new Money(5000) })],
    });

    await service.execute({ incomeId: income.data.id.value, userId });

    expect(incomeRepo.markCanceled).toHaveBeenCalledTimes(1);
  });

  it("blocks without writing when a live pot was spent below its allocation", async () => {
    const pot = makePot({ name: new Name("Groceries") });
    const income = makeIncome({
      allocations: [
        makePotAllocation({ potId: pot.data.id, amount: new Money(5000) }),
      ],
    });
    const { incomeRepo, cancellationRepo, uow, service } = setup({
      income,
      snapshots: [makePotSnapshot({ pot, balance: new Money(800) })],
    });

    const promise = service.execute({ incomeId: income.data.id.value, userId });

    await expect(promise).rejects.toBeInstanceOf(CancelIncomeBlockedError);
    await expect(promise).rejects.toMatchObject({
      pots: [{ name: "Groceries", shortfall: 4200 }],
    });
    expect(incomeRepo.markCanceled).not.toHaveBeenCalled();
    expect(cancellationRepo.save).not.toHaveBeenCalled();
    expect(uow.commit).not.toHaveBeenCalled();
  });

  it("blocks without writing when a funded pot has been archived", async () => {
    const livePot = makePot({ name: new Name("Pot 1") });
    const archivedPot = makePot({
      name: new Name("Pot 2"),
      archivedAt: new Datetime("2026-02-01"),
    });
    const income = makeIncome({
      allocations: [
        makePotAllocation({ potId: livePot.data.id, amount: new Money(5000) }),
        makePotAllocation({
          potId: archivedPot.data.id,
          amount: new Money(2500),
        }),
      ],
    });
    const { incomeRepo, cancellationRepo, service } = setup({
      income,
      snapshots: [makePotSnapshot({ pot: livePot, balance: new Money(5000) })],
      pots: [livePot, archivedPot],
    });

    const promise = service.execute({ incomeId: income.data.id.value, userId });

    await expect(promise).rejects.toBeInstanceOf(CancelIncomeBlockedError);
    await expect(promise).rejects.toMatchObject({
      pots: [{ name: "Pot 2", shortfall: 2500 }],
    });
    expect(incomeRepo.markCanceled).not.toHaveBeenCalled();
    expect(cancellationRepo.save).not.toHaveBeenCalled();
  });
});
