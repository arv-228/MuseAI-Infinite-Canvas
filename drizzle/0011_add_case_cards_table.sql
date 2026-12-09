CREATE TABLE `case_cards` (
	`id` text PRIMARY KEY NOT NULL,
	`project_id` text NOT NULL,
	`title` text NOT NULL,
	`prompt_points` text NOT NULL DEFAULT '',
	`result_summary` text NOT NULL DEFAULT '',
	`drift` text NOT NULL DEFAULT '',
	`lesson` text NOT NULL DEFAULT '',
	`source` text DEFAULT 'manual' NOT NULL,
	`created_at` integer NOT NULL
);
