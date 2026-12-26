-- AlterTable
ALTER TABLE "ComputerUpgrade" ADD COLUMN     "requestedByCustomer" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "CustomBuild" ADD COLUMN     "requestedByCustomer" BOOLEAN NOT NULL DEFAULT false;


-- Requests customers had already sent: only the storefront writes these markers.
UPDATE "CustomBuild" SET "requestedByCustomer" = true WHERE "orderNo" LIKE 'BLD-%';
UPDATE "ComputerUpgrade" SET "requestedByCustomer" = true WHERE "customerPhone" <> '';
