import { access } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";

const MIGRATION_KEY = "sqlite-progress-v1";

export async function readSqliteProgress(sourcePath) {
  const { DatabaseSync } = await import("node:sqlite");
  const database = new DatabaseSync(sourcePath, { readOnly: true });
  try {
    const exists = database.prepare(
      "SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'user_progress'",
    ).get();
    if (!exists) return [];
    return database.prepare(
      "SELECT user_id, progress_json, updated_at FROM user_progress ORDER BY user_id",
    ).all().map((row) => ({
      userId: String(row.user_id),
      progressJson: String(row.progress_json),
      updatedAt: String(row.updated_at),
    }));
  } finally {
    database.close();
  }
}

export async function importSqliteProgress({ sourcePath, prisma }) {
  const current = await prisma.migrationState.findUnique({ where: { key: MIGRATION_KEY } });
  if (current) return { imported: false, reason: "already_imported" };

  const rows = await readSqliteProgress(sourcePath);
  return prisma.$transaction(async (transaction) => {
    const raced = await transaction.migrationState.findUnique({ where: { key: MIGRATION_KEY } });
    if (raced) return { imported: false, reason: "already_imported" };
    if (rows.length) {
      await transaction.userProgress.createMany({ data: rows, skipDuplicates: true });
    }
    await transaction.migrationState.create({ data: { key: MIGRATION_KEY } });
    return { imported: true, rowCount: rows.length };
  });
}

async function main() {
  if (process.env.SQLITE_IMPORT_ENABLED !== "true") return;
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is required for SQLite import");

  const sourcePath = path.resolve(process.env.SQLITE_PATH || path.join(process.cwd(), "data", "english-learning.sqlite"));
  try {
    await access(sourcePath);
  } catch {
    if (process.env.SQLITE_IMPORT_REQUIRED === "true") {
      throw new Error("Required SQLite migration source is missing");
    }
    return;
  }

  const { PrismaClient } = await import("@prisma/client");
  const prisma = new PrismaClient();
  try {
    const result = await importSqliteProgress({ sourcePath, prisma });
    console.log(`SQLite progress migration: ${result.imported ? `imported ${result.rowCount} rows` : result.reason}`);
  } finally {
    await prisma.$disconnect();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().catch((error) => {
    console.error(`SQLite progress migration failed (${error?.constructor?.name || "Error"})`);
    process.exitCode = 1;
  });
}
