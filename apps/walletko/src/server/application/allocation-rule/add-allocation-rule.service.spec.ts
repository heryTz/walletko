import { AddAllocationRuleService } from "src/server/application/allocation-rule/add-allocation-rule.service";
import type { AllocationPipeRepository } from "src/server/domain/allocation-rule/allocation-pipe.repository";
import {
  makeAllocationPipe,
  type RuleSpec,
} from "src/server/domain/allocation-rule/allocation-rule.factory";
import { makePot } from "src/server/domain/pot-collection/pot.factory";
import type { PotRepository } from "src/server/domain/pot-collection/pot.repository";
import type { UnitOfWork } from "src/server/domain/shared/unit-of-work";
import { Id } from "src/server/domain/shared/value-object/id";
import { makeTag } from "src/server/domain/tag/tag.factory";
import type { TagRepository } from "src/server/domain/tag/tag.repository";
import { mockPort } from "tests/helpers/mock-port";

const userId = Id.generate().value;
const everyIncome = { nameContains: "", tagIds: [] };

const setup = (rules: RuleSpec[] = []) => {
  const savings = makePot({});
  const rent = makePot({});
  const potRepo = mockPort<PotRepository>();
  const pipeRepo = mockPort<AllocationPipeRepository>();
  const tagRepo = mockPort<TagRepository>();
  const bonus = makeTag({ name: "bonus" });
  tagRepo.findAll.mockResolvedValue([bonus]);
  const uow = mockPort<UnitOfWork>();
  potRepo.findAll.mockResolvedValue([
    makePot({ isDefault: true }),
    savings,
    rent,
  ]);
  pipeRepo.findByUser.mockResolvedValue(makeAllocationPipe(rules));
  const service = new AddAllocationRuleService({
    potRepo,
    pipeRepo,
    tagRepo,
    uow,
  });
  return { savings, rent, bonus, pipeRepo, uow, service };
};

describe("AddAllocationRuleService", () => {
  it("saves the pipe with the new rule last", async () => {
    const { savings, rent, pipeRepo, service } = setup();

    const { id } = await service.execute({
      userId,
      criteria: everyIncome,
      kind: "fixed",
      pours: [
        { potId: rent.data.id.value, value: 60000 },
        { potId: savings.data.id.value, value: 10050 },
      ],
    });

    const [saved] = pipeRepo.save.mock.calls[0];
    const added = saved.data.rules.at(-1);
    expect(added?.data.id.value).toBe(id);
    expect(added?.data).toMatchObject({ kind: "fixed" });
    expect(
      added?.data.pours.map((p) => ({
        potId: p.potId.value,
        cents: "amount" in p ? p.amount.rawCents : null,
      })),
    ).toEqual([
      { potId: rent.data.id.value, cents: 60000 },
      { potId: savings.data.id.value, cents: 10050 },
    ]);
  });

  it("saves percentage pours as percentages", async () => {
    const { savings, pipeRepo, service } = setup();

    await service.execute({
      userId,
      criteria: everyIncome,
      kind: "percentage",
      pours: [{ potId: savings.data.id.value, value: 25 }],
    });

    const [saved] = pipeRepo.save.mock.calls[0];
    const [pour] = saved.data.rules[0].data.pours;
    expect("percentage" in pour && pour.percentage.value).toBe(25);
  });

  it("commits the unit of work", async () => {
    const { savings, uow, service } = setup();

    await service.execute({
      userId,
      criteria: everyIncome,
      kind: "percentage",
      pours: [{ potId: savings.data.id.value, value: 25 }],
    });

    expect(uow.commit).toHaveBeenCalledTimes(1);
  });

  it("throws without saving when a pour goes to an unknown pot", async () => {
    const { pipeRepo, uow, service } = setup();

    await expect(
      service.execute({
        userId,
        criteria: everyIncome,
        kind: "percentage",
        pours: [{ potId: Id.generate().value, value: 25 }],
      }),
    ).rejects.toThrow("Pot not found");
    expect(pipeRepo.save).not.toHaveBeenCalled();
    expect(uow.commit).not.toHaveBeenCalled();
  });

  it("saves the rule's criteria", async () => {
    const { savings, bonus, pipeRepo, service } = setup();

    await service.execute({
      userId,
      criteria: { nameContains: " salary ", tagIds: [bonus.data.id.value] },
      kind: "percentage",
      pours: [{ potId: savings.data.id.value, value: 25 }],
    });

    const [saved] = pipeRepo.save.mock.calls[0];
    const { criteria } = saved.data.rules[0].data;
    expect(criteria.nameContains).toBe("salary");
    expect(criteria.tagIds.map((id) => id.value)).toEqual([
      bonus.data.id.value,
    ]);
  });

  it("throws without saving when the criteria use a tag the user does not own", async () => {
    const { savings, pipeRepo, service } = setup();

    await expect(
      service.execute({
        userId,
        criteria: { nameContains: "", tagIds: [Id.generate().value] },
        kind: "percentage",
        pours: [{ potId: savings.data.id.value, value: 25 }],
      }),
    ).rejects.toThrow("Tag not found");
    expect(pipeRepo.save).not.toHaveBeenCalled();
  });
});
