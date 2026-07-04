import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

async function readAppScript() {
  return readFile(new URL("../public/app.js", import.meta.url), "utf8");
}

function getFunctionBody(source, functionName) {
  const start = source.indexOf(`function ${functionName}`);
  assert.notEqual(start, -1, `${functionName} should exist`);

  const paramsEnd = source.indexOf(")", start);
  const bodyStart = source.indexOf("{", paramsEnd);
  let depth = 0;
  for (let index = bodyStart; index < source.length; index += 1) {
    if (source[index] === "{") depth += 1;
    if (source[index] === "}") depth -= 1;
    if (depth === 0) return source.slice(bodyStart + 1, index);
  }

  throw new Error(`Could not parse ${functionName}`);
}

test("loading cloud progress does not write back to cloud", async () => {
  const source = await readAppScript();
  const body = getFunctionBody(source, "loadCloudProgress");

  assert.equal(body.includes("queueProgressSync()"), false);
});

test("saving unchanged progress does not queue a cloud sync", async () => {
  const source = await readAppScript();
  const body = getFunctionBody(source, "saveProgress");

  assert.match(body, /previousProgressJson/);
  assert.match(body, /nextProgressJson/);
  assert.match(body, /previousProgressJson !== nextProgressJson/);
});

test("progress sync uses a 10 second debounce", async () => {
  const source = await readAppScript();
  const body = getFunctionBody(source, "queueProgressSync");

  assert.match(source, /const progressSyncDelayMs = 10000;/);
  assert.match(body, /progressSyncDelayMs/);
});

test("page hide events flush pending progress sync with unload-safe transport", async () => {
  const source = await readAppScript();
  const body = getFunctionBody(source, "flushProgressSync");

  assert.match(body, /window\.clearTimeout\(progressSyncTimer\)/);
  assert.match(body, /navigator\.sendBeacon/);
  assert.match(body, /new Blob/);
  assert.match(body, /keepalive: true/);
  assert.match(source, /document\.addEventListener\("visibilitychange"/);
  assert.match(source, /window\.addEventListener\("pagehide", flushProgressSync\)/);
});
