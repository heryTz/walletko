import { DeleteAllocationRuleService } from "src/server/application/allocation-rule/delete-allocation-rule.service";
import type { AllocationPipeRepository } from "src/server/domain/allocation-rule/allocation-pipe.repository";
import { makeAllocationPipe } from "src/server/domain/allocation-rule/allocation-rule.factory";
import { makePot } from "src/server/domain/pot-collection/pot.factory";
import type { UnitOfWork } from "src/server/domain/shared/unit-of-work";
import { Id } from "src/server/domain/shared/value-object/id";
import { mockPort } from "tests/helpers/mock-port";

const userId = Id.generate().value;

const setup = () => {
  const pot = makePot({});
  const keptId = Id.generate();
  const deletedId = Id.generate();
  const pipeRepo = mockPort<AllocationPipeRepository>();
  const uow = mockPort<UnitOfWork>();
  pipeRepo.findByUser.mockResolvedValue(
    makeAllocationPipe([
      { id: keptId, kind: "fixed", pours: [[pot, 1000]] },
      { id: deletedId, kind: "fixed", pours: [[pot, 2000]] },
    ]),
  );
  const service = new DeleteAllocationRuleService({ pipeRepo, uow });
  return { keptId, deletedId, pipeRepo, uow, service };
};

describe("DeleteAllocationRuleService", () => {
  it("saves the pipe without the rule", async () => {
    const { keptId, deletedId, pipeRepo, service } = setup();

    await service.execute({ userId, ruleId: deletedId.value });

    const [saved] = pipeRepo.save.mock.calls[0];
    expect(saved.data.rules.map((r) => r.data.id.value)).toEqual([
      keptId.value,
    ]);
  });

  it("commits the unit of work", async () => {
    const { deletedId, uow, service } = setup();

    await service.execute({ userId, ruleId: deletedId.value });

    expect(uow.commit).toHaveBeenCalledTimes(1);
  });

  it("throws without saving when the rule is not found", async () => {
    const { pipeRepo, service } = setup();

    await expect(
      service.execute({ userId, ruleId: Id.generate().value }),
    ).rejects.toThrow("Allocation rule not found");
    expect(pipeRepo.save).not.toHaveBeenCalled();
  });
});
