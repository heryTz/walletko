import { EditTagService } from "src/server/application/tag/edit-tag.service";
import type { UnitOfWork } from "src/server/domain/shared/unit-of-work";
import { Id } from "src/server/domain/shared/value-object/id";
import { makeTag } from "src/server/domain/tag/tag.factory";
import type { TagRepository } from "src/server/domain/tag/tag.repository";
import { TagNameConflictError } from "src/server/domain/tag/tag-name-conflict.error";
import { mockPort } from "tests/helpers/mock-port";

const userId = Id.generate().value;

const setup = ({ name = "groceries" }: { name?: string } = {}) => {
  const tag = makeTag({ name, userId });
  const tagRepo = mockPort<TagRepository>();
  const uow = mockPort<UnitOfWork>();
  tagRepo.findById.mockResolvedValue(tag);
  tagRepo.existsByName.mockResolvedValue(false);
  const service = new EditTagService({ tagRepo, uow });
  return { tag, tagRepo, uow, service };
};

describe("EditTagService", () => {
  it("saves the tag with its new name", async () => {
    const { tag, tagRepo, service } = setup();

    await service.execute({ tagId: tag.data.id.value, name: "food", userId });

    const [saved] = tagRepo.save.mock.calls[0];
    expect(saved.data.id.value).toBe(tag.data.id.value);
    expect(saved.data.name.value).toBe("food");
  });

  it("commits the unit of work", async () => {
    const { tag, uow, service } = setup();

    await service.execute({ tagId: tag.data.id.value, name: "food", userId });

    expect(uow.commit).toHaveBeenCalledTimes(1);
  });

  it("throws when the tag is not found", async () => {
    const { tagRepo, service } = setup();
    tagRepo.findById.mockResolvedValue(null);

    await expect(
      service.execute({ tagId: Id.generate().value, name: "food", userId }),
    ).rejects.toThrow("Tag not found");
  });

  it("throws when the tag id is malformed", async () => {
    const { service } = setup();

    await expect(
      service.execute({ tagId: "non-existent", name: "food", userId }),
    ).rejects.toThrow("Tag not found");
  });

  it("throws TagNameConflictError without saving when the new name belongs to another tag", async () => {
    const { tag, tagRepo, service } = setup();
    tagRepo.existsByName.mockResolvedValue(true);

    await expect(
      service.execute({ tagId: tag.data.id.value, name: "food", userId }),
    ).rejects.toThrow(TagNameConflictError);
    expect(tagRepo.save).not.toHaveBeenCalled();
  });

  it("writes nothing when the name is unchanged", async () => {
    const { tag, tagRepo, uow, service } = setup();

    await service.execute({
      tagId: tag.data.id.value,
      name: "groceries",
      userId,
    });

    expect(tagRepo.save).not.toHaveBeenCalled();
    expect(uow.commit).not.toHaveBeenCalled();
  });
});
