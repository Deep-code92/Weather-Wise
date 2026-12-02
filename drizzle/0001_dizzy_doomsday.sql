CREATE TABLE `saved_places` (
	`id` int AUTO_INCREMENT NOT NULL,
	`visitorKey` varchar(36) NOT NULL,
	`placeId` int NOT NULL,
	`name` varchar(120) NOT NULL,
	`region` varchar(120),
	`country` varchar(120),
	`latitude` double NOT NULL,
	`longitude` double NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `saved_places_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `weather_preferences` (
	`visitorKey` varchar(36) NOT NULL,
	`temperatureUnit` enum('celsius','fahrenheit') NOT NULL DEFAULT 'celsius',
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `weather_preferences_visitorKey` PRIMARY KEY(`visitorKey`)
);
