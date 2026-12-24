-- AlterEnum
ALTER TYPE "BannerType" ADD VALUE 'category_hero';

-- AlterTable
ALTER TABLE "Banner" ADD COLUMN     "categorySlug" TEXT NOT NULL DEFAULT '';
