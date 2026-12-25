ALTER TABLE "invites" ADD COLUMN "email" varchar(255);--> statement-breakpoint
CREATE INDEX "invites_email_idx" ON "invites" USING btree ("email");