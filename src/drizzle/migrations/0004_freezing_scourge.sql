CREATE TABLE "money_audit_log" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"actor_id" uuid NOT NULL,
	"entity" varchar(40) NOT NULL,
	"entity_id" uuid NOT NULL,
	"action" varchar(40) NOT NULL,
	"before" text,
	"after" text,
	"note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "money_audit_log" ADD CONSTRAINT "money_audit_log_actor_id_members_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."members"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "money_audit_entity_idx" ON "money_audit_log" USING btree ("entity","entity_id");--> statement-breakpoint
CREATE INDEX "money_audit_actor_idx" ON "money_audit_log" USING btree ("actor_id");--> statement-breakpoint
CREATE INDEX "money_audit_created_idx" ON "money_audit_log" USING btree ("created_at");