#!/usr/bin/env node

import { mkdir, readFile, writeFile, rename, rm } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const projectDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const lessonsDir = path.join(projectDir, "lessons");
const defaultOutputDir = path.join(projectDir, "public", "audio", "dialogues");
const defaultManifestPath = path.join(projectDir, "public", "audio", "dialogues-manifest.json");
const apiUrl = process.env.FISH_API_URL || "https://api.fish.audio/v1/tts";
const modelApiUrl = process.env.FISH_MODEL_API_URL || `${new URL(apiUrl).origin}/model`;
const model = process.env.FISH_MODEL || "s2.1-pro-free";
const seed = process.env.FISH_VOICE_SEED || "sales-english";
const concurrency = Math.max(1, Number(process.env.FISH_TTS_CONCURRENCY || 2));
const defaultFemaleVoiceIds = [
  "c2623f0c075b4492ac367989aee1576f",
  "e3cd384158934cc9a01029cd7d278634",
  "933563129e564b19a115bedd57b7406a",
];
const defaultMaleVoiceIds = [
  "bf322df2096a46f18c579d0baa36f41d",
  "536d3a5e000945adb7038665781a4aca",
  "f8dfe9c83081432386f143e2fe9767ef",
];

function parseArgs(argv) {
  const args = { day: null, force: false, longOnly: false, outputDir: defaultOutputDir, manifestPath: defaultManifestPath };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--day") args.day = String(argv[++index] || "").padStart(2, "0");
    else if (arg === "--force") args.force = true;
    else if (arg === "--long-only") args.longOnly = true;
    else if (arg === "--output") args.outputDir = path.resolve(argv[++index] || defaultOutputDir);
    else if (arg === "--manifest") args.manifestPath = path.resolve(argv[++index] || defaultManifestPath);
    else if (arg === "--help" || arg === "-h") {
      console.log("Usage: FISH_API_KEY=... FISH_VOICE_IDS=id1,id2 node scripts/generate-fish-dialogues.mjs [--day 1] [--long-only] [--force]");
      process.exit(0);
    }
  }
  return args;
}

function hash(value) {
  let result = 2166136261;
  for (const character of value) {
    result ^= character.charCodeAt(0);
    result = Math.imul(result, 16777619);
  }
  return result >>> 0;
}

function randomIndex(value, length) {
  return hash(value) % length;
}

export function selectChapterVoices(day, voiceIds, voiceSeed = seed) {
  if (voiceIds.length < 2) {
    throw new Error("FISH_VOICE_IDS must contain at least two voice model IDs.");
  }
  const customerIndex = randomIndex(`${voiceSeed}:${day}:customer`, voiceIds.length);
  let salesIndex = randomIndex(`${voiceSeed}:${day}:sales`, voiceIds.length - 1);
  if (salesIndex >= customerIndex) salesIndex += 1;
  return { Customer: voiceIds[customerIndex], Sales: voiceIds[salesIndex] };
}

function parseVoicePool(value, fallback) {
  const configured = String(value || "").split(",").map((id) => id.trim()).filter(Boolean);
  return [...new Set(configured.length > 0 ? configured : fallback)];
}

export function getLongDialogueVoicePools() {
  const female = parseVoicePool(process.env.FISH_DIALOGUE_FEMALE_VOICE_IDS, defaultFemaleVoiceIds);
  const male = parseVoicePool(process.env.FISH_DIALOGUE_MALE_VOICE_IDS, defaultMaleVoiceIds);
  if (female.length === 0 || male.length === 0) {
    throw new Error("Long dialogue generation requires at least one female voice and one male voice.");
  }
  return { female, male };
}

export function selectLongDialogueVoices(day, voicePools, voiceSeed = seed, attempt = 0) {
  const femaleIndex = randomIndex(`${voiceSeed}:${day}:long-sales`, voicePools.female.length);
  const maleIndex = randomIndex(`${voiceSeed}:${day}:long-customer`, voicePools.male.length);
  return {
    Customer: voicePools.male[(maleIndex + Math.floor(attempt / voicePools.female.length)) % voicePools.male.length],
    Sales: voicePools.female[(femaleIndex + attempt) % voicePools.female.length],
  };
}

function normalizeDay(value) {
  const day = String(value || "").trim().padStart(2, "0");
  return /^\d{2}$/.test(day) ? day : null;
}

async function loadLesson(day) {
  return JSON.parse(await readFile(path.join(lessonsDir, `day-${day}.json`), "utf8"));
}

function dialogueText(dialogue) {
  return dialogue.lines
    .map((line) => `<|speaker:${line.speaker === "Sales" ? 1 : 0}|>${String(line.text).trim()}`)
    .join("\n");
}

function makeItems(lesson, day, voices, outputDir) {
  const groups = [
    ["dialogues", lesson.dialogues || []],
    ["longDialogues", lesson.longDialogues || []],
  ];
  return groups.flatMap(([kind, dialogues]) => dialogues.map((dialogue, index) => ({
    kind,
    index,
    title: dialogue.title,
    text: dialogueText(dialogue),
    url: `/audio/dialogues/day-${day}/${kind}-${String(index + 1).padStart(2, "0")}.mp3`,
    filePath: path.join(outputDir, `day-${day}`, `${kind}-${String(index + 1).padStart(2, "0")}.mp3`),
    voices,
  })));
}

async function requestAudio(item) {
  const response = await fetch(apiUrl, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.FISH_API_KEY}`,
      "Content-Type": "application/json",
      model,
    },
    body: JSON.stringify({
      text: item.text,
      reference_id: [item.voices.Customer, item.voices.Sales],
      format: "mp3",
      mp3_bitrate: 128,
      latency: "normal",
      temperature: 0.5,
      top_p: 0.65,
      repetition_penalty: 1.1,
      chunk_length: 250,
      min_chunk_length: 40,
      prosody: { speed: 0.95, normalize_loudness: true },
      condition_on_previous_chunks: true,
    }),
  });
  if (!response.ok) {
    const details = await response.text().catch(() => "");
    const error = new Error(`Fish Audio request failed (${response.status}): ${details.slice(0, 300)}`);
    error.status = response.status;
    throw error;
  }
  return Buffer.from(await response.arrayBuffer());
}

async function discoverVoiceIds() {
  const response = await fetch(modelApiUrl, {
    headers: { Authorization: `Bearer ${process.env.FISH_API_KEY}` },
  });
  if (!response.ok) {
    throw new Error(`Unable to list Fish Audio voice models (${response.status}). Set FISH_VOICE_IDS explicitly.`);
  }
  const body = await response.json();
  const models = Array.isArray(body) ? body : body.data || body.models || body.items || [];
  const ids = models
    .map((item) => item?._id || item?.id)
    .filter((id) => typeof id === "string" && id.trim());
  if (ids.length < 2) {
    throw new Error("Fish Audio returned fewer than two voice models. Set FISH_VOICE_IDS=id1,id2,... explicitly.");
  }
  return [...new Set(ids)];
}

async function readExistingManifest(filePath) {
  try {
    return JSON.parse(await readFile(filePath, "utf8"));
  } catch {
    return { version: 1, model, generatedAt: null, chapters: {} };
  }
}

async function runQueue(items, workerCount, handler) {
  let nextIndex = 0;
  async function worker() {
    while (nextIndex < items.length) {
      const index = nextIndex;
      nextIndex += 1;
      await handler(items[index], index);
    }
  }
  const results = await Promise.allSettled(Array.from({ length: Math.min(workerCount, items.length) }, worker));
  const failure = results.find((result) => result.status === "rejected");
  if (failure) throw failure.reason;
}

async function writeManifest(manifestPath, manifest) {
  manifest.model = model;
  manifest.generatedAt = new Date().toISOString();
  await mkdir(path.dirname(manifestPath), { recursive: true });
  const temporaryManifest = `${manifestPath}.tmp-${process.pid}`;
  await writeFile(temporaryManifest, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
  await rename(temporaryManifest, manifestPath);
}

function isRetryableVoiceError(error) {
  return error?.status === 400 && /reference audio|reference voice/i.test(error.message);
}

export async function generateDialogues({
  day,
  voiceIds = [],
  force = false,
  longOnly = false,
  outputDir = defaultOutputDir,
  manifestPath = defaultManifestPath,
}) {
  if (!process.env.FISH_API_KEY) throw new Error("FISH_API_KEY is required.");
  const days = day ? [normalizeDay(day)].filter(Boolean) : Array.from({ length: 30 }, (_, index) => String(index + 1).padStart(2, "0"));
  if (days.length === 0) throw new Error("Invalid --day value.");
  const manifest = await readExistingManifest(manifestPath);
  await mkdir(outputDir, { recursive: true });

  for (const currentDay of days) {
    const lesson = await loadLesson(currentDay);
    const existingChapter = manifest.chapters[currentDay] || {};
    let voices = longOnly ? null : existingChapter.voices;
    const longVoicePools = longOnly ? getLongDialogueVoicePools() : null;
    let items;
    const maxVoiceAttempts = longOnly
      ? longVoicePools.female.length * longVoicePools.male.length
      : Math.min(8, voiceIds.length);
    for (let attempt = 0; attempt < maxVoiceAttempts; attempt += 1) {
      if (longOnly) {
        voices = selectLongDialogueVoices(currentDay, longVoicePools, seed, attempt);
      } else {
        voices ||= selectChapterVoices(currentDay, voiceIds, attempt === 0 ? seed : `${seed}:retry-${attempt}`);
      }
      items = makeItems(lesson, currentDay, voices, outputDir)
        .filter((item) => !longOnly || item.kind === "longDialogues");
      try {
        await runQueue(items, concurrency, async (item) => {
          if (!force) {
            try {
              await readFile(item.filePath);
              console.log(`skip ${currentDay} ${item.kind} ${item.index + 1}`);
              return;
            } catch {
              // Generate missing files below.
            }
          }
          await mkdir(path.dirname(item.filePath), { recursive: true });
          const temporaryPath = `${item.filePath}.tmp-${process.pid}`;
          await writeFile(temporaryPath, await requestAudio(item));
          await rename(temporaryPath, item.filePath);
          console.log(`generated ${currentDay} ${item.kind} ${item.index + 1}`);
        });
        break;
      } catch (error) {
        if (!isRetryableVoiceError(error) || attempt === maxVoiceAttempts - 1) throw error;
        await Promise.all(items.map((item) => rm(item.filePath, { force: true })));
        voices = null;
        console.log(`retry ${currentDay} with a different voice pair`);
      }
    }
    const generatedEntries = items.map(({ kind, index, title, url }) => ({ kind, index, title, url }));
    manifest.chapters[currentDay] = longOnly
      ? {
        ...existingChapter,
        longDialogueVoices: voices,
        longDialogueVoiceGenders: { Customer: "male", Sales: "female" },
        longDialogues: generatedEntries,
      }
      : {
        ...existingChapter,
        voices,
        dialogues: generatedEntries.filter((item) => item.kind === "dialogues"),
        longDialogues: generatedEntries.filter((item) => item.kind === "longDialogues"),
      };
    await writeManifest(manifestPath, manifest);
  }
  return manifest;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = parseArgs(process.argv.slice(2));
  const configuredVoiceIds = (process.env.FISH_VOICE_IDS || "").split(",").map((id) => id.trim()).filter(Boolean);
  const voiceIdsPromise = args.longOnly || configuredVoiceIds.length >= 2
    ? Promise.resolve(configuredVoiceIds)
    : discoverVoiceIds();
  voiceIdsPromise.then((voiceIds) => generateDialogues({ ...args, voiceIds })).catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
