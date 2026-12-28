ALTER TABLE "posts" ADD COLUMN "media_urls" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
CREATE INDEX "posts_expires_idx" ON "posts" USING btree ("expires_at");