-- AlterTable
ALTER TABLE `Faq` ADD COLUMN `deletedAt` DATETIME(3) NULL,
    ADD COLUMN `topic` VARCHAR(30) NULL;

-- CreateIndex
CREATE INDEX `Faq_topic_idx` ON `Faq`(`topic`);

-- CreateIndex
CREATE INDEX `Faq_deletedAt_idx` ON `Faq`(`deletedAt`);
