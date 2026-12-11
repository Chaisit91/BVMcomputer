-- AlterTable
ALTER TABLE "CustomBuild" ADD COLUMN "orderId" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "CustomBuild_orderId_key" ON "CustomBuild"("orderId");

-- AddForeignKey
ALTER TABLE "CustomBuild" ADD CONSTRAINT "CustomBuild_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE SET NULL ON UPDATE CASCADE;
