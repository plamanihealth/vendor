-- Rename Vendor -> MyContact while preserving all existing records and constraints
ALTER TABLE "Vendor" RENAME TO "MyContact";
ALTER TABLE "MyContact" RENAME CONSTRAINT "Vendor_pkey" TO "MyContact_pkey";
ALTER TABLE "MyContact" RENAME CONSTRAINT "Vendor_userId_fkey" TO "MyContact_userId_fkey";
ALTER INDEX "Vendor_userId_updatedAt_id_idx" RENAME TO "MyContact_userId_updatedAt_id_idx";
ALTER INDEX "Vendor_userId_phoneInt64_idx" RENAME TO "MyContact_userId_phoneInt64_idx";

-- Rename CallLog.vendorId -> CallLog.contactId while preserving all existing call logs
ALTER TABLE "CallLog" RENAME COLUMN "vendorId" TO "contactId";
ALTER TABLE "CallLog" RENAME CONSTRAINT "CallLog_vendorId_fkey" TO "CallLog_contactId_fkey";
ALTER INDEX "CallLog_vendorId_calledAt_id_idx" RENAME TO "CallLog_contactId_calledAt_id_idx";

-- Rename VendorNote -> ContactNote and make contactId optional for standalone follow-ups
ALTER TABLE "VendorNote" RENAME TO "ContactNote";
ALTER TABLE "ContactNote" RENAME COLUMN "vendorId" TO "contactId";
ALTER TABLE "ContactNote" ALTER COLUMN "contactId" DROP NOT NULL;
ALTER TABLE "ContactNote" RENAME CONSTRAINT "VendorNote_pkey" TO "ContactNote_pkey";
ALTER TABLE "ContactNote" RENAME CONSTRAINT "VendorNote_userId_fkey" TO "ContactNote_userId_fkey";
ALTER TABLE "ContactNote" RENAME CONSTRAINT "VendorNote_vendorId_fkey" TO "ContactNote_contactId_fkey";
ALTER TABLE "ContactNote" RENAME CONSTRAINT "VendorNote_callLogId_fkey" TO "ContactNote_callLogId_fkey";
ALTER INDEX "VendorNote_userId_updatedAt_id_idx" RENAME TO "ContactNote_userId_updatedAt_id_idx";
ALTER INDEX "VendorNote_callLogId_notedAt_idx" RENAME TO "ContactNote_callLogId_notedAt_idx";
ALTER INDEX "VendorNote_vendorId_notedAt_idx" RENAME TO "ContactNote_contactId_notedAt_idx";
ALTER INDEX "VendorNote_userId_followUpStatus_followUpAt_idx" RENAME TO "ContactNote_userId_followUpStatus_followUpAt_idx";
