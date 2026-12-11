-- Add normalized BigInt phone lookup index to User for original-owner fallback lookups
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "phoneInt64" BIGINT;

UPDATE "User"
SET "phoneInt64" = CASE
  WHEN length(regexp_replace("phone", '\D', '', 'g')) = 10
    THEN ('91' || regexp_replace("phone", '\D', '', 'g'))::BIGINT
  WHEN length(regexp_replace("phone", '\D', '', 'g')) = 11
    AND left(regexp_replace("phone", '\D', '', 'g'), 1) = '0'
    THEN ('91' || substr(regexp_replace("phone", '\D', '', 'g'), 2))::BIGINT
  WHEN length(regexp_replace("phone", '\D', '', 'g')) BETWEEN 10 AND 15
    THEN regexp_replace("phone", '\D', '', 'g')::BIGINT
  ELSE NULL
END
WHERE "phone" IS NOT NULL
  AND "phoneInt64" IS NULL;

CREATE INDEX IF NOT EXISTS "User_phoneInt64_idx" ON "User"("phoneInt64");
