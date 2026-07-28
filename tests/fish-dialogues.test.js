import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {
  generateDialogues,
  selectChapterVoices,
  selectLongDialogueVoices,
} from "../scripts/generate-fish-dialogues.mjs";

test("chapter voice selection is stable and uses two different voices", () => {
  const voices = ["voice-a", "voice-b", "voice-c", "voice-d"];
  const first = selectChapterVoices("01", voices, "test-seed");
  const second = selectChapterVoices("01", voices, "test-seed");
  assert.deepEqual(first, second);
  assert.notEqual(first.Customer, first.Sales);
});

test("different chapters can receive different voice pairs", () => {
  const voices = ["voice-a", "voice-b", "voice-c", "voice-d"];
  const dayOne = selectChapterVoices("01", voices, "test-seed");
  const dayTwo = selectChapterVoices("02", voices, "test-seed");
  assert.notDeepEqual(dayOne, dayTwo);
});

test("long dialogues always map male Customer and female Sales voices", () => {
  const voicePools = {
    female: ["female-a", "female-b", "female-c"],
    male: ["male-a", "male-b", "male-c"],
  };
  const first = selectLongDialogueVoices("01", voicePools, "test-seed");
  const second = selectLongDialogueVoices("01", voicePools, "test-seed");

  assert.deepEqual(first, second);
  assert.ok(voicePools.male.includes(first.Customer));
  assert.ok(voicePools.female.includes(first.Sales));
});

test("long-only force generation replaces audio and preserves short dialogue manifest", async () => {
  const temporaryDir = await mkdtemp(path.join(os.tmpdir(), "fish-dialogues-"));
  const outputDir = path.join(temporaryDir, "audio");
  const manifestPath = path.join(temporaryDir, "manifest.json");
  const audioPath = path.join(outputDir, "day-01", "longDialogues-01.mp3");
  const originalApiKey = process.env.FISH_API_KEY;
  const originalFetch = globalThis.fetch;
  const shortDialogues = [{ kind: "dialogues", index: 0, title: "Keep me", url: "/short.mp3" }];

  await mkdir(path.dirname(audioPath), { recursive: true });
  await writeFile(audioPath, "old-audio");
  await writeFile(manifestPath, `${JSON.stringify({
    version: 1,
    chapters: {
      "01": {
        voices: { Customer: "old-customer", Sales: "old-sales" },
        dialogues: shortDialogues,
        longDialogues: [],
      },
    },
  })}\n`);

  process.env.FISH_API_KEY = "test-key";
  globalThis.fetch = async () => new Response("new-audio", { status: 200 });

  try {
    const manifest = await generateDialogues({
      day: "01",
      force: true,
      longOnly: true,
      outputDir,
      manifestPath,
    });
    assert.equal(await readFile(audioPath, "utf8"), "new-audio");
    assert.deepEqual(manifest.chapters["01"].dialogues, shortDialogues);
    assert.deepEqual(manifest.chapters["01"].voices, { Customer: "old-customer", Sales: "old-sales" });
    assert.deepEqual(manifest.chapters["01"].longDialogueVoiceGenders, { Customer: "male", Sales: "female" });
  } finally {
    globalThis.fetch = originalFetch;
    if (originalApiKey === undefined) delete process.env.FISH_API_KEY;
    else process.env.FISH_API_KEY = originalApiKey;
    await rm(temporaryDir, { recursive: true, force: true });
  }
});
