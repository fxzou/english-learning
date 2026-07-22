import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

function createResponse() {
  return {
    statusCode: 200,
    payload: null,
    status(statusCode) {
      this.statusCode = statusCode;
      return this;
    },
    json(value) {
      this.payload = value;
      return this;
    },
  };
}

async function withProgressHandler(fn) {
  const originalEnv = { ...process.env };
  const originalFetch = global.fetch;
  process.env.KV_REST_API_URL = "https://redis.example.com";
  process.env.KV_REST_API_TOKEN = "write-token";
  process.env.KV_REST_API_READ_ONLY_TOKEN = "read-token";
  const calls = [];
  global.fetch = async (url, options) => {
    calls.push({ url, options });
    return {
      ok: true,
      status: 200,
      async json() {
        const command = JSON.parse(options.body);
        if (command[0] === "GET") {
          return { result: JSON.stringify({ completed: { 1: { score: 2 } } }) };
        }
        return { result: "OK" };
      },
    };
  };

  try {
    const moduleUrl = new URL(`../api/progress.js?cache=${Date.now()}-${Math.random()}`, import.meta.url);
    const { default: handler } = await import(moduleUrl);
    await fn(handler, calls);
  } finally {
    process.env = originalEnv;
    global.fetch = originalFetch;
  }
}

test("GET /api/progress reads progress for a user from Upstash", async () => {
  await withProgressHandler(async (handler, calls) => {
    const res = createResponse();

    await handler({ method: "GET", query: { userId: "user-123" } }, res);

    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.payload.progress, { completed: { 1: { score: 2 } } });
    assert.equal(calls[0].url, "https://redis.example.com");
    assert.equal(calls[0].options.headers.Authorization, "Bearer read-token");
    assert.deepEqual(JSON.parse(calls[0].options.body), ["GET", "sales-coach:progress:user-123"]);
  });
});

test("POST /api/progress writes full progress for a user to Upstash", async () => {
  await withProgressHandler(async (handler, calls) => {
    const progress = { completed: { 1: { score: 3, total: 4 } }, "day-1-vocab-0": true };
    const res = createResponse();

    await handler({ method: "POST", body: { userId: "user-123", progress } }, res);

    assert.equal(res.statusCode, 200);
    assert.equal(res.payload.ok, true);
    assert.equal(calls[0].options.headers.Authorization, "Bearer write-token");
    assert.deepEqual(JSON.parse(calls[0].options.body), [
      "SET",
      "sales-coach:progress:user-123",
      JSON.stringify(progress),
    ]);
  });
});

test("progress API rejects missing user identifiers", async () => {
  await withProgressHandler(async (handler) => {
    const res = createResponse();

    await handler({ method: "GET", query: {} }, res);

    assert.equal(res.statusCode, 400);
    assert.equal(res.payload.error, "Missing userId");
  });
});

test("progress API persists locally with SQLite when Upstash is not configured", async () => {
  const originalEnv = { ...process.env };
  const temporaryDirectory = await mkdtemp(path.join(os.tmpdir(), "english-learning-sqlite-"));
  process.env.SQLITE_PATH = path.join(temporaryDirectory, "progress.sqlite");
  delete process.env.KV_REST_API_URL;
  delete process.env.KV_REST_API_TOKEN;
  delete process.env.KV_REST_API_READ_ONLY_TOKEN;

  try {
    const firstModuleUrl = new URL(`../api/progress.js?sqlite-write=${Date.now()}`, import.meta.url);
    const { default: firstHandler } = await import(firstModuleUrl);
    const progress = { completed: { 3: { score: 5, total: 6 } }, "day-3-vocab-1": true };
    const writeResponse = createResponse();
    await firstHandler({ method: "POST", body: { userId: "local-user", progress } }, writeResponse);

    assert.equal(writeResponse.statusCode, 200);
    assert.equal(writeResponse.payload.backend, "sqlite");
    assert.equal(writeResponse.payload.stored, true);

    const secondModuleUrl = new URL(`../api/progress.js?sqlite-read=${Date.now()}`, import.meta.url);
    const { default: secondHandler } = await import(secondModuleUrl);
    const readResponse = createResponse();
    await secondHandler({ method: "GET", query: { userId: "local-user" } }, readResponse);

    assert.equal(readResponse.statusCode, 200);
    assert.equal(readResponse.payload.backend, "sqlite");
    assert.deepEqual(readResponse.payload.progress, progress);
  } finally {
    process.env = originalEnv;
  }
});
