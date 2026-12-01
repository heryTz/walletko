import { ProvisionNewUserService } from "src/server/application/user/provision-new-user.service";
import type { PotRepository } from "src/server/domain/pot-collection/pot.repository";
import type { UnitOfWork } from "src/server/domain/shared/unit-of-work";
import { Id } from "src/server/domain/shared/value-object/id";
import { mockPort } from "tests/helpers/mock-port";

const setup = () => {
  const potRepo = mockPort<PotRepository>();
  const uow = mockPort<UnitOfWork>();
  const service = new ProvisionNewUserService({ potRepo, uow });
  return { potRepo, uow, service };
};

describe("provision new user", () => {
  const userId = Id.generate().value;

  it("saves a default General pot at 100%", async () => {
    const { potRepo, service } = setup();

    await service.execute({ userId });

    expect(potRepo.save).toHaveBeenCalledTimes(1);
    const [saved] = potRepo.save.mock.calls[0];
    expect(saved.data.name.value).toBe("General");
    expect(saved.data.percentage.value).toBe(100);
    expect(saved.data.userId.value).toBe(userId);
    expect(saved.data.isDefault).toBe(true);
    expect(saved.data.color.value).toBe("#4fb8b2");
  });

  it("commits the unit of work", async () => {
    const { uow, service } = setup();

    await service.execute({ userId });

    expect(uow.commit).toHaveBeenCalledTimes(1);
  });

  it("propagates an error from saving the pot without committing", async () => {
    const { potRepo, uow, service } = setup();
    potRepo.save.mockRejectedValue(new Error("db failure"));

    await expect(service.execute({ userId })).rejects.toThrow("db failure");
    expect(uow.commit).not.toHaveBeenCalled();
  });
});
