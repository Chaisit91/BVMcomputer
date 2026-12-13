-- Product.aiCatalogId is being replaced as part of the database redesign.
-- DropIndex
DROP INDEX "Product_aiCatalogId_idx";

-- AlterTable
ALTER TABLE "Product" DROP COLUMN "aiCatalogId";
