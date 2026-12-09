ALTER TABLE `identities` DROP COLUMN `description`;
--> statement-breakpoint
ALTER TABLE `identities` DROP COLUMN `lock_version`;
--> statement-breakpoint
DROP TABLE IF EXISTS `keyframe_checks`;
