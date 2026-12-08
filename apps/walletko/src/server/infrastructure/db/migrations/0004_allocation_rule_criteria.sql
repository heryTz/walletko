CREATE TABLE "allocation_rule_tags" (
	"rule_id" text NOT NULL,
	"tag_id" text NOT NULL,
	CONSTRAINT "allocation_rule_tags_rule_id_tag_id_pk" PRIMARY KEY("rule_id","tag_id")
);
--> statement-breakpoint
ALTER TABLE "allocation_rules" ADD COLUMN "name_contains" text;--> statement-breakpoint
ALTER TABLE "allocation_rule_tags" ADD CONSTRAINT "allocation_rule_tags_rule_id_allocation_rules_id_fk" FOREIGN KEY ("rule_id") REFERENCES "public"."allocation_rules"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "allocation_rule_tags" ADD CONSTRAINT "allocation_rule_tags_tag_id_tags_id_fk" FOREIGN KEY ("tag_id") REFERENCES "public"."tags"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "allocation_rule_tags_tag_id_idx" ON "allocation_rule_tags" USING btree ("tag_id");