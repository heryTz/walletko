import type { Id } from "../shared/value-object/id";
import type { AllocationPipe } from "./allocation-pipe";

export interface AllocationPipeRepository {
  findByUser(userId: Id): Promise<AllocationPipe>;
  save(pipe: AllocationPipe): Promise<void>;
}
