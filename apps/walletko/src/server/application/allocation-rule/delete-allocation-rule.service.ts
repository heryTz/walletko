import type { AllocationPipeRepository } from "src/server/domain/allocation-rule/allocation-pipe.repository";
import type { UnitOfWork } from "src/server/domain/shared/unit-of-work";
import { Id } from "src/server/domain/shared/value-object/id";

type DeleteAllocationRuleCommand = { ruleId: string; userId: string };

export class DeleteAllocationRuleService {
  constructor(
    private ctx: { pipeRepo: AllocationPipeRepository; uow: UnitOfWork },
  ) {}

  async execute(cmd: DeleteAllocationRuleCommand) {
    const pipe = await this.ctx.pipeRepo.findByUser(new Id(cmd.userId));
    pipe.deleteRule(new Id(cmd.ruleId));
    await this.ctx.pipeRepo.save(pipe);
    await this.ctx.uow.commit();
  }
}
