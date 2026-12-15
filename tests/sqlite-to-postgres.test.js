import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { importSqliteProgress } from "../scripts/import-sqlite-progress.js";

async function createSource(withTable = true) {
  const directory = await mkdtemp(path.join(os.tmpdir(), "english-learning-migration-"));
  const sourcePath = path.join(directory, "progress.sqlite");
  const database = new DatabaseSync(sourcePath);
  if (withTable) {
    database.exec(`CREATE TABLE user_progress (
      user_id TEXT PRIMARY KEY,
      progress_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    ) STRICT`);
    database.prepare("INSERT INTO user_progress VALUES (?, ?, ?)").run(
      "migration-user",
      JSON.stringify({ completed: { 3: { score: 5, total: 6 } } }),
      "2026-12-15T10:00:00.000Z",
    );
  }
  database.close();
  return { directory, sourcePath };
}

function createPrismaDouble() {
  const rows = [];
  let marker = false;
  const prisma = {
    migrationState: {
      async findUnique() { return marker ? { key: "sqlite-progress-v1" } : null; },
      async create({ data }) { marker = data.key === "sqlite-progress-v1"; },
    },
    userProgress: {
      async createMany({ data, skipDuplicates }) {
        assert.equal(skipDuplicates, true);
        rows.push(...data);
      },
    },
    async $transaction(callback) { return callback(prisma); },
  };
  return { prisma, rows, hasMarker: () => marker };
}

test("SQLite progress imports once and keeps row values", async () => {
  const { directory, sourcePath } = await createSource();
  const fake = createPrismaDouble();
  try {
    const first = await importSqliteProgress({ sourcePath, prisma: fake.prisma });
    const second = await importSqliteProgress({ sourcePath, prisma: fake.prisma });

    assert.deepEqual(first, { imported: true, rowCount: 1 });
    assert.deepEqual(second, { imported: false, reason: "already_imported" });
    assert.deepEqual(fake.rows, [{
      userId: "migration-user",
      progressJson: JSON.stringify({ completed: { 3: { score: 5, total: 6 } } }),
      updatedAt: "2026-12-15T10:00:00.000Z",
    }]);
    assert.equal(fake.hasMarker(), true);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("SQLite progress migration records an empty source exactly once", async () => {
  const { directory, sourcePath } = await createSource(false);
  const fake = createPrismaDouble();
  try {
    const result = await importSqliteProgress({ sourcePath, prisma: fake.prisma });
    assert.deepEqual(result, { imported: true, rowCount: 0 });
    assert.equal(fake.hasMarker(), true);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
