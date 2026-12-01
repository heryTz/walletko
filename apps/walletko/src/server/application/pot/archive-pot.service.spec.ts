import { ArchivePotService } from "src/server/application/pot/archive-pot.service";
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
import { Percentage } from "src/server/domain/shared/value-object/percentage";
import { mockPort } from "tests/helpers/mock-port";

const userId = Id.generate().value;

const setup = (balances: { pot: Pot; cents: number }[]) => {
  const potRepo = mockPort<PotRepository>();
  const transferRepo = mockPort<PotTransferRepository>();
  const uow = mockPort<UnitOfWork>();
  potRepo.findSnapshot.mockResolvedValue(
    balances.map(({ pot, cents }) =>
      makePotSnapshot({ pot, balance: Money.fromCents(cents) }),
    ),
  );
  const service = new ArchivePotService({ potRepo, transferRepo, uow });
  const savedPot = (id: Id) =>
    potRepo.save.mock.calls
      .map(([pot]) => pot)
      .find((pot) => pot.data.id.isEqual(id));
  return { potRepo, transferRepo, uow, service, savedPot };
};

describe("ArchivePotService", () => {
  describe("when the pot has no balance", () => {
    it("saves the pot as archived and the remaining pots with their new percentages, without a transfer", async () => {
      const defaultPot = makePot({
        percentage: new Percentage(40),
        isDefault: true,
      });
      const pot2 = makePot({ percentage: new Percentage(30) });
      const pot3 = makePot({ percentage: new Percentage(30) });
      const { transferRepo, service, savedPot } = setup([
        { pot: defaultPot, cents: 0 },
        { pot: pot2, cents: 0 },
        { pot: pot3, cents: 0 },
      ]);

      await service.execute({
        potId: pot2.data.id.value,
        userId,
        remainingPotsPercentages: [
          { id: defaultPot.data.id.value, percentage: 50 },
          { id: pot3.data.id.value, percentage: 50 },
        ],
      });

      expect(savedPot(pot2.data.id)?.data.archivedAt).not.toBeNull();
      expect(savedPot(defaultPot.data.id)?.data.percentage.value).toBe(50);
      expect(savedPot(pot3.data.id)?.data.percentage.value).toBe(50);
      expect(transferRepo.save).not.toHaveBeenCalled();
    });

    it("archives the last non-default pot, leaving the default pot at 100%", async () => {
      const defaultPot = makePot({
        percentage: new Percentage(50),
        isDefault: true,
      });
      const pot2 = makePot({ percentage: new Percentage(50) });
      const { transferRepo, service, savedPot } = setup([
        { pot: defaultPot, cents: 0 },
        { pot: pot2, cents: 0 },
      ]);

      await service.execute({
        potId: pot2.data.id.value,
        userId,
        remainingPotsPercentages: [
          { id: defaultPot.data.id.value, percentage: 100 },
        ],
      });

      expect(savedPot(pot2.data.id)?.data.archivedAt).not.toBeNull();
      expect(savedPot(defaultPot.data.id)?.data.percentage.value).toBe(100);
      expect(transferRepo.save).not.toHaveBeenCalled();
    });
  });

  describe("when the pot has a balance", () => {
    it("saves a transfer of the full balance to the destination, then archives the pot", async () => {
      const defaultPot = makePot({
        percentage: new Percentage(40),
        isDefault: true,
      });
      const pot2 = makePot({ percentage: new Percentage(30) });
      const pot3 = makePot({ percentage: new Percentage(30) });
      const { transferRepo, service, savedPot } = setup([
        { pot: defaultPot, cents: 0 },
        { pot: pot2, cents: 5000 },
        { pot: pot3, cents: 0 },
      ]);

      await service.execute({
        potId: pot2.data.id.value,
        userId,
        toPotId: defaultPot.data.id.value,
        remainingPotsPercentages: [
          { id: defaultPot.data.id.value, percentage: 50 },
          { id: pot3.data.id.value, percentage: 50 },
        ],
      });

      expect(transferRepo.save).toHaveBeenCalledTimes(1);
      const [transfer] = transferRepo.save.mock.calls[0];
      expect(transfer.data.fromPotId.isEqual(pot2.data.id)).toBe(true);
      expect(transfer.data.amount.rawCents).toBe(5000);
      expect(transfer.data.targets).toHaveLength(1);
      expect(transfer.data.targets[0].potId.isEqual(defaultPot.data.id)).toBe(
        true,
      );
      expect(transfer.data.targets[0].amount.rawCents).toBe(5000);
      expect(savedPot(pot2.data.id)?.data.archivedAt).not.toBeNull();
    });

    it("throws without writing when no destination is given", async () => {
      const defaultPot = makePot({
        percentage: new Percentage(60),
        isDefault: true,
      });
      const pot2 = makePot({ percentage: new Percentage(40) });
      const { potRepo, transferRepo, uow, service } = setup([
        { pot: defaultPot, cents: 0 },
        { pot: pot2, cents: 5000 },
      ]);

      await expect(
        service.execute({
          potId: pot2.data.id.value,
          userId,
          remainingPotsPercentages: [
            { id: defaultPot.data.id.value, percentage: 100 },
          ],
        }),
      ).rejects.toThrow("A destination pot is required to move the balance");
      expect(transferRepo.save).not.toHaveBeenCalled();
      expect(potRepo.save).not.toHaveBeenCalled();
      expect(uow.commit).not.toHaveBeenCalled();
    });

    it("throws without writing when the destination is the pot being archived", async () => {
      const defaultPot = makePot({
        percentage: new Percentage(60),
        isDefault: true,
      });
      const pot2 = makePot({ percentage: new Percentage(40) });
      const { potRepo, transferRepo, service } = setup([
        { pot: defaultPot, cents: 0 },
        { pot: pot2, cents: 5000 },
      ]);

      await expect(
        service.execute({
          potId: pot2.data.id.value,
          userId,
          toPotId: pot2.data.id.value,
          remainingPotsPercentages: [
            { id: defaultPot.data.id.value, percentage: 100 },
          ],
        }),
      ).rejects.toThrow("Cannot transfer balance to the pot being archived");
      expect(transferRepo.save).not.toHaveBeenCalled();
      expect(potRepo.save).not.toHaveBeenCalled();
    });

    it("throws without writing when the destination is not found", async () => {
      const defaultPot = makePot({
        percentage: new Percentage(60),
        isDefault: true,
      });
      const pot2 = makePot({ percentage: new Percentage(40) });
      const { potRepo, transferRepo, service } = setup([
        { pot: defaultPot, cents: 0 },
        { pot: pot2, cents: 5000 },
      ]);

      await expect(
        service.execute({
          potId: pot2.data.id.value,
          userId,
          toPotId: Id.generate().value,
          remainingPotsPercentages: [
            { id: defaultPot.data.id.value, percentage: 100 },
          ],
        }),
      ).rejects.toThrow("Destination pot not found");
      expect(transferRepo.save).not.toHaveBeenCalled();
      expect(potRepo.save).not.toHaveBeenCalled();
    });
  });

  it("commits the unit of work", async () => {
    const defaultPot = makePot({
      percentage: new Percentage(50),
      isDefault: true,
    });
    const pot2 = makePot({ percentage: new Percentage(50) });
    const { uow, service } = setup([
      { pot: defaultPot, cents: 0 },
      { pot: pot2, cents: 0 },
    ]);

    await service.execute({
      potId: pot2.data.id.value,
      userId,
      remainingPotsPercentages: [
        { id: defaultPot.data.id.value, percentage: 100 },
      ],
    });

    expect(uow.commit).toHaveBeenCalledTimes(1);
  });

  it("throws without writing when the pot is not found", async () => {
    const defaultPot = makePot({
      percentage: new Percentage(100),
      isDefault: true,
    });
    const { potRepo, service } = setup([{ pot: defaultPot, cents: 0 }]);

    await expect(
      service.execute({
        potId: Id.generate().value,
        userId,
        remainingPotsPercentages: [
          { id: defaultPot.data.id.value, percentage: 100 },
        ],
      }),
    ).rejects.toThrow("Pot not found in snapshots");
    expect(potRepo.save).not.toHaveBeenCalled();
  });
});
