ALTER TABLE "saved_views" ALTER COLUMN "updated_at" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "saved_views" ALTER COLUMN "updated_at" DROP NOT NULL;