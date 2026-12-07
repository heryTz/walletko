import type { AllocationPipeRepository } from "src/server/domain/allocation-rule/allocation-pipe.repository";
import type { UnitOfWork } from "src/server/domain/shared/unit-of-work";
import { Id } from "src/server/domain/shared/value-object/id";

type ReorderAllocationRulesCommand = { ruleIds: string[]; userId: string };

export class ReorderAllocationRulesService {
  constructor(
    private ctx: { pipeRepo: AllocationPipeRepository; uow: UnitOfWork },
  ) {}

  async execute(cmd: ReorderAllocationRulesCommand) {
    const pipe = await this.ctx.pipeRepo.findByUser(new Id(cmd.userId));
    pipe.reorder(cmd.ruleIds.map((id) => new Id(id)));
    await this.ctx.pipeRepo.save(pipe);
    await this.ctx.uow.commit();
  }
}
