CREATE TABLE `gallery_items` (
	`id` text PRIMARY KEY NOT NULL,
	`gallery` text NOT NULL,
	`source_id` text NOT NULL,
	`title` text DEFAULT '' NOT NULL,
	`category` text DEFAULT '' NOT NULL,
	`tags` text DEFAULT '' NOT NULL,
	`prompt_text` text DEFAULT '' NOT NULL,
	`thumb_url` text NOT NULL,
	`image_url` text NOT NULL,
	`source_url` text DEFAULT '' NOT NULL,
	`sort_index` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE `gallery_meta` (
	`id` integer PRIMARY KEY NOT NULL,
	`synced_at` integer,
	`item_count` integer DEFAULT 0 NOT NULL
);
