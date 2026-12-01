CREATE TABLE `campus_visitors` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`token` text NOT NULL,
	`slot` integer NOT NULL,
	`last_seen` integer NOT NULL,
	`pose` text NOT NULL,
	CONSTRAINT "valid_slot" CHECK("campus_visitors"."slot" BETWEEN 0 AND 31)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `campus_visitors_token_unique` ON `campus_visitors` (`token`);--> statement-breakpoint
CREATE UNIQUE INDEX `campus_visitors_slot_unique` ON `campus_visitors` (`slot`);