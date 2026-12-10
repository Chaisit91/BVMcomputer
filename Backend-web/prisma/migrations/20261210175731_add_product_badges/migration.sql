-- CreateEnum
CREATE TYPE "ProductBadge" AS ENUM ('sale', 'bestseller', 'new', 'hot');

-- AlterTable
ALTER TABLE "Product" ADD COLUMN     "badge" "ProductBadge",
ADD COLUMN     "dealStartStock" INTEGER,
ADD COLUMN     "isRecommended" BOOLEAN NOT NULL DEFAULT false;
