import {
  bigint,
  index,
  integer,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { pots } from "./pot";

export const allocationRuleKind = pgEnum("allocation_rule_kind", [
  "percentage",
  "fixed",
]);

export const allocationRules = pgTable(
  "allocation_rules",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").notNull(),
    position: integer("position").notNull(),
    kind: allocationRuleKind("kind").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("allocation_rules_user_id_position_idx").on(
      t.userId,
      t.position,
    ),
  ],
);

export const allocationRulePours = pgTable(
  "allocation_rule_pours",
  {
    ruleId: text("rule_id")
      .notNull()
      .references(() => allocationRules.id, { onDelete: "cascade" }),
    potId: text("pot_id")
      .notNull()
      .references(() => pots.id, { onDelete: "restrict" }),
    position: integer("position").notNull(),
    value: bigint("value", { mode: "number" }).notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.ruleId, t.potId] }),
    index("allocation_rule_pours_pot_id_idx").on(t.potId),
  ],
);
