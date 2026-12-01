import { DeleteViewService } from "src/server/application/saved-view/delete-view.service";
import type { SavedViewRepository } from "src/server/domain/saved-view/saved-view.repository";
import type { UnitOfWork } from "src/server/domain/shared/unit-of-work";
import { Id } from "src/server/domain/shared/value-object/id";
import { mockPort } from "tests/helpers/mock-port";

const setup = () => {
  const viewRepo = mockPort<SavedViewRepository>();
  const uow = mockPort<UnitOfWork>();
  const service = new DeleteViewService({ viewRepo, uow });
  return { viewRepo, uow, service };
};

describe("DeleteViewService", () => {
  const userId = Id.generate().value;
  const viewId = Id.generate().value;

  it("removes the view scoped to the requesting user", async () => {
    const { viewRepo, service } = setup();

    await service.execute({ viewId, userId });

    const [removedId, ownerId] = viewRepo.remove.mock.calls[0];
    expect(removedId.value).toBe(viewId);
    expect(ownerId.value).toBe(userId);
  });

  it("commits the unit of work", async () => {
    const { uow, service } = setup();

    await service.execute({ viewId, userId });

    expect(uow.commit).toHaveBeenCalledTimes(1);
  });
});
