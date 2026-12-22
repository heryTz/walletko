import { EditAllocationRuleService } from "src/server/application/allocation-rule/edit-allocation-rule.service";
import type { AllocationPipeRepository } from "src/server/domain/allocation-rule/allocation-pipe.repository";
import { makeAllocationPipe } from "src/server/domain/allocation-rule/allocation-rule.factory";
import { makePot } from "src/server/domain/pot-collection/pot.factory";
import type { PotRepository } from "src/server/domain/pot-collection/pot.repository";
import type { UnitOfWork } from "src/server/domain/shared/unit-of-work";
import { Id } from "src/server/domain/shared/value-object/id";
import { makeTag } from "src/server/domain/tag/tag.factory";
import type { TagRepository } from "src/server/domain/tag/tag.repository";
import { mockPort } from "tests/helpers/mock-port";

const userId = Id.generate().value;
const everyIncome = { nameContains: "", tagIds: [] };

const setup = () => {
  const savings = makePot({});
  const rent = makePot({});
  const ruleId = Id.generate();
  const otherId = Id.generate();
  const potRepo = mockPort<PotRepository>();
  const pipeRepo = mockPort<AllocationPipeRepository>();
  const tagRepo = mockPort<TagRepository>();
  const bonus = makeTag({ name: "bonus" });
  tagRepo.findAll.mockResolvedValue([bonus]);
  const uow = mockPort<UnitOfWork>();
  potRepo.findAll.mockResolvedValue([savings, rent]);
  pipeRepo.findByUser.mockResolvedValue(
    makeAllocationPipe([
      { id: ruleId, kind: "fixed", pours: [[rent, 60000]] },
      { id: otherId, kind: "percentage", pours: [[savings, 10]] },
    ]),
  );
  const service = new EditAllocationRuleService({
    potRepo,
    pipeRepo,
    tagRepo,
    uow,
  });
  return { savings, rent, bonus, ruleId, otherId, pipeRepo, uow, service };
};

describe("EditAllocationRuleService", () => {
  it("saves the pipe with the rule replaced in place", async () => {
    const { savings, rent, ruleId, otherId, pipeRepo, service } = setup();

    await service.execute({
      userId,
      criteria: everyIncome,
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
      criteria: everyIncome,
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
        criteria: everyIncome,
        ruleId: Id.generate().value,
        kind: "percentage",
        pours: [{ potId: savings.data.id.value, value: 20 }],
      }),
    ).rejects.toThrow("Allocation rule not found");
    expect(pipeRepo.save).not.toHaveBeenCalled();
  });

  it("saves the rule's new criteria", async () => {
    const { savings, bonus, ruleId, pipeRepo, service } = setup();

    await service.execute({
      userId,
      ruleId: ruleId.value,
      criteria: { nameContains: "bonus", tagIds: [bonus.data.id.value] },
      kind: "percentage",
      pours: [{ potId: savings.data.id.value, value: 20 }],
    });

    const [saved] = pipeRepo.save.mock.calls[0];
    const { criteria } = saved.data.rules[0].data;
    expect(criteria.nameContains).toBe("bonus");
    expect(criteria.tagIds.map((id) => id.value)).toEqual([
      bonus.data.id.value,
    ]);
  });
});
