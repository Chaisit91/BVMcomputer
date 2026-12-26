-- AlterTable
ALTER TABLE "ComputerUpgrade" ADD COLUMN     "customerRequest" TEXT NOT NULL DEFAULT '';

-- AlterTable
ALTER TABLE "CustomBuild" ADD COLUMN     "customerRequest" TEXT NOT NULL DEFAULT '';


-- Requests nobody has edited since they were sent: their notes are still the customer's own words.
UPDATE "CustomBuild" SET "customerRequest" = regexp_replace("notes", '^เบอร์ติดต่อ:[^\n]*\n', '')
WHERE "requestedByCustomer" AND "updatedAt" - "createdAt" < interval '1 second';
UPDATE "ComputerUpgrade" SET "customerRequest" = regexp_replace("notes", '^เบอร์ติดต่อ:[^\n]*\n', '')
WHERE "requestedByCustomer" AND "updatedAt" - "createdAt" < interval '1 second';
