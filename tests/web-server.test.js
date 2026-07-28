import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";

test("lesson file exists and has exercises", async () => {
  const lesson = JSON.parse(await readFile(new URL("../lessons/day-01.json", import.meta.url), "utf8"));
  assert.equal(lesson.day, 1);
  assert.ok(Array.isArray(lesson.exercises));
  assert.ok(lesson.exercises.length > 0);
});

test("root filing footer includes both required disclosure links", async () => {
  const html = await readFile(new URL("../public/index.html", import.meta.url), "utf8");
  assert.match(html, /粤ICP备2026101204号-1/);
  assert.match(html, /https:\/\/beian\.miit\.gov\.cn\//);
  assert.match(html, /粤公网安备44195502000241号/);
  assert.match(html, /https:\/\/beian\.mps\.gov\.cn\/#\/query\/webSearch\?code=44195502000241/);
});
