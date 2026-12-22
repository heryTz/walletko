import { CreatePotTransferService } from "src/server/application/pot/create-pot-transfer.service";
import type { Pot } from "src/server/domain/pot-collection/pot";
import {
  makePot,
  makePotSnapshot,
} from "src/server/domain/pot-collection/pot.factory";
import type { PotRepository } from "src/server/domain/pot-collection/pot.repository";
import type { PotTransferRepository } from "src/server/domain/pot-collection/pot-transfer.repository";
import type { UnitOfWork } from "src/server/domain/shared/unit-of-work";
import { Id } from "src/server/domain/shared/value-object/id";
import { Money } from "src/server/domain/shared/value-object/money";
import { mockPort } from "tests/helpers/mock-port";

const userId = Id.generate().value;

const setup = (balances: { pot: Pot; cents: number }[] = []) => {
  const potRepo = mockPort<PotRepository>();
  const transferRepo = mockPort<PotTransferRepository>();
  const uow = mockPort<UnitOfWork>();
  potRepo.findSnapshot.mockResolvedValue(
    balances.map(({ pot, cents }) =>
      makePotSnapshot({ pot, balance: new Money(cents) }),
    ),
  );
  const service = new CreatePotTransferService({ potRepo, transferRepo, uow });
  return { potRepo, transferRepo, uow, service };
};

describe("CreatePotTransferService", () => {
  it("saves a transfer with a generated name and a single target", async () => {
    const from = makePot({});
    const to = makePot({});
    const { transferRepo, service } = setup([
      { pot: from, cents: 84000 },
      { pot: to, cents: 32000 },
    ]);

    await service.execute({
      fromPotId: from.data.id.value,
      toPotId: to.data.id.value,
      amount: 20000,
      userId,
    });

    expect(transferRepo.save).toHaveBeenCalledTimes(1);
    const [transfer] = transferRepo.save.mock.calls[0];
    expect(transfer.data.name.value).toBe(
      `${from.data.name.value} → ${to.data.name.value}`,
    );
    expect(transfer.data.userId.value).toBe(userId);
    expect(transfer.data.fromPotId.isEqual(from.data.id)).toBe(true);
    expect(transfer.data.targets).toHaveLength(1);
    expect(transfer.data.targets[0].potId.isEqual(to.data.id)).toBe(true);
    expect(transfer.data.targets[0].amount.rawCents).toBe(20000);
  });

  it("allows transferring the exact balance", async () => {
    const from = makePot({});
    const to = makePot({});
    const { transferRepo, service } = setup([
      { pot: from, cents: 5000 },
      { pot: to, cents: 0 },
    ]);

    await service.execute({
      fromPotId: from.data.id.value,
      toPotId: to.data.id.value,
      amount: 5000,
      userId,
    });

    const [transfer] = transferRepo.save.mock.calls[0];
    expect(transfer.data.amount.rawCents).toBe(5000);
  });

  it("commits the unit of work", async () => {
    const from = makePot({});
    const to = makePot({});
    const { uow, service } = setup([
      { pot: from, cents: 5000 },
      { pot: to, cents: 0 },
    ]);

    await service.execute({
      fromPotId: from.data.id.value,
      toPotId: to.data.id.value,
      amount: 5000,
      userId,
    });

    expect(uow.commit).toHaveBeenCalledTimes(1);
  });

  describe("rejects without saving", () => {
    it("when the source and destination are the same pot", async () => {
      const { transferRepo, service } = setup();
      const potId = Id.generate().value;

      await expect(
        service.execute({
          fromPotId: potId,
          toPotId: potId,
          amount: 5000,
          userId,
        }),
      ).rejects.toThrow("Cannot transfer to the same pot");
      expect(transferRepo.save).not.toHaveBeenCalled();
    });

    it("when the amount is zero", async () => {
      const from = makePot({});
      const to = makePot({});
      const { transferRepo, service } = setup([
        { pot: from, cents: 5000 },
        { pot: to, cents: 0 },
      ]);

      await expect(
        service.execute({
          fromPotId: from.data.id.value,
          toPotId: to.data.id.value,
          amount: 0,
          userId,
        }),
      ).rejects.toThrow("Transfer amount must be greater than zero");
      expect(transferRepo.save).not.toHaveBeenCalled();
    });

    it("when the source pot is not found", async () => {
      const pot = makePot({});
      const { transferRepo, service } = setup([{ pot, cents: 10000 }]);

      await expect(
        service.execute({
          fromPotId: Id.generate().value,
          toPotId: pot.data.id.value,
          amount: 5000,
          userId,
        }),
      ).rejects.toThrow("Source pot not found");
      expect(transferRepo.save).not.toHaveBeenCalled();
    });

    it("when the destination pot is not found", async () => {
      const pot = makePot({});
      const { transferRepo, service } = setup([{ pot, cents: 10000 }]);

      await expect(
        service.execute({
          fromPotId: pot.data.id.value,
          toPotId: Id.generate().value,
          amount: 5000,
          userId,
        }),
      ).rejects.toThrow("Destination pot not found");
      expect(transferRepo.save).not.toHaveBeenCalled();
    });

    it("when the amount exceeds the source balance", async () => {
      const from = makePot({});
      const to = makePot({});
      const { transferRepo, uow, service } = setup([
        { pot: from, cents: 5000 },
        { pot: to, cents: 0 },
      ]);

      await expect(
        service.execute({
          fromPotId: from.data.id.value,
          toPotId: to.data.id.value,
          amount: 10000,
          userId,
        }),
      ).rejects.toThrow("Insufficient balance");
      expect(transferRepo.save).not.toHaveBeenCalled();
      expect(uow.commit).not.toHaveBeenCalled();
    });
  });
});
