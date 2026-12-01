import { CreateViewService } from "src/server/application/saved-view/create-view.service";
import type { SavedViewRepository } from "src/server/domain/saved-view/saved-view.repository";
import { SavedViewNameConflictError } from "src/server/domain/saved-view/saved-view-name-conflict.error";
import type { UnitOfWork } from "src/server/domain/shared/unit-of-work";
import { Id } from "src/server/domain/shared/value-object/id";
import { mockPort } from "tests/helpers/mock-port";

const setup = () => {
  const viewRepo = mockPort<SavedViewRepository>();
  const uow = mockPort<UnitOfWork>();
  viewRepo.existsByName.mockResolvedValue(false);
  const service = new CreateViewService({ viewRepo, uow });
  return { viewRepo, uow, service };
};

describe("CreateViewService", () => {
  const userId = Id.generate().value;

  it("saves a view with the given name and userId", async () => {
    const { viewRepo, service } = setup();

    await service.execute({ name: "YouTube", nameFilter: "youtube", userId });

    const [saved] = viewRepo.save.mock.calls[0];
    expect(saved.data.name.value).toBe("YouTube");
    expect(saved.data.userId.value).toBe(userId);
    expect(saved.data.nameFilter).toBe("youtube");
    expect(saved.data.tagIds).toEqual([]);
  });

  it("saves description and tagIds when provided", async () => {
    const { viewRepo, service } = setup();
    const tagId = Id.generate().value;

    await service.execute({
      name: "Loan John",
      description: "Money I lent to John",
      tagIds: [tagId],
      userId,
    });

    const [saved] = viewRepo.save.mock.calls[0];
    expect(saved.data.description).toBe("Money I lent to John");
    expect(saved.data.tagIds).toEqual([tagId]);
  });

  it("commits the unit of work", async () => {
    const { uow, service } = setup();

    await service.execute({ name: "YouTube", nameFilter: "youtube", userId });

    expect(uow.commit).toHaveBeenCalledTimes(1);
  });

  describe("when a view with the same name already exists", () => {
    it("throws SavedViewNameConflictError without saving", async () => {
      const { viewRepo, service } = setup();
      viewRepo.existsByName.mockResolvedValue(true);

      await expect(
        service.execute({ name: "YouTube", nameFilter: "youtube", userId }),
      ).rejects.toThrow(SavedViewNameConflictError);
      expect(viewRepo.save).not.toHaveBeenCalled();
    });
  });
});
