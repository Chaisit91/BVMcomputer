-- AlterTable
ALTER TABLE "Product" ADD COLUMN "aiCatalogId" TEXT;

-- CreateIndex
CREATE INDEX "Product_aiCatalogId_idx" ON "Product"("aiCatalogId");
