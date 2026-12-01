import { DeleteTagService } from "src/server/application/tag/delete-tag.service";
import type { UnitOfWork } from "src/server/domain/shared/unit-of-work";
import { Id } from "src/server/domain/shared/value-object/id";
import type { TagRepository } from "src/server/domain/tag/tag.repository";
import { mockPort } from "tests/helpers/mock-port";

const setup = () => {
  const tagRepo = mockPort<TagRepository>();
  const uow = mockPort<UnitOfWork>();
  const service = new DeleteTagService({ tagRepo, uow });
  return { tagRepo, uow, service };
};

describe("DeleteTagService", () => {
  const userId = Id.generate().value;
  const tagId = Id.generate().value;

  it("removes the user's tag", async () => {
    const { tagRepo, service } = setup();

    await service.execute({ tagId, userId });

    const [removedId, ownerId] = tagRepo.remove.mock.calls[0];
    expect(removedId.value).toBe(tagId);
    expect(ownerId.value).toBe(userId);
  });

  it("commits the unit of work", async () => {
    const { uow, service } = setup();

    await service.execute({ tagId, userId });

    expect(uow.commit).toHaveBeenCalledTimes(1);
  });
});
