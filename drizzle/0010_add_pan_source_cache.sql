CREATE TABLE `pan_source_cache` (
	`blob_key` text PRIMARY KEY NOT NULL,
	`is_sheet` integer,
	`portrait_box` text,
	`crop_blob_key` text,
	`created_at` integer NOT NULL
);
