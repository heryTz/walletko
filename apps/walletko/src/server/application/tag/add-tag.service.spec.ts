import { AddTagService } from "src/server/application/tag/add-tag.service";
import type { UnitOfWork } from "src/server/domain/shared/unit-of-work";
import { Id } from "src/server/domain/shared/value-object/id";
import type { TagRepository } from "src/server/domain/tag/tag.repository";
import { TagNameConflictError } from "src/server/domain/tag/tag-name-conflict.error";
import { mockPort } from "tests/helpers/mock-port";

const setup = () => {
  const tagRepo = mockPort<TagRepository>();
  const uow = mockPort<UnitOfWork>();
  tagRepo.existsByName.mockResolvedValue(false);
  const service = new AddTagService({ tagRepo, uow });
  return { tagRepo, uow, service };
};

describe("AddTagService", () => {
  const userId = Id.generate().value;

  it("saves a tag with the given name and userId", async () => {
    const { tagRepo, service } = setup();

    await service.execute({ name: "groceries", userId });

    const [saved] = tagRepo.save.mock.calls[0];
    expect(saved.data.name.value).toBe("groceries");
    expect(saved.data.userId.value).toBe(userId);
  });

  it("commits the unit of work", async () => {
    const { uow, service } = setup();

    await service.execute({ name: "groceries", userId });

    expect(uow.commit).toHaveBeenCalledTimes(1);
  });

  describe("when a tag with the same name already exists", () => {
    it("throws TagNameConflictError without saving", async () => {
      const { tagRepo, service } = setup();
      tagRepo.existsByName.mockResolvedValue(true);

      await expect(
        service.execute({ name: "groceries", userId }),
      ).rejects.toThrow(TagNameConflictError);
      expect(tagRepo.save).not.toHaveBeenCalled();
    });
  });
});
