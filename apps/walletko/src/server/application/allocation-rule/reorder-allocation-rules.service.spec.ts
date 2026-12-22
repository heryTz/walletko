import { ReorderAllocationRulesService } from "src/server/application/allocation-rule/reorder-allocation-rules.service";
import type { AllocationPipeRepository } from "src/server/domain/allocation-rule/allocation-pipe.repository";
import { makeAllocationPipe } from "src/server/domain/allocation-rule/allocation-rule.factory";
import { makePot } from "src/server/domain/pot-collection/pot.factory";
import type { UnitOfWork } from "src/server/domain/shared/unit-of-work";
import { Id } from "src/server/domain/shared/value-object/id";
import { mockPort } from "tests/helpers/mock-port";

const userId = Id.generate().value;

const setup = () => {
  const pot = makePot({});
  const first = Id.generate();
  const second = Id.generate();
  const pipeRepo = mockPort<AllocationPipeRepository>();
  const uow = mockPort<UnitOfWork>();
  pipeRepo.findByUser.mockResolvedValue(
    makeAllocationPipe([
      { id: first, kind: "fixed", pours: [[pot, 1000]] },
      { id: second, kind: "fixed", pours: [[pot, 2000]] },
    ]),
  );
  const service = new ReorderAllocationRulesService({ pipeRepo, uow });
  return { first, second, pipeRepo, uow, service };
};

describe("ReorderAllocationRulesService", () => {
  it("saves the pipe with the rules in the given order", async () => {
    const { first, second, pipeRepo, service } = setup();

    await service.execute({ userId, ruleIds: [second.value, first.value] });

    const [saved] = pipeRepo.save.mock.calls[0];
    expect(saved.data.rules.map((r) => r.data.id.value)).toEqual([
      second.value,
      first.value,
    ]);
  });

  it("commits the unit of work", async () => {
    const { first, second, uow, service } = setup();

    await service.execute({ userId, ruleIds: [second.value, first.value] });

    expect(uow.commit).toHaveBeenCalledTimes(1);
  });

  it("throws without saving when the order misses a rule", async () => {
    const { first, pipeRepo, service } = setup();

    await expect(
      service.execute({ userId, ruleIds: [first.value] }),
    ).rejects.toThrow("The order must list every allocation rule once");
    expect(pipeRepo.save).not.toHaveBeenCalled();
  });
});
