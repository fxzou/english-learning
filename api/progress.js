const keyPrefix = "sales-coach:progress:";

function createEmptyProgress() {
  return { completed: {} };
}

function getUserId(req, body = {}) {
  return String(req.query?.userId || req.query?.user || body.userId || body.user || "").trim();
}

function isValidUserId(userId) {
  return /^[A-Za-z0-9._:@-]{3,128}$/.test(userId);
}

function validateUserId(userId) {
  if (!userId) return "Missing userId";
  if (!isValidUserId(userId)) return "Invalid userId";
  return "";
}

function getRedisConfig(write = false) {
  const url = process.env.KV_REST_API_URL;
  const token = write
    ? process.env.KV_REST_API_TOKEN
    : process.env.KV_REST_API_READ_ONLY_TOKEN || process.env.KV_REST_API_TOKEN;
  if (!url || !token) return null;
  return { url, token };
}

async function readJsonBody(req) {
  if (req.body && typeof req.body === "object") return req.body;
  if (typeof req.body === "string") return JSON.parse(req.body || "{}");

  let raw = "";
  for await (const chunk of req) raw += chunk;
  return JSON.parse(raw || "{}");
}

async function redisCommand(command, write = false) {
  const config = getRedisConfig(write);
  if (!config) return { configured: false, result: null };

  const response = await fetch(config.url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(command),
  });

  if (!response.ok) {
    throw new Error(`Upstash request failed: ${response.status}`);
  }

  const data = await response.json();
  return { configured: true, result: data.result };
}

function parseProgress(value) {
  if (!value) return createEmptyProgress();
  if (typeof value === "object") return value;
  try {
    const parsed = JSON.parse(value);
    return parsed && typeof parsed === "object" ? parsed : createEmptyProgress();
  } catch {
    return createEmptyProgress();
  }
}

function progressKey(userId) {
  return `${keyPrefix}${userId}`;
}

async function loadProgress(userId) {
  const { configured, result } = await redisCommand(["GET", progressKey(userId)]);
  return { configured, progress: parseProgress(result) };
}

async function saveProgress(userId, progress) {
  const value = progress && typeof progress === "object" ? progress : createEmptyProgress();
  const { configured } = await redisCommand(["SET", progressKey(userId), JSON.stringify(value)], true);
  return { configured };
}

export default async function handler(req, res) {
  if (req.method === "GET") {
    const userId = getUserId(req);
    const validationError = validateUserId(userId);
    if (validationError) {
      res.status(400).json({ error: validationError });
      return;
    }

    try {
      const { configured, progress } = await loadProgress(userId);
      res.status(200).json({ ok: true, stored: configured, progress });
    } catch (error) {
      res.status(502).json({ error: error.message });
    }
    return;
  }

  if (req.method === "POST") {
    const body = await readJsonBody(req);
    const userId = getUserId(req, body);
    const validationError = validateUserId(userId);
    if (validationError) {
      res.status(400).json({ error: validationError });
      return;
    }

    try {
      const { configured } = await saveProgress(userId, body.progress);
      res.status(200).json({ ok: true, stored: configured });
    } catch (error) {
      res.status(502).json({ error: error.message });
    }
    return;
  }

  res.status(405).json({ error: "Method not allowed" });
}
