-- AlterTable
ALTER TABLE "Customer" ADD COLUMN     "passwordResetExpiresAt" TIMESTAMP(3),
ADD COLUMN     "passwordResetTokenHash" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "Customer_passwordResetTokenHash_key" ON "Customer"("passwordResetTokenHash");
