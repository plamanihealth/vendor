-- Non-destructive partial & functional indexes for cursor/keyset pagination (Recents, Contacts, Follow-Ups).
-- Plain CREATE INDEX IF NOT EXISTS is used because Prisma migrate deploy executes migrations inside a transaction block.
-- Zero table drops, column drops, or data modifications.

-- Contacts A-Z list & keyset pagination (active contacts only)
CREATE INDEX IF NOT EXISTS "MyContact_userId_active_sortKey_id_idx"
  ON "MyContact" ("userId", LOWER(COALESCE(NULLIF(TRIM("name"), ''), '~')) ASC, "id" ASC)
  WHERE "deletedAt" IS NULL;

-- Recents timeline & keyset pagination (active call logs only)
CREATE INDEX IF NOT EXISTS "CallLog_userId_active_calledAt_id_idx"
  ON "CallLog" ("userId", "calledAt" DESC, "id" DESC)
  WHERE "deletedAt" IS NULL;

-- Per-contact timeline pagination (active call logs only)
CREATE INDEX IF NOT EXISTS "CallLog_userId_contactId_active_calledAt_id_idx"
  ON "CallLog" ("userId", "contactId", "calledAt" DESC, "id" DESC)
  WHERE "deletedAt" IS NULL;

-- Recents Missed tab & bounded missed badge count
CREATE INDEX IF NOT EXISTS "CallLog_userId_missed_calledAt_id_idx"
  ON "CallLog" ("userId", "calledAt" DESC, "id" DESC)
  WHERE "deletedAt" IS NULL AND "direction" = 'MISSED'::"CallDirection";

-- Active Follow-Ups tab & bounded active follow-up badge count
CREATE INDEX IF NOT EXISTS "ContactNote_userId_followup_active_idx"
  ON "ContactNote" ("userId", "followUpAt" ASC, "id" ASC)
  WHERE "deletedAt" IS NULL AND "followUpStatus" = 'PENDING'::"FollowUpStatus" AND "followUpAt" IS NOT NULL;

-- Past Follow-Ups tab (completed reminders)
CREATE INDEX IF NOT EXISTS "ContactNote_userId_followup_past_idx"
  ON "ContactNote" ("userId", "updatedAt" DESC, "id" DESC)
  WHERE "deletedAt" IS NULL AND "followUpStatus" = 'DONE'::"FollowUpStatus";
