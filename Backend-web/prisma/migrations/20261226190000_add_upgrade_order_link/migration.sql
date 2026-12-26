-- AlterTable
ALTER TABLE "ComputerUpgrade" ADD COLUMN     "orderId" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "ComputerUpgrade_orderId_key" ON "ComputerUpgrade"("orderId");

-- AddForeignKey
ALTER TABLE "ComputerUpgrade" ADD CONSTRAINT "ComputerUpgrade_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE SET NULL ON UPDATE CASCADE;

