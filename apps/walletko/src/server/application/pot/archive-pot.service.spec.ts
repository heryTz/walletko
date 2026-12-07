import { ArchivePotService } from "src/server/application/pot/archive-pot.service";
import type { AllocationPipeRepository } from "src/server/domain/allocation-rule/allocation-pipe.repository";
import {
  makeAllocationPipe,
  type RuleSpec,
} from "src/server/domain/allocation-rule/allocation-rule.factory";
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

const setup = (
  balances: { pot: Pot; cents: number }[],
  rules: RuleSpec[] = [],
) => {
  const potRepo = mockPort<PotRepository>();
  const pipeRepo = mockPort<AllocationPipeRepository>();
  pipeRepo.findByUser.mockResolvedValue(makeAllocationPipe(rules));
  const transferRepo = mockPort<PotTransferRepository>();
  const uow = mockPort<UnitOfWork>();
  potRepo.findSnapshot.mockResolvedValue(
    balances.map(({ pot, cents }) =>
      makePotSnapshot({ pot, balance: Money.fromCents(cents) }),
    ),
  );
  const service = new ArchivePotService({
    potRepo,
    pipeRepo,
    transferRepo,
    uow,
  });
  const savedPot = (id: Id) =>
    potRepo.save.mock.calls
      .map(([pot]) => pot)
      .find((pot) => pot.data.id.isEqual(id));
  return { potRepo, pipeRepo, transferRepo, uow, service, savedPot };
};

describe("ArchivePotService", () => {
  describe("when the pot has no balance", () => {
    it("saves the pot as archived, without a transfer", async () => {
      const defaultPot = makePot({ isDefault: true });
      const pot = makePot({});
      const { transferRepo, service, savedPot } = setup([
        { pot: defaultPot, cents: 0 },
        { pot, cents: 0 },
      ]);

      await service.execute({ potId: pot.data.id.value, userId });

      expect(savedPot(pot.data.id)?.data.archivedAt).not.toBeNull();
      expect(transferRepo.save).not.toHaveBeenCalled();
    });
  });

  describe("when the pot is used in allocation rules", () => {
    it("saves the rules without its pours and drops the rules left with no pour", async () => {
      const defaultPot = makePot({ isDefault: true });
      const pot = makePot({});
      const other = makePot({});
      const sharedId = Id.generate();
      const { pipeRepo, service } = setup(
        [
          { pot: defaultPot, cents: 0 },
          { pot, cents: 0 },
          { pot: other, cents: 0 },
        ],
        [
          {
            id: sharedId,
            kind: "percentage",
            pours: [
              [pot, 30],
              [other, 20],
            ],
          },
          { kind: "fixed", pours: [[pot, 100]] },
        ],
      );

      await service.execute({ potId: pot.data.id.value, userId });

      const [saved] = pipeRepo.save.mock.calls[0];
      expect(saved.data.rules.map((r) => r.data.id.value)).toEqual([
        sharedId.value,
      ]);
      expect(saved.data.rules[0].usesPot(pot.data.id)).toBe(false);
      expect(saved.data.rules[0].usesPot(other.data.id)).toBe(true);
    });
  });

  describe("when the pot has a balance", () => {
    it("saves a transfer of the full balance to the destination, then archives the pot", async () => {
      const defaultPot = makePot({ isDefault: true });
      const pot2 = makePot({});
      const pot3 = makePot({});
      const { transferRepo, service, savedPot } = setup([
        { pot: defaultPot, cents: 0 },
        { pot: pot2, cents: 5000 },
        { pot: pot3, cents: 0 },
      ]);

      await service.execute({
        potId: pot2.data.id.value,
        userId,
        toPotId: defaultPot.data.id.value,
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
      const defaultPot = makePot({ isDefault: true });
      const pot2 = makePot({});
      const { potRepo, transferRepo, uow, service } = setup([
        { pot: defaultPot, cents: 0 },
        { pot: pot2, cents: 5000 },
      ]);

      await expect(
        service.execute({
          potId: pot2.data.id.value,
          userId,
        }),
      ).rejects.toThrow("A destination pot is required to move the balance");
      expect(transferRepo.save).not.toHaveBeenCalled();
      expect(potRepo.save).not.toHaveBeenCalled();
      expect(uow.commit).not.toHaveBeenCalled();
    });

    it("throws without writing when the destination is the pot being archived", async () => {
      const defaultPot = makePot({ isDefault: true });
      const pot2 = makePot({});
      const { potRepo, transferRepo, service } = setup([
        { pot: defaultPot, cents: 0 },
        { pot: pot2, cents: 5000 },
      ]);

      await expect(
        service.execute({
          potId: pot2.data.id.value,
          userId,
          toPotId: pot2.data.id.value,
        }),
      ).rejects.toThrow("Cannot transfer balance to the pot being archived");
      expect(transferRepo.save).not.toHaveBeenCalled();
      expect(potRepo.save).not.toHaveBeenCalled();
    });

    it("throws without writing when the destination is not found", async () => {
      const defaultPot = makePot({ isDefault: true });
      const pot2 = makePot({});
      const { potRepo, transferRepo, service } = setup([
        { pot: defaultPot, cents: 0 },
        { pot: pot2, cents: 5000 },
      ]);

      await expect(
        service.execute({
          potId: pot2.data.id.value,
          userId,
          toPotId: Id.generate().value,
        }),
      ).rejects.toThrow("Destination pot not found");
      expect(transferRepo.save).not.toHaveBeenCalled();
      expect(potRepo.save).not.toHaveBeenCalled();
    });
  });

  it("commits the unit of work", async () => {
    const defaultPot = makePot({ isDefault: true });
    const pot2 = makePot({});
    const { uow, service } = setup([
      { pot: defaultPot, cents: 0 },
      { pot: pot2, cents: 0 },
    ]);

    await service.execute({
      potId: pot2.data.id.value,
      userId,
    });

    expect(uow.commit).toHaveBeenCalledTimes(1);
  });

  it("throws without writing when the pot is not found", async () => {
    const defaultPot = makePot({ isDefault: true });
    const { potRepo, service } = setup([{ pot: defaultPot, cents: 0 }]);

    await expect(
      service.execute({
        potId: Id.generate().value,
        userId,
      }),
    ).rejects.toThrow("Pot not found in snapshots");
    expect(potRepo.save).not.toHaveBeenCalled();
  });
});
