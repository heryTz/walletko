"use server";
import { createServerFn } from "@tanstack/react-start";
import { AddAllocationRuleService } from "src/server/application/allocation-rule/add-allocation-rule.service";
import { DeleteAllocationRuleService } from "src/server/application/allocation-rule/delete-allocation-rule.service";
import { EditAllocationRuleService } from "src/server/application/allocation-rule/edit-allocation-rule.service";
import { ReorderAllocationRulesService } from "src/server/application/allocation-rule/reorder-allocation-rules.service";
import { toCriteria } from "src/server/application/allocation-rule/to-allocation-rule";
import { authMiddleware } from "src/server/auth/middleware";
import type { AllocationRuleDTO } from "src/server/contracts/allocation-rule";
import { Id } from "src/server/domain/shared/value-object/id";
import { DrizzleAllocationPipeRepository } from "src/server/infrastructure/allocation-rule/drizzle-allocation-pipe.repository";
import { db } from "src/server/infrastructure/db/client";
import { DrizzlePotRepository } from "src/server/infrastructure/pot-collection/drizzle-pot.repository";
import { DrizzleUnitOfWork } from "src/server/infrastructure/shared/drizzle-unit-of-work";
import { DrizzleTagRepository } from "src/server/infrastructure/tag/drizzle-tag.repository";
import { z } from "zod";

export const listAllocationRulesFn = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }): Promise<AllocationRuleDTO[]> => {
    const userId = new Id(context.session.user.id);
    const uow = new DrizzleUnitOfWork(db);
    const pipe = await new DrizzleAllocationPipeRepository(db, uow).findByUser(
      userId,
    );
    return pipe.data.rules.map((rule) => ({
      id: rule.data.id.value,
      criteria: {
        nameContains: rule.data.criteria.nameContains,
        tagIds: rule.data.criteria.tagIds.map((id) => id.value),
      },
      kind: rule.data.kind,
      pours: rule.data.pours.map((pour) => ({
        potId: pour.potId.value,
        value:
          "percentage" in pour ? pour.percentage.value : pour.amount.rawCents,
      })),
    }));
  });

const criteriaSchema = z.object({
  nameContains: z.string(),
  tagIds: z.array(z.string()),
});

const allocationRuleSchema = z
  .object({
    criteria: criteriaSchema,
    kind: z.enum(["percentage", "fixed"]),
    pours: z
      .array(z.object({ potId: z.string(), value: z.number().min(0) }))
      .min(1),
  })
  .refine(
    (d) =>
      d.kind === "fixed" ||
      (d.pours.every((p) => Number.isInteger(p.value)) &&
        d.pours.reduce((s, p) => s + p.value, 0) <= 100),
    { message: "Percentages must be whole numbers totalling at most 100" },
  );

export const addAllocationRuleFn = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(allocationRuleSchema)
  .handler(async ({ data, context }) => {
    const uow = new DrizzleUnitOfWork(db);
    return new AddAllocationRuleService({
      potRepo: new DrizzlePotRepository(db, uow),
      pipeRepo: new DrizzleAllocationPipeRepository(db, uow),
      tagRepo: new DrizzleTagRepository(db, uow),
      uow,
    }).execute({ ...data, userId: context.session.user.id });
  });

const editAllocationRuleSchema = allocationRuleSchema.and(
  z.object({ ruleId: z.string() }),
);

export const editAllocationRuleFn = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(editAllocationRuleSchema)
  .handler(async ({ data, context }) => {
    const uow = new DrizzleUnitOfWork(db);
    await new EditAllocationRuleService({
      potRepo: new DrizzlePotRepository(db, uow),
      pipeRepo: new DrizzleAllocationPipeRepository(db, uow),
      tagRepo: new DrizzleTagRepository(db, uow),
      uow,
    }).execute({ ...data, userId: context.session.user.id });
  });

const deleteAllocationRuleSchema = z.object({ ruleId: z.string() });

export const deleteAllocationRuleFn = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(deleteAllocationRuleSchema)
  .handler(async ({ data, context }) => {
    const uow = new DrizzleUnitOfWork(db);
    await new DeleteAllocationRuleService({
      pipeRepo: new DrizzleAllocationPipeRepository(db, uow),
      uow,
    }).execute({ ...data, userId: context.session.user.id });
  });

const reorderAllocationRulesSchema = z.object({ ruleIds: z.array(z.string()) });

export const reorderAllocationRulesFn = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(reorderAllocationRulesSchema)
  .handler(async ({ data, context }) => {
    const uow = new DrizzleUnitOfWork(db);
    await new ReorderAllocationRulesService({
      pipeRepo: new DrizzleAllocationPipeRepository(db, uow),
      uow,
    }).execute({ ...data, userId: context.session.user.id });
  });

const testAllocationCriteriaSchema = z.object({
  criteria: criteriaSchema,
  sample: z.object({ name: z.string(), tagIds: z.array(z.string()) }),
});

export const testAllocationCriteriaFn = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(testAllocationCriteriaSchema)
  .handler(async ({ data }) => ({
    matches: toCriteria(data.criteria).matches({
      name: data.sample.name,
      tagIds: data.sample.tagIds.map((id) => new Id(id)),
    }),
  }));
