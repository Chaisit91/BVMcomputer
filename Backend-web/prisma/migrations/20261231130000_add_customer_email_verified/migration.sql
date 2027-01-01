ALTER TABLE "Customer" ADD COLUMN IF NOT EXISTS "emailVerifiedAt" TIMESTAMP(3);
-- Accounts that existed before verification keep their coupons.
UPDATE "Customer" SET "emailVerifiedAt" = "registeredAt" WHERE "emailVerifiedAt" IS NULL;
