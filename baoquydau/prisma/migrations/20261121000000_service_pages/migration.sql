-- DropIndex
DROP INDEX `Faq_topic_idx` ON `Faq`;

-- AlterTable
ALTER TABLE `Faq` DROP COLUMN `topic`,
    ADD COLUMN `servicePageId` CHAR(36) NULL;

-- AlterTable
ALTER TABLE `Post` ADD COLUMN `servicePageId` CHAR(36) NULL;

-- AlterTable
ALTER TABLE `Visit` ADD COLUMN `servicePageId` CHAR(36) NULL;

-- CreateTable
CREATE TABLE `ServicePage` (
    `id` CHAR(36) NOT NULL,
    `name` VARCHAR(150) NOT NULL,
    `slug` VARCHAR(150) NOT NULL,
    `menuLabel` VARCHAR(60) NULL,
    `icon` VARCHAR(40) NOT NULL DEFAULT 'bi-heart-pulse',
    `sortOrder` INTEGER NOT NULL DEFAULT 0,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `showOnHome` BOOLEAN NOT NULL DEFAULT true,
    `heroTitle` VARCHAR(200) NOT NULL,
    `heroLead` VARCHAR(600) NULL,
    `coverImage` VARCHAR(500) NULL,
    `coverAlt` VARCHAR(255) NULL,
    `hotline` VARCHAR(15) NULL,
    `highlights` TEXT NULL,
    `signs` TEXT NULL,
    `steps` TEXT NULL,
    `content` MEDIUMTEXT NOT NULL,
    `priceItems` TEXT NULL,
    `concerns` TEXT NULL,
    `schemaType` ENUM('MedicalProcedure', 'MedicalTherapy') NOT NULL DEFAULT 'MedicalProcedure',
    `seoTitle` VARCHAR(150) NULL,
    `seoDescription` VARCHAR(300) NULL,
    `focusKeyword` VARCHAR(100) NULL,
    `ogImage` VARCHAR(500) NULL,
    `noindex` BOOLEAN NOT NULL DEFAULT false,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,
    `deletedAt` DATETIME(3) NULL,

    UNIQUE INDEX `ServicePage_slug_key`(`slug`),
    INDEX `ServicePage_isActive_sortOrder_idx`(`isActive`, `sortOrder`),
    INDEX `ServicePage_deletedAt_idx`(`deletedAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE INDEX `Faq_servicePageId_idx` ON `Faq`(`servicePageId`);

-- CreateIndex
CREATE INDEX `Post_servicePageId_idx` ON `Post`(`servicePageId`);

-- CreateIndex
CREATE INDEX `Visit_servicePageId_idx` ON `Visit`(`servicePageId`);

-- AddForeignKey
ALTER TABLE `Post` ADD CONSTRAINT `Post_servicePageId_fkey` FOREIGN KEY (`servicePageId`) REFERENCES `ServicePage`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Faq` ADD CONSTRAINT `Faq_servicePageId_fkey` FOREIGN KEY (`servicePageId`) REFERENCES `ServicePage`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Visit` ADD CONSTRAINT `Visit_servicePageId_fkey` FOREIGN KEY (`servicePageId`) REFERENCES `ServicePage`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

