-- CreateEnum
CREATE TYPE "OrderTrackingStep" AS ENUM ('picked_up', 'in_transit', 'out_for_delivery', 'delivered');

-- AlterTable
ALTER TABLE "Order" ADD COLUMN     "carrierName" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "carrierPhone" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "discount" DECIMAL(10,2) NOT NULL DEFAULT 0,
ADD COLUMN     "estimatedDeliveryBy" TIMESTAMP(3),
ADD COLUMN     "shippingFee" DECIMAL(10,2) NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "OrderTrackingEvent" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "step" "OrderTrackingStep" NOT NULL,
    "at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OrderTrackingEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OrderTrackingUpdate" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "at" TIMESTAMP(3) NOT NULL,
    "description" TEXT NOT NULL,
    "location" TEXT NOT NULL DEFAULT '',

    CONSTRAINT "OrderTrackingUpdate_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "OrderTrackingEvent_orderId_idx" ON "OrderTrackingEvent"("orderId");

-- CreateIndex
CREATE UNIQUE INDEX "OrderTrackingEvent_orderId_step_key" ON "OrderTrackingEvent"("orderId", "step");

-- CreateIndex
CREATE INDEX "OrderTrackingUpdate_orderId_idx" ON "OrderTrackingUpdate"("orderId");

-- AddForeignKey
ALTER TABLE "OrderTrackingEvent" ADD CONSTRAINT "OrderTrackingEvent_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderTrackingUpdate" ADD CONSTRAINT "OrderTrackingUpdate_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;
