CREATE TABLE `workflow_skills` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`graph_json` text NOT NULL DEFAULT '{}',
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `identities` (
	`id` text PRIMARY KEY NOT NULL,
	`project_id` text NOT NULL,
	`kind` text NOT NULL,
	`name` text NOT NULL,
	`description` text NOT NULL DEFAULT '',
	`ref_blob_key` text,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `interactive_stories` (
	`id` text PRIMARY KEY NOT NULL,
	`project_id` text NOT NULL,
	`title` text NOT NULL,
	`data_json` text NOT NULL DEFAULT '{}',
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
