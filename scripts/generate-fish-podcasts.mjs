#!/usr/bin/env node

import { execFile } from "node:child_process";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";
import { buildPodcastCourses } from "./build-podcast-courses.mjs";
import { selectChapterVoices } from "./generate-fish-dialogues.mjs";

const execFileAsync = promisify(execFile);
const projectDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outputDir = path.join(projectDir, "public", "audio", "podcasts");
const manifestPath = path.join(projectDir, "public", "audio", "podcasts-manifest.json");
const dialogueManifestPath = path.join(projectDir, "public", "audio", "dialogues-manifest.json");
const apiUrl = process.env.FISH_API_URL || "https://api.fish.audio/v1/tts";
const model = process.env.FISH_MODEL || "s2.1-pro-free";
const voiceSeed = process.env.FISH_PODCAST_VOICE_SEED || "sales-english-podcasts";
const concurrency = Math.max(1, Number(process.env.FISH_PODCAST_CONCURRENCY || 2));
const minimumDurationSeconds = 300;
let manifestWritePromise = Promise.resolve();

function parseArgs(argv) {
  const args = { episode: null, force: false };
  for (let index = 0; index < argv.length; index += 1) {
    if (argv[index] === "--episode") args.episode = argv[++index] || null;
    else if (argv[index] === "--force") args.force = true;
    else if (argv[index] === "--help" || argv[index] === "-h") {
      console.log("Usage: npm run audio:podcasts -- [--episode episode-id] [--force]");
      process.exit(0);
    }
  }
  return args;
}

async function readJson(filePath, fallback) {
  try {
    return JSON.parse(await readFile(filePath, "utf8"));
  } catch {
    return fallback;
  }
}

async function getVoiceIds() {
  const configured = (process.env.FISH_VOICE_IDS || "").split(",").map((id) => id.trim()).filter(Boolean);
  if (configured.length >= 2) return configured;
  const dialogueManifest = await readJson(dialogueManifestPath, { chapters: {} });
  const ids = Object.values(dialogueManifest.chapters || {}).flatMap((chapter) => [
    chapter.voices?.Customer,
    chapter.voices?.Sales,
  ]).filter(Boolean);
  const uniqueIds = [...new Set(ids)];
  if (uniqueIds.length < 2) {
    throw new Error("At least two Fish voice IDs are required. Set FISH_VOICE_IDS or generate dialogue audio first.");
  }
  return uniqueIds;
}

function buildTtsText(transcript) {
  return transcript.map((line) => `<|speaker:${line.speaker}|>${line.text}`).join("\n");
}

async function requestAudio(text, voices) {
  const response = await fetch(apiUrl, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.FISH_API_KEY}`,
      "Content-Type": "application/json",
      model,
    },
    body: JSON.stringify({
      text,
      reference_id: [voices.Coach, voices.Partner],
      format: "mp3",
      mp3_bitrate: 128,
      latency: "normal",
      chunk_length: 250,
      min_chunk_length: 40,
      prosody: { speed: 0.98, normalize_loudness: true },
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

async function getDuration(filePath) {
  try {
    const { stdout } = await execFileAsync("ffprobe", [
      "-v", "error",
      "-show_entries", "format=duration",
      "-of", "default=noprint_wrappers=1:nokey=1",
      filePath,
    ]);
    return Number(stdout.trim()) || 0;
  } catch {
    throw new Error("ffprobe is required to validate podcast duration.");
  }
}

function isRetryableVoiceError(error) {
  return error?.status === 400 && /reference audio|reference voice/i.test(error.message);
}

async function writeManifest(manifest) {
  manifestWritePromise = manifestWritePromise.then(async () => {
    manifest.model = model;
    manifest.generatedAt = new Date().toISOString();
    const temporaryPath = `${manifestPath}.tmp-${process.pid}`;
    await writeFile(temporaryPath, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
    await rename(temporaryPath, manifestPath);
  });
  return manifestWritePromise;
}

async function generateEpisode(episode, voiceIds, manifest, force) {
  const filePath = path.join(outputDir, `${episode.id}.mp3`);
  if (!force) {
    const duration = await getDuration(filePath).catch(() => 0);
    if (duration >= minimumDurationSeconds) {
      console.log(`skip ${episode.id} (${Math.round(duration)}s)`);
      return;
    }
  }

  const existingVoices = manifest.episodes[episode.id]?.voices;
  const maxVoiceAttempts = Math.min(8, voiceIds.length);
  for (let attempt = 0; attempt < maxVoiceAttempts; attempt += 1) {
    const pair = existingVoices || selectChapterVoices(
      episode.id,
      voiceIds,
      attempt === 0 ? voiceSeed : `${voiceSeed}:retry-${attempt}`
    );
    const voices = { Coach: pair.Customer, Partner: pair.Sales };
    const temporaryPath = `${filePath}.tmp-${process.pid}`;
    try {
      await writeFile(temporaryPath, await requestAudio(buildTtsText(episode.transcript), voices));
      const duration = await getDuration(temporaryPath);
      if (duration < minimumDurationSeconds) {
        throw new Error(`Generated audio is only ${Math.round(duration)} seconds; minimum is ${minimumDurationSeconds}.`);
      }
      await rename(temporaryPath, filePath);
      manifest.episodes[episode.id] = {
        title: episode.title,
        category: episode.category,
        audioUrl: episode.audioUrl,
        transcriptUrl: `/podcasts/episodes/${episode.id}.json`,
        durationSeconds: Math.round(duration * 10) / 10,
        wordCount: episode.wordCount,
        voices,
      };
      await writeManifest(manifest);
      console.log(`generated ${episode.id} (${Math.round(duration)}s)`);
      return;
    } catch (error) {
      await rm(temporaryPath, { force: true });
      if (!isRetryableVoiceError(error) || existingVoices || attempt === maxVoiceAttempts - 1) throw error;
      console.log(`retry ${episode.id} with a different voice pair`);
    }
  }
}

async function runQueue(items, worker) {
  let nextIndex = 0;
  let stopped = false;
  const workers = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (!stopped && nextIndex < items.length) {
      const item = items[nextIndex++];
      try {
        await worker(item);
      } catch (error) {
        stopped = true;
        throw error;
      }
    }
  });
  const results = await Promise.allSettled(workers);
  const failure = results.find((result) => result.status === "rejected");
  if (failure) throw failure.reason;
}

export async function generatePodcasts({ episode: episodeId = null, force = false } = {}) {
  if (!process.env.FISH_API_KEY) throw new Error("FISH_API_KEY is required.");
  const [{ episodes }, voiceIds] = await Promise.all([buildPodcastCourses(), getVoiceIds()]);
  const selectedEpisodes = episodeId ? episodes.filter((episode) => episode.id === episodeId) : episodes;
  if (selectedEpisodes.length === 0) throw new Error(`Podcast episode not found: ${episodeId}`);
  await mkdir(outputDir, { recursive: true });
  const manifest = await readJson(manifestPath, {
    version: 1,
    model,
    minimumDurationSeconds,
    generatedAt: null,
    episodes: {},
  });
  await runQueue(selectedEpisodes, (episode) => generateEpisode(episode, voiceIds, manifest, force));
  return manifest;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  generatePodcasts(parseArgs(process.argv.slice(2))).catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
