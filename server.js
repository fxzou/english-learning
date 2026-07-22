import http from "node:http";
import { createReadStream } from "node:fs";
import { readFile, writeFile, mkdir, stat } from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import progressHandler from "./api/progress.js";
import ttsHandler from "./api/tts.js";
import ttsCombineHandler from "./api/tts-combine.js";

const rootDir = process.cwd();
const publicDir = path.join(rootDir, "public");
const lessonsDir = path.join(rootDir, "lessons");
const dataDir = path.join(rootDir, "data");
const progressPath = path.join(dataDir, "progress.json");

const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml; charset=utf-8",
  ".png": "image/png",
  ".mp3": "audio/mpeg",
  ".wav": "audio/wav",
  ".opus": "audio/ogg",
  ".ico": "image/x-icon",
};

async function readJson(filePath, fallback) {
  try {
    const raw = await readFile(filePath, "utf8");
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

async function writeJson(filePath, value) {
  await mkdir(path.dirname(filePath), { recursive: true });
  await writeFile(filePath, JSON.stringify(value, null, 2) + "\n", "utf8");
}

function send(res, statusCode, body, contentType = "text/plain; charset=utf-8") {
  res.writeHead(statusCode, { "Content-Type": contentType });
  res.end(body);
}

function createApiResponse(res) {
  return {
    statusCode: 200,
    headers: {},
    status(statusCode) {
      this.statusCode = statusCode;
      return this;
    },
    setHeader(name, value) {
      this.headers[name] = value;
    },
    json(value) {
      this.setHeader("Content-Type", "application/json; charset=utf-8");
      res.writeHead(this.statusCode, this.headers);
      res.end(JSON.stringify(value));
    },
    send(value) {
      res.writeHead(this.statusCode, this.headers);
      res.end(value);
    },
  };
}

function sanitizeDayId(dayId) {
  const safe = String(dayId || "").trim();
  if (!/^\d{1,3}$/.test(safe)) return null;
  return safe.padStart(2, "0");
}

async function loadLesson(dayId) {
  const safeDay = sanitizeDayId(dayId);
  if (!safeDay) return null;
  const lessonPath = path.join(lessonsDir, `day-${safeDay}.json`);
  try {
    return JSON.parse(await readFile(lessonPath, "utf8"));
  } catch {
    return null;
  }
}

async function serveStatic(req, res) {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const routeAliases = {
    "/": "/index.html",
    "/podcasts": "/podcasts.html",
  };
  const pathname = routeAliases[url.pathname] || url.pathname;
  const filePath = path.normalize(path.join(publicDir, pathname));
  if (!filePath.startsWith(publicDir)) {
    send(res, 403, "Forbidden");
    return;
  }
  try {
    const ext = path.extname(filePath).toLowerCase();
    const contentType = mimeTypes[ext] || "application/octet-stream";
    const fileInfo = await stat(filePath);
    const range = req.headers.range;
    if (range && contentType.startsWith("audio/")) {
      const match = /^bytes=(\d*)-(\d*)$/.exec(range);
      if (!match) {
        res.writeHead(416, { "Content-Range": `bytes */${fileInfo.size}` });
        res.end();
        return;
      }
      const start = match[1] ? Number(match[1]) : 0;
      const end = Math.min(match[2] ? Number(match[2]) : fileInfo.size - 1, fileInfo.size - 1);
      if (start > end || start >= fileInfo.size) {
        res.writeHead(416, { "Content-Range": `bytes */${fileInfo.size}` });
        res.end();
        return;
      }
      res.writeHead(206, {
        "Accept-Ranges": "bytes",
        "Content-Range": `bytes ${start}-${end}/${fileInfo.size}`,
        "Content-Length": end - start + 1,
        "Content-Type": contentType,
      });
      createReadStream(filePath, { start, end }).pipe(res);
      return;
    }
    res.writeHead(200, {
      "Content-Type": contentType,
      "Content-Length": fileInfo.size,
      ...(contentType.startsWith("audio/") ? { "Accept-Ranges": "bytes" } : {}),
    });
    createReadStream(filePath).pipe(res);
  } catch {
    send(res, 404, "Not Found");
  }
}

async function handleApi(req, res, url) {
  if (url.pathname === "/api/progress") {
    req.query = Object.fromEntries(url.searchParams);
    await progressHandler(req, createApiResponse(res));
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/tts") {
    await ttsHandler(req, createApiResponse(res));
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/tts-combine") {
    await ttsCombineHandler(req, createApiResponse(res));
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/lesson") {
    const day = url.searchParams.get("day") || "1";
    const lesson = await loadLesson(day);
    if (!lesson) {
      send(res, 404, JSON.stringify({ error: "Lesson not found" }), "application/json; charset=utf-8");
      return;
    }
    const progress = await readJson(progressPath, { completed: {}, answers: {} });
    send(
      res,
      200,
      JSON.stringify({ lesson, progress }, null, 2),
      "application/json; charset=utf-8"
    );
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/progress") {
    let raw = "";
    for await (const chunk of req) raw += chunk;
    const body = JSON.parse(raw || "{}");
    const progress = await readJson(progressPath, { completed: {}, answers: {} });
    if (body.day) {
      progress.completed[String(body.day)] = {
        completedAt: new Date().toISOString(),
        score: Number(body.score || 0),
        total: Number(body.total || 0),
      };
    }
    if (body.answers) {
      progress.answers[String(body.day || "1")] = body.answers;
    }
    await writeJson(progressPath, progress);
    send(res, 200, JSON.stringify({ ok: true }), "application/json; charset=utf-8");
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/meta") {
    const progress = await readJson(progressPath, { completed: {}, answers: {} });
    send(
      res,
      200,
      JSON.stringify(
        {
          days: 30,
          progress,
          host: os.hostname(),
        },
        null,
        2
      ),
      "application/json; charset=utf-8"
    );
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/vocabulary") {
    const vocabularyIndex = await readJson(path.join(lessonsDir, "vocabulary-index.json"), {
      lessonCount: 0,
      wordCount: 0,
      days: [],
      words: [],
      duplicates: [],
    });
    send(res, 200, JSON.stringify(vocabularyIndex, null, 2), "application/json; charset=utf-8");
    return;
  }

  send(res, 404, JSON.stringify({ error: "Not found" }), "application/json; charset=utf-8");
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host}`);
    if (url.pathname.startsWith("/api/")) {
      await handleApi(req, res, url);
      return;
    }
    await serveStatic(req, res);
  } catch (error) {
    send(res, 500, `Internal Server Error: ${error.message}`);
  }
});

const port = Number(process.env.PORT || 8000);
const host = process.env.HOST || "0.0.0.0";
server.listen(port, host, () => {
  console.log(`Learning web app running at http://${host}:${port}`);
});
