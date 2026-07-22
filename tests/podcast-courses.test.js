import test from "node:test";
import assert from "node:assert/strict";
import { access, readFile, stat } from "node:fs/promises";
import path from "node:path";

const projectDir = process.cwd();

test("podcast catalog contains the complete sales and daily course series", async () => {
  const catalog = JSON.parse(await readFile(path.join(projectDir, "public/podcasts/catalog.json"), "utf8"));
  assert.equal(catalog.episodes.length, 24);
  assert.equal(catalog.episodes.filter((episode) => episode.category === "sales").length, 15);
  assert.equal(catalog.episodes.filter((episode) => episode.category === "daily").length, 9);
  assert.ok(catalog.episodes.every((episode) => episode.wordCount >= 1500));
});

test("every podcast has a transcript and validated audio longer than five minutes", async () => {
  const catalog = JSON.parse(await readFile(path.join(projectDir, "public/podcasts/catalog.json"), "utf8"));
  const manifest = JSON.parse(await readFile(path.join(projectDir, "public/audio/podcasts-manifest.json"), "utf8"));
  assert.equal(Object.keys(manifest.episodes).length, catalog.episodes.length);

  for (const episode of catalog.episodes) {
    const transcriptPath = path.join(projectDir, "public", episode.transcriptUrl);
    const audioPath = path.join(projectDir, "public", episode.audioUrl);
    await access(transcriptPath);
    const audioStats = await stat(audioPath);
    assert.ok(audioStats.size > 0, `${episode.id} audio is empty`);
    assert.ok(manifest.episodes[episode.id].durationSeconds >= 300, `${episode.id} is shorter than five minutes`);
  }
});
