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
