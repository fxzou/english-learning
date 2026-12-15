import test from "node:test";
import assert from "node:assert/strict";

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

test("progress API reports missing PostgreSQL or Upstash storage", async () => {
  const originalEnv = { ...process.env };
  delete process.env.DATABASE_URL;
  delete process.env.KV_REST_API_URL;
  delete process.env.KV_REST_API_TOKEN;
  delete process.env.KV_REST_API_READ_ONLY_TOKEN;

  try {
    const moduleUrl = new URL(`../api/progress.js?missing-storage=${Date.now()}`, import.meta.url);
    const { default: handler } = await import(moduleUrl);
    const response = createResponse();
    await handler({ method: "GET", query: { userId: "local-user" } }, response);
    assert.equal(response.statusCode, 502);
    assert.equal(response.payload.error, "Progress storage is not configured");
  } finally {
    process.env = originalEnv;
  }
});
