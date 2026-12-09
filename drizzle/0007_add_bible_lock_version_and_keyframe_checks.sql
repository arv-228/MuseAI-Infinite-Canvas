ALTER TABLE `identities` ADD COLUMN `lock_version` integer DEFAULT 1 NOT NULL;
--> statement-breakpoint
ALTER TABLE `identities` ADD COLUMN `updated_at` integer;
--> statement-breakpoint
CREATE TABLE `keyframe_checks` (
	`id` text PRIMARY KEY NOT NULL,
	`project_id` text NOT NULL,
	`blob_key` text NOT NULL,
	`identity_id` text,
	`identity_name` text NOT NULL,
	`identity_lock_version` integer,
	`verdict` text NOT NULL,
	`score` integer,
	`face_note` text DEFAULT '' NOT NULL,
	`hair_note` text DEFAULT '' NOT NULL,
	`outfit_note` text DEFAULT '' NOT NULL,
	`build_note` text DEFAULT '' NOT NULL,
	`summary` text DEFAULT '' NOT NULL,
	`created_at` integer NOT NULL
);
