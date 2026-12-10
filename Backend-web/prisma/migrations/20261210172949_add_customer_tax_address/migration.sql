-- CreateEnum
CREATE TYPE "TaxPayerType" AS ENUM ('individual', 'company');

-- CreateTable
CREATE TABLE "CustomerTaxAddress" (
    "id" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "payerType" "TaxPayerType" NOT NULL,
    "name" TEXT NOT NULL,
    "taxId" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "addressLine" TEXT NOT NULL,
    "subdistrict" TEXT NOT NULL,
    "district" TEXT NOT NULL,
    "province" TEXT NOT NULL,
    "postalCode" TEXT NOT NULL,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CustomerTaxAddress_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "CustomerTaxAddress_customerId_idx" ON "CustomerTaxAddress"("customerId");

-- AddForeignKey
ALTER TABLE "CustomerTaxAddress" ADD CONSTRAINT "CustomerTaxAddress_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE CASCADE ON UPDATE CASCADE;
