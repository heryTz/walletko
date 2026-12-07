CREATE TYPE "public"."allocation_rule_kind" AS ENUM('percentage', 'fixed');--> statement-breakpoint
CREATE TABLE "allocation_rule_pours" (
	"rule_id" text NOT NULL,
	"pot_id" text NOT NULL,
	"position" integer NOT NULL,
	"value" bigint NOT NULL,
	CONSTRAINT "allocation_rule_pours_rule_id_pot_id_pk" PRIMARY KEY("rule_id","pot_id")
);
--> statement-breakpoint
CREATE TABLE "allocation_rules" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"position" integer NOT NULL,
	"kind" "allocation_rule_kind" NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "allocation_rule_pours" ADD CONSTRAINT "allocation_rule_pours_rule_id_allocation_rules_id_fk" FOREIGN KEY ("rule_id") REFERENCES "public"."allocation_rules"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "allocation_rule_pours" ADD CONSTRAINT "allocation_rule_pours_pot_id_pots_id_fk" FOREIGN KEY ("pot_id") REFERENCES "public"."pots"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "allocation_rule_pours_pot_id_idx" ON "allocation_rule_pours" USING btree ("pot_id");--> statement-breakpoint
CREATE UNIQUE INDEX "allocation_rules_user_id_position_idx" ON "allocation_rules" USING btree ("user_id","position");--> statement-breakpoint
INSERT INTO "allocation_rules" ("id", "user_id", "position", "kind")
SELECT 'r' || substr(md5(random()::text || "user_id"), 1, 24), "user_id", 0, 'percentage'
FROM "pots"
WHERE "archived_at" IS NULL
GROUP BY "user_id";--> statement-breakpoint
INSERT INTO "allocation_rule_pours" ("rule_id", "pot_id", "position", "value")
SELECT r."id", p."id", row_number() OVER (PARTITION BY p."user_id" ORDER BY p."is_default", p."created_at", p."id") - 1, p."percentage"
FROM "pots" p
JOIN "allocation_rules" r ON r."user_id" = p."user_id"
WHERE p."archived_at" IS NULL;--> statement-breakpoint
ALTER TABLE "pots" DROP COLUMN "percentage";