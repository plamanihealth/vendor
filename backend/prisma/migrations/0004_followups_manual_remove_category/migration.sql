-- CreateEnum
CREATE TYPE "FollowUpStatus" AS ENUM ('PENDING', 'DONE', 'CLEARED');

-- AlterEnum
ALTER TYPE "CallDirection" ADD VALUE 'MANUAL';

-- AlterTable
ALTER TABLE "Vendor" DROP COLUMN "category";

-- AlterTable
ALTER TABLE "VendorNote" ADD COLUMN     "followUpAt" TIMESTAMP(3),
ADD COLUMN     "followUpStatus" "FollowUpStatus";

-- CreateIndex
CREATE INDEX "VendorNote_userId_followUpStatus_followUpAt_idx" ON "VendorNote"("userId", "followUpStatus", "followUpAt");
