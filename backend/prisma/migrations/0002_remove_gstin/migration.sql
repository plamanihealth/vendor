-- Remove GSTIN columns from User and Vendor
ALTER TABLE "User" DROP COLUMN IF EXISTS "gstin";
ALTER TABLE "Vendor" DROP COLUMN IF EXISTS "gstin";
