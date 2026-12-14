-- DropIndex
DROP INDEX "Case_displayCode_key";

-- DropIndex
DROP INDEX "Cooling_displayCode_key";

-- DropIndex
DROP INDEX "Psu_displayCode_key";

-- AlterTable
ALTER TABLE "Case" DROP COLUMN "displayCode";

-- AlterTable
ALTER TABLE "Cooling" DROP COLUMN "displayCode";

-- AlterTable
ALTER TABLE "Psu" DROP COLUMN "displayCode";

