-- CreateTable
CREATE TABLE "user_progress" (
    "user_id" TEXT NOT NULL,
    "progress_json" TEXT NOT NULL,
    "updated_at" TEXT NOT NULL,
    CONSTRAINT "user_progress_pkey" PRIMARY KEY ("user_id")
);

-- CreateTable
CREATE TABLE "migration_state" (
    "key" TEXT NOT NULL,
    "completed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "migration_state_pkey" PRIMARY KEY ("key")
);
