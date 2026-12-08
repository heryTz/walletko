import { sql } from "drizzle-orm";
import type { TestDb } from "./db";

export async function truncateAll(db: TestDb): Promise<void> {
  await db.execute(
    sql`TRUNCATE allocation_rule_tags, allocation_rule_pours, allocation_rules, tags, pots, transactions, pot_allocations, expense_allocations, transaction_tags, saved_views, "user", session, account, verification CASCADE`,
  );
}
