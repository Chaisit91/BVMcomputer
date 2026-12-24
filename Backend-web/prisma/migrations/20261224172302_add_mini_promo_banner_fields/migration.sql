-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "BannerType" ADD VALUE 'mini_promo_left';
ALTER TYPE "BannerType" ADD VALUE 'mini_promo_right';

-- AlterTable
ALTER TABLE "Banner" ADD COLUMN     "linkLabel" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "sortOrder" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "subtitle" TEXT NOT NULL DEFAULT '';
