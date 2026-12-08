import type { AllocationPipeRepository } from "src/server/domain/allocation-rule/allocation-pipe.repository";
import type { PotRepository } from "src/server/domain/pot-collection/pot.repository";
import type { UnitOfWork } from "src/server/domain/shared/unit-of-work";
import { Id } from "src/server/domain/shared/value-object/id";
import type { TagRepository } from "src/server/domain/tag/tag.repository";
import {
  type AllocationRuleInput,
  toAllocationRule,
} from "./to-allocation-rule";

type AddAllocationRuleCommand = AllocationRuleInput & { userId: string };

export class AddAllocationRuleService {
  constructor(
    private ctx: {
      potRepo: PotRepository;
      pipeRepo: AllocationPipeRepository;
      tagRepo: TagRepository;
      uow: UnitOfWork;
    },
  ) {}

  async execute(cmd: AddAllocationRuleCommand) {
    const userId = new Id(cmd.userId);
    const pots = await this.ctx.potRepo.findAll(userId);
    const pipe = await this.ctx.pipeRepo.findByUser(userId);
    const tags = await this.ctx.tagRepo.findAll(userId);
    const rule = toAllocationRule(Id.generate(), cmd);
    pipe.addRule(rule, pots, tags);
    await this.ctx.pipeRepo.save(pipe);
    await this.ctx.uow.commit();
    return { id: rule.data.id.value };
  }
}
