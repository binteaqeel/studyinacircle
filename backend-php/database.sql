-- ============================================================================
-- StudyCircle MySQL Database Schema & Seed Data (for XAMPP / phpMyAdmin)
-- ============================================================================
-- How to import:
-- 1. Open XAMPP Control Panel and start Apache + MySQL.
-- 2. Visit http://localhost/phpmyadmin
-- 3. Click "Import" -> Choose this file (database.sql) -> Click "Import" / "Go".
-- ============================================================================

CREATE DATABASE IF NOT EXISTS `studycircle`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `studycircle`;

SET FOREIGN_KEY_CHECKS = 0;
DROP TABLE IF EXISTS `user_sessions`;
DROP TABLE IF EXISTS `study_sessions`;
DROP TABLE IF EXISTS `user_availability`;
DROP TABLE IF EXISTS `user_courses`;
DROP TABLE IF EXISTS `courses`;
DROP TABLE IF EXISTS `users`;
SET FOREIGN_KEY_CHECKS = 1;

-- 1. Students / Users table
CREATE TABLE `users` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `slug` VARCHAR(64) NOT NULL,
  `full_name` VARCHAR(120) NOT NULL,
  `email` VARCHAR(160) NOT NULL,
  `password_hash` VARCHAR(255) NOT NULL,
  `university` VARCHAR(160) NOT NULL DEFAULT 'Karachi Institute of Economics and Technology',
  `year_label` VARCHAR(40) NOT NULL DEFAULT '2nd year',
  `major` VARCHAR(120) NOT NULL DEFAULT 'Computer Science',
  `semester` VARCHAR(40) NOT NULL DEFAULT 'Semester 3',
  `degree_program` VARCHAR(120) NOT NULL DEFAULT 'BSc Computer Science',
  `primary_intent` ENUM('Learn together', 'Get help', 'Offer help') NOT NULL DEFAULT 'Learn together',
  `location_mode` ENUM('On campus + online', 'On campus', 'Online') NOT NULL DEFAULT 'On campus + online',
  `bio_short` VARCHAR(255) NOT NULL DEFAULT '',
  `quote_text` TEXT NULL,
  `study_goals_json` JSON NULL,
  `study_style_json` JSON NULL,
  `response_time` VARCHAR(80) NOT NULL DEFAULT 'Usually responds within a day',
  `avatar_url` VARCHAR(255) NULL,
  `initials` VARCHAR(4) NOT NULL,
  `avatar_bg` VARCHAR(16) NOT NULL DEFAULT '#DCE9C6',
  `avatar_text` VARCHAR(16) NOT NULL DEFAULT '#1D5639',
  `is_verified` TINYINT(1) NOT NULL DEFAULT 1,
  `profile_completed` TINYINT(1) NOT NULL DEFAULT 0,
  `match_score` INT NOT NULL DEFAULT 85,
  `availability_label` VARCHAR(100) NOT NULL DEFAULT 'Tomorrow, 2:00–5:00 PM',
  `availability_order` INT NOT NULL DEFAULT 10,
  `shared_availability` TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_users_slug` (`slug`),
  UNIQUE KEY `uq_users_email` (`email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Courses catalog
CREATE TABLE `courses` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `code` VARCHAR(20) NOT NULL,
  `name` VARCHAR(120) NOT NULL,
  `topics_json` JSON NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_courses_code` (`code`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. User enrolled courses & strengths/needs
CREATE TABLE `user_courses` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` INT UNSIGNED NOT NULL,
  `course_id` INT UNSIGNED NOT NULL,
  `needs_help` VARCHAR(120) NOT NULL DEFAULT '',
  `can_help` VARCHAR(120) NOT NULL DEFAULT '',
  `is_primary` TINYINT(1) NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_user_course` (`user_id`, `course_id`),
  CONSTRAINT `fk_uc_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_uc_course` FOREIGN KEY (`course_id`) REFERENCES `courses` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Weekly study availability blocks
CREATE TABLE `user_availability` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` INT UNSIGNED NOT NULL,
  `day_short` ENUM('MON', 'TUE', 'WED', 'THU', 'FRI') NOT NULL,
  `date_num` VARCHAR(4) NOT NULL DEFAULT '23',
  `slot_key` ENUM('morning', 'afternoon') NOT NULL DEFAULT 'afternoon',
  `time_range` VARCHAR(40) NOT NULL,
  `is_available` TINYINT(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_user_day_slot` (`user_id`, `day_short`, `slot_key`),
  CONSTRAINT `fk_ua_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. Study sessions & requests (incoming, sent, upcoming, completed history)
CREATE TABLE `study_sessions` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `sender_id` INT UNSIGNED NOT NULL,
  `recipient_id` INT UNSIGNED NOT NULL,
  `course_id` INT UNSIGNED NOT NULL,
  `target_topic` VARCHAR(120) NOT NULL,
  `title` VARCHAR(180) NOT NULL,
  `agenda` TEXT NOT NULL,
  `session_date` DATE NOT NULL,
  `start_time` VARCHAR(20) NOT NULL,
  `end_time` VARCHAR(20) NOT NULL,
  `duration_minutes` INT NOT NULL DEFAULT 90,
  `location_type` ENUM('On campus', 'Online') NOT NULL DEFAULT 'On campus',
  `location_detail` VARCHAR(180) NOT NULL,
  `status` ENUM('pending', 'accepted', 'rescheduled', 'declined', 'completed') NOT NULL DEFAULT 'pending',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_ss_sender` (`sender_id`),
  KEY `idx_ss_recipient` (`recipient_id`),
  KEY `idx_ss_status` (`status`),
  CONSTRAINT `fk_ss_sender` FOREIGN KEY (`sender_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_ss_recipient` FOREIGN KEY (`recipient_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_ss_course` FOREIGN KEY (`course_id`) REFERENCES `courses` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. Server-side Bearer session tokens (stores SHA-256 hash only)
CREATE TABLE `user_sessions` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` INT UNSIGNED NOT NULL,
  `token_hash` CHAR(64) NOT NULL,
  `expires_at` DATETIME NOT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_token_hash` (`token_hash`),
  CONSTRAINT `fk_us_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- Clean schema only (no mock/seed data included).
-- Create accounts, courses, availability, and study sessions directly in the app.
-- ============================================================================
