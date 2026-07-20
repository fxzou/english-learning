import test from "node:test";
import assert from "node:assert/strict";
import { selectChapterVoices } from "../scripts/generate-fish-dialogues.mjs";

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
