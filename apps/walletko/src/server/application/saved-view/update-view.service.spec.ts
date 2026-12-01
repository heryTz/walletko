import { UpdateViewService } from "src/server/application/saved-view/update-view.service";
import { makeSavedView } from "src/server/domain/saved-view/saved-view.factory";
import type { SavedViewRepository } from "src/server/domain/saved-view/saved-view.repository";
import { SavedViewNameConflictError } from "src/server/domain/saved-view/saved-view-name-conflict.error";
import type { UnitOfWork } from "src/server/domain/shared/unit-of-work";
import { Id } from "src/server/domain/shared/value-object/id";
import { mockPort } from "tests/helpers/mock-port";

const userId = Id.generate().value;

const setup = ({
  name = "YouTube",
  nameFilter = "yt",
}: {
  name?: string;
  nameFilter?: string;
} = {}) => {
  const view = makeSavedView({ name, nameFilter, userId });
  const viewRepo = mockPort<SavedViewRepository>();
  const uow = mockPort<UnitOfWork>();
  viewRepo.findById.mockResolvedValue(view);
  viewRepo.existsByName.mockResolvedValue(false);
  const service = new UpdateViewService({ viewRepo, uow });
  return { view, viewRepo, uow, service };
};

describe("UpdateViewService", () => {
  it("saves the view with its new name, description, nameFilter and tagIds", async () => {
    const { view, viewRepo, service } = setup({
      name: "Old Name",
      nameFilter: "old",
    });
    const tagId = Id.generate().value;

    await service.execute({
      viewId: view.data.id.value,
      name: "New Name",
      description: "Updated desc",
      nameFilter: "new",
      tagIds: [tagId],
      userId,
    });

    const [saved] = viewRepo.save.mock.calls[0];
    expect(saved.data.id.value).toBe(view.data.id.value);
    expect(saved.data.name.value).toBe("New Name");
    expect(saved.data.description).toBe("Updated desc");
    expect(saved.data.nameFilter).toBe("new");
    expect(saved.data.tagIds).toEqual([tagId]);
  });

  it("saves the view when the name is unchanged", async () => {
    const { view, viewRepo, service } = setup();
    viewRepo.existsByName.mockResolvedValue(true);

    await service.execute({
      viewId: view.data.id.value,
      name: "YouTube",
      nameFilter: "youtube",
      userId,
    });

    const [saved] = viewRepo.save.mock.calls[0];
    expect(saved.data.name.value).toBe("YouTube");
    expect(saved.data.nameFilter).toBe("youtube");
  });

  it("commits the unit of work", async () => {
    const { view, uow, service } = setup();

    await service.execute({
      viewId: view.data.id.value,
      name: "YouTube",
      nameFilter: "yt",
      userId,
    });

    expect(uow.commit).toHaveBeenCalledTimes(1);
  });

  it("throws SavedViewNameConflictError without saving when renaming to an existing view name", async () => {
    const { view, viewRepo, service } = setup({
      name: "Loans",
      nameFilter: "loan",
    });
    viewRepo.existsByName.mockResolvedValue(true);

    await expect(
      service.execute({
        viewId: view.data.id.value,
        name: "YouTube",
        nameFilter: "loan",
        userId,
      }),
    ).rejects.toThrow(SavedViewNameConflictError);
    expect(viewRepo.save).not.toHaveBeenCalled();
  });

  it("throws when the view is not found", async () => {
    const { viewRepo, service } = setup();
    viewRepo.findById.mockResolvedValue(null);

    await expect(
      service.execute({
        viewId: Id.generate().value,
        name: "YouTube",
        nameFilter: "yt",
        userId,
      }),
    ).rejects.toThrow("View not found");
  });
});
