import { EditAllocationRuleService } from "src/server/application/allocation-rule/edit-allocation-rule.service";
import type { AllocationPipeRepository } from "src/server/domain/allocation-rule/allocation-pipe.repository";
import { makeAllocationPipe } from "src/server/domain/allocation-rule/allocation-rule.factory";
import { makePot } from "src/server/domain/pot-collection/pot.factory";
import type { PotRepository } from "src/server/domain/pot-collection/pot.repository";
import type { UnitOfWork } from "src/server/domain/shared/unit-of-work";
import { Id } from "src/server/domain/shared/value-object/id";
import { mockPort } from "tests/helpers/mock-port";

const userId = Id.generate().value;

const setup = () => {
  const savings = makePot({});
  const rent = makePot({});
  const ruleId = Id.generate();
  const otherId = Id.generate();
  const potRepo = mockPort<PotRepository>();
  const pipeRepo = mockPort<AllocationPipeRepository>();
  const uow = mockPort<UnitOfWork>();
  potRepo.findAll.mockResolvedValue([savings, rent]);
  pipeRepo.findByUser.mockResolvedValue(
    makeAllocationPipe([
      { id: ruleId, kind: "fixed", pours: [[rent, 600]] },
      { id: otherId, kind: "percentage", pours: [[savings, 10]] },
    ]),
  );
  const service = new EditAllocationRuleService({ potRepo, pipeRepo, uow });
  return { savings, rent, ruleId, otherId, pipeRepo, uow, service };
};

describe("EditAllocationRuleService", () => {
  it("saves the pipe with the rule replaced in place", async () => {
    const { savings, rent, ruleId, otherId, pipeRepo, service } = setup();

    await service.execute({
      userId,
      ruleId: ruleId.value,
      kind: "percentage",
      pours: [
        { potId: savings.data.id.value, value: 20 },
        { potId: rent.data.id.value, value: 30 },
      ],
    });

    const [saved] = pipeRepo.save.mock.calls[0];
    expect(saved.data.rules.map((r) => r.data.id.value)).toEqual([
      ruleId.value,
      otherId.value,
    ]);
    const edited = saved.data.rules[0].data;
    expect(edited.kind).toBe("percentage");
    expect(edited.pours.map((p) => p.potId.value)).toEqual([
      savings.data.id.value,
      rent.data.id.value,
    ]);
  });

  it("commits the unit of work", async () => {
    const { savings, ruleId, uow, service } = setup();

    await service.execute({
      userId,
      ruleId: ruleId.value,
      kind: "percentage",
      pours: [{ potId: savings.data.id.value, value: 20 }],
    });

    expect(uow.commit).toHaveBeenCalledTimes(1);
  });

  it("throws without saving when the rule is not found", async () => {
    const { savings, pipeRepo, service } = setup();

    await expect(
      service.execute({
        userId,
        ruleId: Id.generate().value,
        kind: "percentage",
        pours: [{ potId: savings.data.id.value, value: 20 }],
      }),
    ).rejects.toThrow("Allocation rule not found");
    expect(pipeRepo.save).not.toHaveBeenCalled();
  });
});
