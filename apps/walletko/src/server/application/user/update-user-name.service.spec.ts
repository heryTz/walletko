import { UpdateUserNameService } from "src/server/application/user/update-user-name.service";
import type { UnitOfWork } from "src/server/domain/shared/unit-of-work";
import { Id } from "src/server/domain/shared/value-object/id";
import type { UserRepository } from "src/server/domain/user/user.repository";
import { mockPort } from "tests/helpers/mock-port";

const setup = () => {
  const userRepo = mockPort<UserRepository>();
  const uow = mockPort<UnitOfWork>();
  const service = new UpdateUserNameService({ userRepo, uow });
  return { userRepo, uow, service };
};

describe("update user name", () => {
  it("updates the user's name", async () => {
    const { userRepo, service } = setup();
    const userId = Id.generate().value;

    await service.execute({ userId, name: "Alice" });

    const [updatedUserId, updatedName] = userRepo.updateName.mock.calls[0];
    expect(updatedUserId.value).toBe(userId);
    expect(updatedName.value).toBe("Alice");
  });

  it("commits the unit of work", async () => {
    const { uow, service } = setup();

    await service.execute({ userId: Id.generate().value, name: "Alice" });

    expect(uow.commit).toHaveBeenCalledTimes(1);
  });

  it("throws without updating when the name is empty", async () => {
    const { userRepo, service } = setup();

    await expect(
      service.execute({ userId: Id.generate().value, name: "" }),
    ).rejects.toThrow("Name should not be empty");
    expect(userRepo.updateName).not.toHaveBeenCalled();
  });

  it("propagates an error from updating the name without committing", async () => {
    const { userRepo, uow, service } = setup();
    userRepo.updateName.mockRejectedValue(new Error("db failure"));

    await expect(
      service.execute({ userId: Id.generate().value, name: "Alice" }),
    ).rejects.toThrow("db failure");
    expect(uow.commit).not.toHaveBeenCalled();
  });
});
