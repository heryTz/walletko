import { DeleteTagService } from "src/server/application/tag/delete-tag.service";
import type { AllocationPipeRepository } from "src/server/domain/allocation-rule/allocation-pipe.repository";
import {
  makeAllocationPipe,
  type RuleSpec,
} from "src/server/domain/allocation-rule/allocation-rule.factory";
import { makePot } from "src/server/domain/pot-collection/pot.factory";
import type { UnitOfWork } from "src/server/domain/shared/unit-of-work";
import { Id } from "src/server/domain/shared/value-object/id";
import type { Tag } from "src/server/domain/tag/tag";
import { makeTag } from "src/server/domain/tag/tag.factory";
import type { TagRepository } from "src/server/domain/tag/tag.repository";
import { mockPort } from "tests/helpers/mock-port";

const setup = (rules: RuleSpec[] = []) => {
  const tagRepo = mockPort<TagRepository>();
  const pipeRepo = mockPort<AllocationPipeRepository>();
  pipeRepo.findByUser.mockResolvedValue(makeAllocationPipe(rules));
  const uow = mockPort<UnitOfWork>();
  const service = new DeleteTagService({ tagRepo, pipeRepo, uow });
  return { tagRepo, pipeRepo, uow, service };
};

const idOf = (tag: Tag) => tag.data.id.value;

describe("DeleteTagService", () => {
  const userId = Id.generate().value;

  it("removes the user's tag", async () => {
    const tag = makeTag();
    const { tagRepo, service } = setup();

    await service.execute({ tagId: idOf(tag), userId });

    const [removedId, ownerId] = tagRepo.remove.mock.calls[0];
    expect(removedId.value).toBe(idOf(tag));
    expect(ownerId.value).toBe(userId);
  });

  describe("when allocation rules use the tag", () => {
    it("saves the rules without it and drops the rules left matching every income", async () => {
      const tag = makeTag({ name: "bonus" });
      const pot = makePot({});
      const named = Id.generate();
      const { pipeRepo, service } = setup([
        {
          id: named,
          kind: "fixed",
          pours: [[pot, 1000]],
          criteria: { nameContains: "salary", tags: [tag] },
        },
        { kind: "fixed", pours: [[pot, 1000]], criteria: { tags: [tag] } },
      ]);

      await service.execute({ tagId: idOf(tag), userId });

      const [saved] = pipeRepo.save.mock.calls[0];
      expect(saved.data.rules.map((r) => r.data.id.value)).toEqual([
        named.value,
      ]);
      expect(saved.data.rules[0].data.criteria.tagIds).toEqual([]);
    });
  });

  it("commits the unit of work", async () => {
    const { uow, service } = setup();

    await service.execute({ tagId: Id.generate().value, userId });

    expect(uow.commit).toHaveBeenCalledTimes(1);
  });
});
