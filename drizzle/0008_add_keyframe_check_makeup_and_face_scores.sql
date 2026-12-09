ALTER TABLE `keyframe_checks` ADD COLUMN `makeup_note` text DEFAULT '' NOT NULL;
--> statement-breakpoint
ALTER TABLE `keyframe_checks` ADD COLUMN `face_score` integer;
--> statement-breakpoint
ALTER TABLE `keyframe_checks` ADD COLUMN `makeup_score` integer;
