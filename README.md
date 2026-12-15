# English Learning from WhatsApp Chats

This project uses a small Python script to export WhatsApp messages from the local `wacli` SQLite database, plus a lightweight Node.js web app to study the exported content. The export script only reads and exports messages. English learning plans and sales manuals are written separately by the AI assistant after reviewing the exported chat content.

## Export New Messages

```bash
python3 scripts/export_whatsapp_messages.py --db /home/fxzou/.wacli/wacli.db
```

The script stores its incremental cursor in `.whatsapp_export_state.json`, so already exported messages are skipped on later runs.

## Rebuild Export From Scratch

```bash
python3 scripts/export_whatsapp_messages.py --db /home/fxzou/.wacli/wacli.db --reset
```

## Files

- `scripts/export_whatsapp_messages.py`: read-only incremental exporter for `wacli.db`
- `server.js`: local Node.js web server for the daily lesson UI
- `public/`: frontend assets
- `lessons/`: daily lesson JSON files
- `exports/whatsapp_messages.jsonl`: local private export, ignored by git
- `.whatsapp_export_state.json`: local private cursor, ignored by git
- `learning-plan.md`: AI-generated learning plan
- `sales-english-manual.md`: AI-generated WhatsApp sales English manual

## Start the Web App

```bash
PORT=8123 node server.js
```

Open the LAN URL printed by the server, usually:

```bash
http://127.0.0.1:8123
```

## Deploy to Vercel

The app can be deployed as a static frontend with Vercel serverless API routes:

- `public/`: static frontend
- `api/lesson.js`: serves daily lesson JSON
- `api/vocabulary.js`: serves the vocabulary index
- `api/progress.js`: returns success for progress saves; browser progress is kept in localStorage
- `api/tts.js`: optional TTS proxy for single audio requests
- `api/tts-combine.js`: optional lightweight TTS concatenation endpoint for multi-line playback
- `scripts/generate-fish-dialogues.mjs`: pre-generate chapter dialogue audio with Fish Audio
- `scripts/build-podcast-courses.mjs`: build the sales and daily English podcast scripts
- `scripts/generate-fish-podcasts.mjs`: generate and validate long-form Fish Audio podcast MP3s

Import this GitHub repo in Vercel and deploy with the default settings. No build command is required.

## Local production deployment

Progress storage uses PostgreSQL through `DATABASE_URL` when configured, with the schema managed by Prisma Migrate. If PostgreSQL is not configured, the app uses Upstash when its credentials are present; otherwise progress requests return a storage configuration error. SQLite is read only by the one-time importer during the first PostgreSQL startup when `SQLITE_IMPORT_ENABLED=true`. Container deployments use the shared PostgreSQL service and do not write to SQLite.

```bash
docker compose -f compose.production.yaml up -d --build
```

The application listens on port `3010`. Container deployments require a PostgreSQL `DATABASE_URL`; Prisma migrations run before the server starts. SQLite is read only by the one-time importer during migration. The application has no SQLite runtime fallback.

The frontend includes a TTS mode toggle in the voice settings area:

- Direct mode: the browser calls the TTS service directly and keeps the original segmented playback.
- Backend mode: the browser calls Vercel API routes; multi-line playback is lightly concatenated into one audio response. This avoids heavy ffmpeg processing, but very long readings may take longer to start.
- TTS audio is cached locally in the browser to avoid repeated requests for the same text and voice.
- The floating playback controls include a repeat toggle for single-play or loop playback.

### Pre-generate Fish Audio dialogues

The dialogue player automatically uses `public/audio/dialogues-manifest.json` when it exists, and falls back to the current online TTS path when it does not. Generate one MP3 per short/extended dialogue with the free Fish model like this:

```bash
# Optional: omit FISH_VOICE_IDS to discover available voice models automatically.
FISH_API_KEY=... \
FISH_VOICE_IDS=voice-model-id-1,voice-model-id-2,voice-model-id-3,voice-model-id-4 \
FISH_MODEL=s2.1-pro-free \
npm run audio:fish
```

Use `--day 7` to generate one chapter or `--force` to regenerate existing files. The script selects two different voice model IDs per chapter with a stable random seed (`FISH_VOICE_SEED`), so rerunning the same build keeps a chapter's Customer/Sales voices consistent while different chapters sound different. Fish Audio voice IDs are model IDs from your Fish account; they are not the Microsoft voice names in the browser voice settings.

### Podcast course library

Open `/podcasts` from the site's module switcher for 24 long-form podcast courses: 15 sales communication episodes based on the existing 30-day curriculum, plus 9 daily high-frequency communication episodes. Every episode includes six core phrases, a role play, breakdown, shadowing, speaking quiz, transcript, playback speed controls, and local listening progress.

Rebuild the course scripts and catalog:

```bash
npm run podcasts:build
```

Generate missing podcast audio with Fish Audio:

```bash
FISH_API_KEY=... npm run audio:podcasts
```

Use `--episode sales-01-inquiry-details` to generate one episode or `--force` to replace existing audio. The generator assigns each episode a stable female Coach voice and male Partner voice, writes progress after every completed episode, and rejects generated files shorter than five minutes. Override the built-in gender pools with comma-separated `FISH_PODCAST_FEMALE_VOICE_IDS` and `FISH_PODCAST_MALE_VOICE_IDS`. `ffprobe` is required for duration validation.

## Privacy

The export contains real chat content, so `exports/` and `.whatsapp_export_state.json` are ignored by git.
