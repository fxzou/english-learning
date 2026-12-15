-- Prisma schema declares migration_state.completed_at as TIMESTAMPTZ(3).
-- Normalize the initial timestamp column without rewriting existing values.
ALTER TABLE "migration_state"
  ALTER COLUMN "completed_at" TYPE TIMESTAMPTZ(3)
  USING "completed_at" AT TIME ZONE 'UTC';
