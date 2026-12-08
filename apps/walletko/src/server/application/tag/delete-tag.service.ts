import type { AllocationPipeRepository } from "src/server/domain/allocation-rule/allocation-pipe.repository";
import type { UnitOfWork } from "src/server/domain/shared/unit-of-work";
import { Id } from "src/server/domain/shared/value-object/id";
import type { TagRepository } from "src/server/domain/tag/tag.repository";

type DeleteTagCommand = { tagId: string; userId: string };

export class DeleteTagService {
  constructor(
    private ctx: {
      tagRepo: TagRepository;
      pipeRepo: AllocationPipeRepository;
      uow: UnitOfWork;
    },
  ) {}

  async execute(cmd: DeleteTagCommand): Promise<void> {
    const userId = new Id(cmd.userId);
    const tagId = new Id(cmd.tagId);
    const pipe = await this.ctx.pipeRepo.findByUser(userId);
    pipe.removeTag(tagId);
    await this.ctx.pipeRepo.save(pipe);
    await this.ctx.tagRepo.remove(tagId, userId);
    await this.ctx.uow.commit();
  }
}
