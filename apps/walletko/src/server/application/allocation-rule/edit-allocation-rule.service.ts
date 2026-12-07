import type { AllocationPipeRepository } from "src/server/domain/allocation-rule/allocation-pipe.repository";
import type { PotRepository } from "src/server/domain/pot-collection/pot.repository";
import type { UnitOfWork } from "src/server/domain/shared/unit-of-work";
import { Id } from "src/server/domain/shared/value-object/id";
import {
  type AllocationRuleInput,
  toAllocationRule,
} from "./to-allocation-rule";

type EditAllocationRuleCommand = AllocationRuleInput & {
  ruleId: string;
  userId: string;
};

export class EditAllocationRuleService {
  constructor(
    private ctx: {
      potRepo: PotRepository;
      pipeRepo: AllocationPipeRepository;
      uow: UnitOfWork;
    },
  ) {}

  async execute(cmd: EditAllocationRuleCommand) {
    const userId = new Id(cmd.userId);
    const pots = await this.ctx.potRepo.findAll(userId);
    const pipe = await this.ctx.pipeRepo.findByUser(userId);
    pipe.replaceRule(toAllocationRule(new Id(cmd.ruleId), cmd), pots);
    await this.ctx.pipeRepo.save(pipe);
    await this.ctx.uow.commit();
  }
}
