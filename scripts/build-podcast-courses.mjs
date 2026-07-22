#!/usr/bin/env node

import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { dailyPodcastSeries, salesPodcastSeries } from "./podcast-course-data.mjs";

const projectDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outputDir = path.join(projectDir, "public", "podcasts");
const episodesDir = path.join(outputDir, "episodes");

function wordCount(text) {
  return String(text).trim().split(/\s+/).filter(Boolean).length;
}

async function loadLesson(day) {
  const id = String(day).padStart(2, "0");
  return JSON.parse(await readFile(path.join(projectDir, "lessons", `day-${id}.json`), "utf8"));
}

function addLine(lines, speaker, section, text) {
  lines.push({ speaker, section, text: String(text).replace(/\s+/g, " ").trim() });
}

function buildPhraseLesson(lines, phrase, index, context) {
  const number = index + 1;
  addLine(lines, 0, "phrases", `Phrase ${number}: ${phrase.text}`);
  addLine(
    lines,
    0,
    "phrases",
    `${phrase.use} In this situation, the goal is to sound clear, calm, and easy to work with. Do not rush through the important words. Give the listener enough time to understand your request or update.`
  );
  if (phrase.basic && phrase.basic !== phrase.text) {
    addLine(
      lines,
      1,
      "phrases",
      `A shorter version is: ${phrase.basic} That version may be understandable, but the full phrase gives more context and sounds more professional.`
    );
  }
  addLine(lines, 1, "phrases", `Here is an example: ${phrase.example}`);
  addLine(
    lines,
    0,
    "phrases",
    `Now make it your own. Keep the sentence pattern, but replace the detail with something from your real life. You could change the product, date, quantity, place, or next action. The useful pattern for ${context} is: ${phrase.text}`
  );
}

function buildPodcastTranscript(episode) {
  const lines = [];
  addLine(lines, 0, "intro", `Welcome to Sales English in Real Life. I am Mia, your English coach.`);
  addLine(lines, 1, "intro", `And I am Daniel. In every episode, we turn common situations into English you can actually use.`);
  addLine(lines, 0, "intro", `Today our topic is ${episode.title}. ${episode.situation}`);
  addLine(
    lines,
    1,
    "intro",
    `Stay with us until the end. We will learn six high-frequency expressions, hear a realistic conversation, slow down the most useful lines, and finish with a short speaking test.`
  );
  addLine(
    lines,
    0,
    "intro",
    `This episode is designed for active listening. The first time, focus on meaning. The second time, pause after each model sentence and repeat it aloud. Clear communication matters more than a perfect accent.`
  );
  addLine(lines, 1, "intro", `All right. Imagine this situation: ${episode.situation}`);

  episode.phrases.forEach((phrase, index) => buildPhraseLesson(lines, phrase, index, episode.shortContext));

  addLine(lines, 0, "dialogue", `You now know the key language. Let us hear the complete conversation at a natural, comfortable speed.`);
  addLine(lines, 1, "dialogue", `Listen for the six phrases. Notice how each person gives enough information for the other person to respond.`);
  episode.dialogue.forEach(([role, text]) => {
    const speaker = /sales|host|staff/i.test(role) ? 1 : 0;
    addLine(lines, speaker, "dialogue", text);
  });

  addLine(lines, 0, "breakdown", `Let us break down what made that conversation effective.`);
  addLine(
    lines,
    1,
    "breakdown",
    `First, the speakers did not rely on one-word answers. They confirmed the important detail, explained the next action, and made it easy for the other person to continue.`
  );
  episode.phrases.forEach((phrase, index) => {
    addLine(
      lines,
      index % 2,
      "breakdown",
      `Useful pattern ${index + 1}: ${phrase.text} The key information in this sentence can change, but the structure stays useful. Try it once with the example detail, and once with a detail from your own work or daily routine.`
    );
  });

  addLine(lines, 0, "shadowing", `Now it is time for shadowing. You will hear each phrase twice. Repeat immediately after the speaker. Keep a steady rhythm and finish the whole sentence.`);
  episode.phrases.forEach((phrase, index) => {
    addLine(lines, index % 2, "shadowing", `Repeat: ${phrase.text}`);
    addLine(lines, index % 2, "shadowing", `One more time: ${phrase.text}`);
  });

  addLine(lines, 1, "quiz", `Let us finish with a quick speaking test. Answer before Mia gives the model response.`);
  episode.phrases.forEach((phrase, index) => {
    addLine(lines, 1, "quiz", `Question ${index + 1}. In this situation, what could you say: ${phrase.prompt}`);
    addLine(lines, 0, "quiz", `Model answer: ${phrase.text}`);
  });

  addLine(lines, 0, "recap", `Excellent work. Today you practiced six expressions for ${episode.shortContext}.`);
  addLine(lines, 1, "recap", `Here they are one last time: ${episode.phrases.map((phrase) => phrase.text).join(" Next: ")}`);
  addLine(
    lines,
    0,
    "recap",
    `Choose two phrases and use them in a real message today. Then listen to this episode again without reading the transcript. Repetition turns a sentence you understand into a sentence you can use automatically.`
  );
  addLine(lines, 1, "recap", `Thanks for learning with us. We will meet you in the next episode of Sales English in Real Life.`);
  return lines;
}

function normalizeDailyPhrase([text, use, example]) {
  return {
    text,
    use,
    example,
    prompt: `you want to ${use.charAt(0).toLowerCase()}${use.slice(1).replace(/\.$/, "")}`,
  };
}

async function buildSalesEpisode([id, title, days], index) {
  const lessons = await Promise.all(days.map(loadLesson));
  const phrases = lessons.flatMap((lesson) => lesson.sentences.slice(0, 3).map((sentence) => ({
    text: sentence.business,
    basic: sentence.basic,
    use: `Use this expression when you need to communicate about ${sentence.label.toLowerCase()}.`,
    example: sentence.natural,
    prompt: `you need to handle ${sentence.label.toLowerCase()} clearly and professionally`,
  })));
  const dialogue = lessons.flatMap((lesson) => (lesson.longDialogues?.[0]?.lines || []).slice(0, 6).map((line) => [line.speaker, line.text]));
  return {
    id,
    number: index + 1,
    category: "sales",
    categoryLabel: "Sales communication",
    title,
    shortContext: lessons.map((lesson) => lesson.title).join(" and "),
    situation: lessons.map((lesson) => lesson.preview.scenario).join(" Then, "),
    sourceDays: days,
    phrases,
    dialogue,
  };
}

function buildDailyEpisode(episode, index) {
  return {
    ...episode,
    number: salesPodcastSeries.length + index + 1,
    category: "daily",
    categoryLabel: "Daily communication",
    shortContext: episode.title.toLowerCase(),
    sourceDays: [],
    phrases: episode.phrases.map(normalizeDailyPhrase),
  };
}

export async function buildPodcastCourses() {
  const salesEpisodes = await Promise.all(salesPodcastSeries.map(buildSalesEpisode));
  const dailyEpisodes = dailyPodcastSeries.map(buildDailyEpisode);
  const episodes = [...salesEpisodes, ...dailyEpisodes].map((episode) => {
    const transcript = buildPodcastTranscript(episode);
    const words = transcript.reduce((total, line) => total + wordCount(line.text), 0);
    return {
      ...episode,
      transcript,
      wordCount: words,
      estimatedMinutes: Math.ceil(words / 145),
      audioUrl: `/audio/podcasts/${episode.id}.mp3`,
    };
  });

  await mkdir(episodesDir, { recursive: true });
  for (const episode of episodes) {
    await writeFile(path.join(episodesDir, `${episode.id}.json`), `${JSON.stringify(episode, null, 2)}\n`, "utf8");
  }
  const catalog = {
    version: 1,
    generatedAt: new Date().toISOString(),
    minimumDurationSeconds: 300,
    episodes: episodes.map(({ transcript, dialogue, phrases, ...episode }) => ({
      ...episode,
      phraseCount: phrases.length,
      transcriptUrl: `/podcasts/episodes/${episode.id}.json`,
    })),
  };
  await writeFile(path.join(outputDir, "catalog.json"), `${JSON.stringify(catalog, null, 2)}\n`, "utf8");
  return { catalog, episodes };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { episodes } = await buildPodcastCourses();
  for (const episode of episodes) {
    console.log(`${episode.id}: ${episode.wordCount} words, about ${episode.estimatedMinutes} minutes`);
  }
}
