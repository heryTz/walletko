import { createId } from "@paralleldrive/cuid2";
import type { AllocationPipe } from "src/server/domain/allocation-rule/allocation-pipe";
import { makeAllocationPipe } from "src/server/domain/allocation-rule/allocation-rule.factory";
import { makePot } from "src/server/domain/pot-collection/pot.factory";
import { Id } from "src/server/domain/shared/value-object/id";
import { makeTag } from "src/server/domain/tag/tag.factory";
import { DrizzleAllocationPipeRepository } from "src/server/infrastructure/allocation-rule/drizzle-allocation-pipe.repository";
import { DrizzlePotRepository } from "src/server/infrastructure/pot-collection/drizzle-pot.repository";
import { DrizzleUnitOfWork } from "src/server/infrastructure/shared/drizzle-unit-of-work";
import { DrizzleTagRepository } from "src/server/infrastructure/tag/drizzle-tag.repository";
import { createTestDb, type TestDb } from "tests/helpers/db";
import { truncateAll } from "tests/helpers/truncate";

const describePipe = (pipe: AllocationPipe) =>
  pipe.data.rules.map((rule) => {
    const { id, kind, pours } = rule.data;
    return {
      id: id.value,
      kind,
      pours: pours.map((p) => ({
        potId: p.potId.value,
        value: "percentage" in p ? p.percentage.value : p.amount.rawCents,
      })),
    };
  });

describe("DrizzleAllocationPipeRepository", () => {
  let db: TestDb;
  let cleanup: () => Promise<void>;

  beforeAll(async () => {
    ({ db, cleanup } = await createTestDb(`test_pipe_repo_${createId()}`));
  });

  afterAll(async () => {
    await cleanup();
  });

  beforeEach(async () => {
    await truncateAll(db);
  });

  const setup = async (userId: Id) => {
    const uow = new DrizzleUnitOfWork(db);
    const potRepo = new DrizzlePotRepository(db, uow);
    const savings = makePot({ userId });
    const rent = makePot({ userId });
    await potRepo.save(savings);
    await potRepo.save(rent);
    await uow.commit();
    return {
      uow,
      repo: new DrizzleAllocationPipeRepository(db, uow),
      savings,
      rent,
    };
  };

  it("gives an empty pipe to a user with no rules", async () => {
    const { repo } = await setup(Id.generate());

    const pipe = await repo.findByUser(Id.generate());

    expect(pipe.data.rules).toEqual([]);
  });

  it("persists the rules and their pours in order once the unit of work commits", async () => {
    const userId = Id.generate();
    const { uow, repo, savings, rent } = await setup(userId);
    const fixedId = Id.generate();
    const percentageId = Id.generate();
    const pipe = makeAllocationPipe(
      [
        {
          id: fixedId,
          kind: "fixed",
          pours: [
            [rent, 60025],
            [savings, 10000],
          ],
        },
        {
          id: percentageId,
          kind: "percentage",
          pours: [
            [savings, 30],
            [rent, 10],
          ],
        },
      ],
      userId,
    );

    await repo.save(pipe);
    expect((await repo.findByUser(userId)).data.rules).toEqual([]);
    await uow.commit();

    expect(describePipe(await repo.findByUser(userId))).toEqual([
      {
        id: fixedId.value,
        kind: "fixed",
        pours: [
          { potId: rent.data.id.value, value: 60025 },
          { potId: savings.data.id.value, value: 10000 },
        ],
      },
      {
        id: percentageId.value,
        kind: "percentage",
        pours: [
          { potId: savings.data.id.value, value: 30 },
          { potId: rent.data.id.value, value: 10 },
        ],
      },
    ]);
  });

  it("replaces the user's rules with the saved pipe", async () => {
    const userId = Id.generate();
    const { uow, repo, savings, rent } = await setup(userId);
    const kept = Id.generate();
    const deleted = Id.generate();
    await repo.save(
      makeAllocationPipe(
        [
          { id: deleted, kind: "fixed", pours: [[rent, 1000]] },
          { id: kept, kind: "fixed", pours: [[savings, 2000]] },
        ],
        userId,
      ),
    );
    await uow.commit();

    const pipe = await repo.findByUser(userId);
    pipe.deleteRule(deleted);
    await repo.save(pipe);
    await uow.commit();

    expect(describePipe(await repo.findByUser(userId))).toEqual([
      {
        id: kept.value,
        kind: "fixed",
        pours: [{ potId: savings.data.id.value, value: 2000 }],
      },
    ]);
  });

  it("does not touch or return other users' rules", async () => {
    const userId = Id.generate();
    const otherUserId = Id.generate();
    const { uow, repo, savings } = await setup(userId);
    await repo.save(
      makeAllocationPipe(
        [{ kind: "fixed", pours: [[savings, 1000]] }],
        otherUserId,
      ),
    );
    await uow.commit();

    await repo.save(makeAllocationPipe([], userId));
    await uow.commit();

    expect(await repo.findByUser(userId)).toMatchObject({
      data: { rules: [] },
    });
    expect((await repo.findByUser(otherUserId)).data.rules).toHaveLength(1);
  });

  it("persists each rule's criteria", async () => {
    const userId = Id.generate();
    const { uow, repo, savings } = await setup(userId);
    const tagRepo = new DrizzleTagRepository(db, uow);
    const bonus = makeTag({ name: "bonus", userId: userId.value });
    const rent = makeTag({ name: "rent", userId: userId.value });
    await tagRepo.save(bonus);
    await tagRepo.save(rent);
    await uow.commit();
    await repo.save(
      makeAllocationPipe(
        [
          {
            kind: "fixed",
            pours: [[savings, 1000]],
            criteria: { nameContains: "salary", tags: [bonus, rent] },
          },
          { kind: "fixed", pours: [[savings, 2000]] },
        ],
        userId,
      ),
    );
    await uow.commit();

    const [narrowed, everyIncome] = (await repo.findByUser(userId)).data.rules;

    expect(narrowed.data.criteria.nameContains).toBe("salary");
    expect(narrowed.data.criteria.tagIds.map((id) => id.value).sort()).toEqual(
      [bonus.data.id.value, rent.data.id.value].sort(),
    );
    expect(everyIncome.data.criteria.isEmpty).toBe(true);
  });
});
