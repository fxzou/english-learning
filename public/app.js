const dayNav = document.getElementById("dayNav");
const lessonDay = document.getElementById("lessonDay");
const lessonTitle = document.getElementById("lessonTitle");
const lessonTheme = document.getElementById("lessonTheme");
const lessonDuration = document.getElementById("lessonDuration");
const lessonScore = document.getElementById("lessonScore");
const lessonStatus = document.getElementById("lessonStatus");
const focusText = document.getElementById("focusText");
const progressPercent = document.getElementById("progressPercent");
const progressBar = document.getElementById("progressBar");
const masteredWords = document.getElementById("masteredWords");
const exerciseProgress = document.getElementById("exerciseProgress");
const availableDays = document.getElementById("availableDays");
const goalPills = document.getElementById("goalPills");
const wordCount = document.getElementById("wordCount");
const sentenceCount = document.getElementById("sentenceCount");
const dialogueCount = document.getElementById("dialogueCount");
const exerciseCount = document.getElementById("exerciseCount");
const vocabIndexSummary = document.getElementById("vocabIndexSummary");
const vocabDuplicateStatus = document.getElementById("vocabDuplicateStatus");
const vocabIndexSearch = document.getElementById("vocabIndexSearch");
const copyVocabIndex = document.getElementById("copyVocabIndex");
const toggleVocabIndex = document.getElementById("toggleVocabIndex");
const vocabIndexBody = document.getElementById("vocabIndexBody");
const vocabIndexMeta = document.getElementById("vocabIndexMeta");
const vocabIndexList = document.getElementById("vocabIndexList");
const reviewTitle = document.getElementById("reviewTitle");
const reviewList = document.getElementById("reviewList");
const previewScenario = document.getElementById("previewScenario");
const previewList = document.getElementById("previewList");
const vocabGrid = document.getElementById("vocabGrid");
const sentenceGrid = document.getElementById("sentenceGrid");
const analysisGrid = document.getElementById("analysisGrid");
const dialogueList = document.getElementById("dialogueList");
const longDialogueList = document.getElementById("longDialogueList");
const exerciseList = document.getElementById("exerciseList");
const homeworkList = document.getElementById("homeworkList");
const feedback = document.getElementById("feedback");
const markDone = document.getElementById("markDone");
const copyTts = document.getElementById("copyTts");
const speakLesson = document.getElementById("speakLesson");
const speakVocabularySection = document.getElementById("speakVocabularySection");
const speakSentenceSection = document.getElementById("speakSentenceSection");
const speakAnalysisSection = document.getElementById("speakAnalysisSection");
const speakDialogueSection = document.getElementById("speakDialogueSection");
const speakLongDialogueSection = document.getElementById("speakLongDialogueSection");
const defaultVoiceSelect = document.getElementById("defaultVoiceSelect");
const customerVoiceSelect = document.getElementById("customerVoiceSelect");
const salesVoiceSelect = document.getElementById("salesVoiceSelect");
const previewDefaultVoice = document.getElementById("previewDefaultVoice");
const previewCustomerVoice = document.getElementById("previewCustomerVoice");
const previewSalesVoice = document.getElementById("previewSalesVoice");
const ttsModeToggle = document.getElementById("ttsModeToggle");
const ttsModeText = document.getElementById("ttsModeText");
const speechDock = document.getElementById("speechDock");
const loopSpeech = document.getElementById("loopSpeech");
const pauseSpeech = document.getElementById("pauseSpeech");
const stopSpeech = document.getElementById("stopSpeech");

const vocabTemplate = document.getElementById("vocabTemplate");
const sentenceTemplate = document.getElementById("sentenceTemplate");
const analysisTemplate = document.getElementById("analysisTemplate");
const dialogueTemplate = document.getElementById("dialogueTemplate");
const exerciseTemplate = document.getElementById("exerciseTemplate");

let currentLesson = null;
let currentDay = 1;
let progress = JSON.parse(localStorage.getItem("salesCoachProgress") || "{}");
const progressUserIdKey = "salesCoachProgressUserId";
const progressUserId = resolveProgressUserId();
const readyDays = new Set([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30]);
const ttsEndpoint = "https://tts-voice-magic-2.fxzouv.workers.dev/v1/audio/speech";
const ttsModeKey = "salesCoachTtsMode";
const ttsModes = {
  direct: "direct",
  proxy: "proxy",
};
const ttsCacheName = "sales-coach-tts-v1";
const speechLoopKey = "salesCoachSpeechLoop";
const defaultTtsVoice = "en-US-JennyNeural";
const defaultCustomerVoice = "en-CA-LiamNeural";
const defaultSalesVoice = "en-US-JennyNeural";
const audioStartDelayMs = 350;
const defaultVoiceConfig = {
  default: defaultTtsVoice,
  Customer: defaultCustomerVoice,
  Sales: defaultSalesVoice,
};
const voiceConfigVersion = 3;
const savedVoiceConfig = JSON.parse(localStorage.getItem("salesCoachVoiceConfig") || "null");
let voiceConfig = {
  ...defaultVoiceConfig,
  ...(savedVoiceConfig || {}),
};
if (!savedVoiceConfig || savedVoiceConfig.version !== voiceConfigVersion) {
  voiceConfig = { ...defaultVoiceConfig };
  saveVoiceConfig();
}
let activeAudio = null;
let currentAudioElement = null;
let activeAudioUrl = null;
let activeTtsRequest = null;
let activeDialogueSession = null;
let activePlaybackButton = null;
let vocabularyIndex = null;
let dialogueAudioManifest = null;
let ttsMode = localStorage.getItem(ttsModeKey) === ttsModes.proxy ? ttsModes.proxy : ttsModes.direct;
let vocabIndexExpanded = false;
let speechLoopEnabled = localStorage.getItem(speechLoopKey) === "true";
let activeReplay = null;
let ttsDbPromise = null;
let playbackGeneration = 0;

const englishVoices = [
  { shortName: "en-AU-NatashaNeural", gender: "Female", locale: "en-AU", name: "Natasha" },
  { shortName: "en-AU-WilliamMultilingualNeural", gender: "Male", locale: "en-AU", name: "WilliamMultilingual" },
  { shortName: "en-CA-ClaraNeural", gender: "Female", locale: "en-CA", name: "Clara" },
  { shortName: "en-CA-LiamNeural", gender: "Male", locale: "en-CA", name: "Liam" },
  { shortName: "en-GB-LibbyNeural", gender: "Female", locale: "en-GB", name: "Libby" },
  { shortName: "en-GB-MaisieNeural", gender: "Female", locale: "en-GB", name: "Maisie" },
  { shortName: "en-GB-SoniaNeural", gender: "Female", locale: "en-GB", name: "Sonia" },
  { shortName: "en-GB-RyanNeural", gender: "Male", locale: "en-GB", name: "Ryan" },
  { shortName: "en-GB-ThomasNeural", gender: "Male", locale: "en-GB", name: "Thomas" },
  { shortName: "en-HK-YanNeural", gender: "Female", locale: "en-HK", name: "Yan" },
  { shortName: "en-HK-SamNeural", gender: "Male", locale: "en-HK", name: "Sam" },
  { shortName: "en-IE-EmilyNeural", gender: "Female", locale: "en-IE", name: "Emily" },
  { shortName: "en-IE-ConnorNeural", gender: "Male", locale: "en-IE", name: "Connor" },
  { shortName: "en-IN-NeerjaExpressiveNeural", gender: "Female", locale: "en-IN", name: "Neerja Expressive" },
  { shortName: "en-IN-NeerjaNeural", gender: "Female", locale: "en-IN", name: "Neerja" },
  { shortName: "en-IN-PrabhatNeural", gender: "Male", locale: "en-IN", name: "Prabhat" },
  { shortName: "en-KE-AsiliaNeural", gender: "Female", locale: "en-KE", name: "Asilia" },
  { shortName: "en-KE-ChilembaNeural", gender: "Male", locale: "en-KE", name: "Chilemba" },
  { shortName: "en-NG-EzinneNeural", gender: "Female", locale: "en-NG", name: "Ezinne" },
  { shortName: "en-NG-AbeoNeural", gender: "Male", locale: "en-NG", name: "Abeo" },
  { shortName: "en-NZ-MollyNeural", gender: "Female", locale: "en-NZ", name: "Molly" },
  { shortName: "en-NZ-MitchellNeural", gender: "Male", locale: "en-NZ", name: "Mitchell" },
  { shortName: "en-PH-RosaNeural", gender: "Female", locale: "en-PH", name: "Rosa" },
  { shortName: "en-PH-JamesNeural", gender: "Male", locale: "en-PH", name: "James" },
  { shortName: "en-SG-LunaNeural", gender: "Female", locale: "en-SG", name: "Luna" },
  { shortName: "en-SG-WayneNeural", gender: "Male", locale: "en-SG", name: "Wayne" },
  { shortName: "en-TZ-ImaniNeural", gender: "Female", locale: "en-TZ", name: "Imani" },
  { shortName: "en-TZ-ElimuNeural", gender: "Male", locale: "en-TZ", name: "Elimu" },
  { shortName: "en-US-AnaNeural", gender: "Female", locale: "en-US", name: "Ana" },
  { shortName: "en-US-AriaNeural", gender: "Female", locale: "en-US", name: "Aria" },
  { shortName: "en-US-AvaMultilingualNeural", gender: "Female", locale: "en-US", name: "Ava Multilingual" },
  { shortName: "en-US-AvaNeural", gender: "Female", locale: "en-US", name: "Ava" },
  { shortName: "en-US-EmmaMultilingualNeural", gender: "Female", locale: "en-US", name: "Emma Multilingual" },
  { shortName: "en-US-EmmaNeural", gender: "Female", locale: "en-US", name: "Emma" },
  { shortName: "en-US-JennyNeural", gender: "Female", locale: "en-US", name: "Jenny" },
  { shortName: "en-US-MichelleNeural", gender: "Female", locale: "en-US", name: "Michelle" },
  { shortName: "en-US-AndrewMultilingualNeural", gender: "Male", locale: "en-US", name: "Andrew Multilingual" },
  { shortName: "en-US-AndrewNeural", gender: "Male", locale: "en-US", name: "Andrew" },
  { shortName: "en-US-BrianMultilingualNeural", gender: "Male", locale: "en-US", name: "Brian Multilingual" },
  { shortName: "en-US-BrianNeural", gender: "Male", locale: "en-US", name: "Brian" },
  { shortName: "en-US-ChristopherNeural", gender: "Male", locale: "en-US", name: "Christopher" },
  { shortName: "en-US-EricNeural", gender: "Male", locale: "en-US", name: "Eric" },
  { shortName: "en-US-GuyNeural", gender: "Male", locale: "en-US", name: "Guy" },
  { shortName: "en-US-RogerNeural", gender: "Male", locale: "en-US", name: "Roger" },
  { shortName: "en-US-SteffanNeural", gender: "Male", locale: "en-US", name: "Steffan" },
  { shortName: "en-ZA-LeahNeural", gender: "Female", locale: "en-ZA", name: "Leah" },
  { shortName: "en-ZA-LukeNeural", gender: "Male", locale: "en-ZA", name: "Luke" },
];

const icons = {
  play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"></path></svg>',
  pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5h4v14H7zM13 5h4v14h-4z"></path></svg>',
  stop: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7h10v10H7z"></path></svg>',
  repeat: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7h9a4 4 0 0 1 0 8h-1v-2h1a2 2 0 0 0 0-4H7v3L3 8l4-4z"></path><path d="M17 17H8a4 4 0 0 1 0-8h1v2H8a2 2 0 0 0 0 4h9v-3l4 4-4 4z"></path></svg>',
  copy: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 8h10v12H8z"></path><path d="M6 16H4V4h10v2H6z"></path></svg>',
  check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9.2 16.6 4.9 12.3 3.5 13.7 9.2 19.4 20.5 8.1 19.1 6.7z"></path></svg>',
  send: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 20 21 12 3 4v6l11 2-11 2z"></path></svg>',
  list: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 6h13v2H8zM8 11h13v2H8zM8 16h13v2H8zM3 6h2v2H3zM3 11h2v2H3zM3 16h2v2H3z"></path></svg>',
  cloud: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 18H8a5 5 0 0 1-.9-9.9A7 7 0 0 1 20.7 10.4 4 4 0 0 1 19 18z"></path></svg>',
  link: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.5 15.5a4 4 0 0 1 0-5.7l2.3-2.3 1.4 1.4-2.3 2.3a2 2 0 0 0 2.8 2.8l2.3-2.3 1.4 1.4-2.3 2.3a4 4 0 0 1-5.6.1z"></path><path d="M12.8 16.5 15.1 14a2 2 0 0 0-2.8-2.8L10 13.5l-1.4-1.4 2.3-2.3a4 4 0 0 1 5.7 5.7l-2.3 2.3z"></path></svg>',
  chevronDown: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m7 10 5 5 5-5z"></path></svg>',
  chevronUp: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m7 14 5-5 5 5z"></path></svg>',
};

function resolveProgressUserId() {
  const params = new URLSearchParams(window.location.search);
  const urlUserId = (params.get("userId") || params.get("user") || params.get("uid") || "").trim();
  if (urlUserId) {
    localStorage.setItem(progressUserIdKey, urlUserId);
    return urlUserId;
  }

  const savedUserId = localStorage.getItem(progressUserIdKey);
  if (savedUserId) return savedUserId;

  const generatedUserId = window.crypto?.randomUUID
    ? window.crypto.randomUUID()
    : `user-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  localStorage.setItem(progressUserIdKey, generatedUserId);
  return generatedUserId;
}

function mergeProgress(baseProgress, incomingProgress) {
  const incoming = incomingProgress && typeof incomingProgress === "object" ? incomingProgress : {};
  return {
    ...baseProgress,
    ...incoming,
    completed: {
      ...(baseProgress.completed || {}),
      ...(incoming.completed || {}),
    },
  };
}

let progressSyncTimer = null;
let progressSyncPending = false;
const progressSyncDelayMs = 10000;

function queueProgressSync() {
  progressSyncPending = true;
  window.clearTimeout(progressSyncTimer);
  progressSyncTimer = window.setTimeout(() => {
    syncProgressToCloud();
  }, progressSyncDelayMs);
}

function flushProgressSync() {
  if (!progressSyncPending) return;
  window.clearTimeout(progressSyncTimer);
  progressSyncPending = false;
  const body = JSON.stringify({ userId: progressUserId, progress });
  const beaconSent = navigator.sendBeacon?.(
    "/api/progress",
    new Blob([body], { type: "application/json" })
  );
  if (beaconSent) return;

  fetch("/api/progress", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
    keepalive: true,
  }).catch(() => {
    // The page is unloading; local progress is already saved.
  });
}

async function syncProgressToCloud() {
  progressSyncPending = false;
  try {
    await fetch("/api/progress", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: progressUserId, progress }),
    });
  } catch (_error) {
    // Browser progress stays available when cloud sync is offline.
  }
}

async function loadCloudProgress() {
  try {
    const response = await fetch(`/api/progress?userId=${encodeURIComponent(progressUserId)}`);
    if (!response.ok) return;
    const data = await response.json();
    progress = mergeProgress(progress, data.progress);
    saveProgress({ sync: false });
  } catch (_error) {
    // Local progress is enough to keep the lesson usable offline.
  }
}

function saveProgress(options = {}) {
  const previousProgressJson = localStorage.getItem("salesCoachProgress") || "{}";
  const nextProgressJson = JSON.stringify(progress);
  localStorage.setItem("salesCoachProgress", nextProgressJson);
  if (options.sync !== false && previousProgressJson !== nextProgressJson) {
    queueProgressSync();
  }
}

function getCompletedDays() {
  return progress.completed && typeof progress.completed === "object" ? progress.completed : {};
}

function isDayCompleted(day) {
  return Boolean(getCompletedDays()[String(day)]);
}

function getFirstIncompleteDay() {
  for (let day = 1; day <= 30; day += 1) {
    if (!isDayCompleted(day)) return day;
  }
  return 30;
}

function saveVoiceConfig() {
  localStorage.setItem("salesCoachVoiceConfig", JSON.stringify({
    ...voiceConfig,
    version: voiceConfigVersion,
  }));
}

function setFeedback(text) {
  feedback.textContent = text;
}

function normalize(text) {
  return String(text || "")
    .trim()
    .toLowerCase()
    .replace(/[.?!]+$/g, "")
    .replace(/\s+/g, " ");
}

function setButtonIcon(button, icon, label) {
  button.innerHTML = icons[icon];
  button.setAttribute("aria-label", label);
  button.title = label;
}

function renderTtsMode() {
  const isProxy = ttsMode === ttsModes.proxy;
  setButtonIcon(ttsModeToggle, isProxy ? "cloud" : "link", isProxy ? "TTS 后端转发模式" : "TTS 直连模式");
  ttsModeText.textContent = isProxy
    ? "当前：后端转发。多句朗读会轻度拼接成单个音频，加载会更久。"
    : "当前：直连 TTS。启动更快，分句播放。";
}

function toggleTtsMode() {
  ttsMode = ttsMode === ttsModes.proxy ? ttsModes.direct : ttsModes.proxy;
  localStorage.setItem(ttsModeKey, ttsMode);
  renderTtsMode();
  setFeedback(ttsMode === ttsModes.proxy ? "已切换到后端转发 TTS。" : "已切换到直连 TTS。");
}

function setVocabularyIndexExpanded(isExpanded) {
  vocabIndexExpanded = isExpanded;
  vocabIndexBody.hidden = !vocabIndexExpanded;
  setButtonIcon(
    toggleVocabIndex,
    vocabIndexExpanded ? "chevronUp" : "chevronDown",
    vocabIndexExpanded ? "收起已学单词列表" : "展开已学单词列表"
  );
}

function renderSpeechLoop() {
  loopSpeech.classList.toggle("active", speechLoopEnabled);
  setButtonIcon(loopSpeech, "repeat", speechLoopEnabled ? "关闭循环播放" : "开启循环播放");
}

function toggleSpeechLoop() {
  speechLoopEnabled = !speechLoopEnabled;
  localStorage.setItem(speechLoopKey, String(speechLoopEnabled));
  const nativeLoopEnabled = speechLoopEnabled && !activeDialogueSession;
  if (activeAudio) {
    activeAudio.loop = nativeLoopEnabled;
  }
  if (currentAudioElement) {
    currentAudioElement.loop = nativeLoopEnabled;
  }
  renderSpeechLoop();
  setFeedback(speechLoopEnabled ? "已开启循环播放。" : "已切换为单次播放。");
}

function setActivePlaybackButton(button) {
  if (activePlaybackButton) {
    activePlaybackButton.disabled = false;
    activePlaybackButton.setAttribute("aria-busy", "false");
  }
  activePlaybackButton = button || null;
  if (activePlaybackButton) {
    activePlaybackButton.disabled = true;
    activePlaybackButton.setAttribute("aria-busy", "true");
  }
}

function beginPlayback(button) {
  clearActiveAudio({ keepButton: true });
  playbackGeneration += 1;
  activeReplay = null;
  setActivePlaybackButton(button);
  return playbackGeneration;
}

function assertCurrentPlayback(generation) {
  if (generation !== playbackGeneration) {
    throw new DOMException("Playback superseded", "AbortError");
  }
}

function replayActivePlayback() {
  if (speechLoopEnabled && activeReplay) {
    setTimeout(() => activeReplay?.(), 250);
    return true;
  }
  return false;
}

function createSpeakButton(label, getText) {
  const button = document.createElement("button");
  button.className = "mini-btn speak-btn icon-btn";
  button.type = "button";
  setButtonIcon(button, "play", label);
  button.addEventListener("click", () => {
    playSpeech(getText(), undefined, button);
  });
  return button;
}

function createDialogueSpeakButton(item) {
  const button = document.createElement("button");
  button.className = "mini-btn speak-btn icon-btn";
  button.type = "button";
  setButtonIcon(button, "play", "朗读对话");
  button.addEventListener("click", () => {
    playDialogueSpeech(item, item.__audioUrl, button);
  });
  return button;
}

function buildVoiceLabel(voice) {
  const gender = voice.gender === "Female" ? "女" : "男";
  return `${voice.locale} · ${voice.name} · ${gender} · ${voice.shortName}`;
}

function fillVoiceSelect(select, value) {
  select.innerHTML = "";
  englishVoices.forEach((voice) => {
    const option = document.createElement("option");
    option.value = voice.shortName;
    option.textContent = buildVoiceLabel(voice);
    select.appendChild(option);
  });
  select.value = value;
}

function setupVoiceConfig() {
  fillVoiceSelect(defaultVoiceSelect, voiceConfig.default || defaultTtsVoice);
  fillVoiceSelect(customerVoiceSelect, voiceConfig.Customer || defaultCustomerVoice);
  fillVoiceSelect(salesVoiceSelect, voiceConfig.Sales || defaultSalesVoice);
  setButtonIcon(previewDefaultVoice, "play", "试听默认音色");
  setButtonIcon(previewCustomerVoice, "play", "试听 Customer 音色");
  setButtonIcon(previewSalesVoice, "play", "试听 Sales 音色");
  defaultVoiceSelect.addEventListener("change", () => {
    voiceConfig.default = defaultVoiceSelect.value;
    saveVoiceConfig();
    setFeedback("已更新默认音色。");
  });
  customerVoiceSelect.addEventListener("change", () => {
    voiceConfig.Customer = customerVoiceSelect.value;
    saveVoiceConfig();
    setFeedback("已更新 Customer 音色。");
  });
  salesVoiceSelect.addEventListener("change", () => {
    voiceConfig.Sales = salesVoiceSelect.value;
    saveVoiceConfig();
    setFeedback("已更新 Sales 音色。");
  });
  previewDefaultVoice.addEventListener("click", () => {
    playSpeech("Voice preview. Could you please confirm the quantity you need?", defaultVoiceSelect.value, previewDefaultVoice);
  });
  previewCustomerVoice.addEventListener("click", () => {
    playSpeech("Customer voice preview. Can you send me the best price today?", customerVoiceSelect.value, previewCustomerVoice);
  });
  previewSalesVoice.addEventListener("click", () => {
    playSpeech("Sales voice preview. Sure, I will check the details and update you today.", salesVoiceSelect.value, previewSalesVoice);
  });
}

function setupStaticIconButtons() {
  setButtonIcon(speakLesson, "play", "朗读本课英文");
  setButtonIcon(pauseSpeech, "pause", "暂停朗读");
  setButtonIcon(stopSpeech, "stop", "停止朗读");
  setButtonIcon(markDone, "check", "标记今日完成");
  setButtonIcon(copyTts, "copy", "复制对话文本");
  setButtonIcon(copyVocabIndex, "copy", "复制单词列表");
  setButtonIcon(speakVocabularySection, "play", "朗读新单词整节");
  setButtonIcon(speakSentenceSection, "play", "朗读核心句子整节");
  setButtonIcon(speakAnalysisSection, "play", "朗读聊天分析整节");
  setButtonIcon(speakDialogueSection, "play", "朗读模拟对话整节");
  setButtonIcon(speakLongDialogueSection, "play", "朗读长对话整节");
  renderTtsMode();
  renderSpeechLoop();
  setVocabularyIndexExpanded(false);
}

function clearActiveAudio(options = {}) {
  playbackGeneration += 1;
  if (activeDialogueSession) {
    activeDialogueSession.cancelled = true;
    activeDialogueSession.controllers.forEach((controller) => controller.abort());
    activeDialogueSession.urls.forEach((url) => URL.revokeObjectURL(url));
    activeDialogueSession = null;
  }
  if (activeTtsRequest) {
    activeTtsRequest.abort();
    activeTtsRequest = null;
  }
  if (activeAudio) {
    activeAudio.pause();
    activeAudio = null;
  }
  currentAudioElement = null;
  if (activeAudioUrl) {
    URL.revokeObjectURL(activeAudioUrl);
    activeAudioUrl = null;
  }
  updateSpeechControls(false);
  if (!options.keepReplay) {
    activeReplay = null;
  }
  if (!options.keepButton) {
    setActivePlaybackButton(null);
  }
}

function updateSpeechControls(isActive, canPause = Boolean(activeAudio)) {
  speechDock.hidden = !isActive;
  pauseSpeech.disabled = !isActive || !canPause;
  stopSpeech.disabled = !isActive;
  if (activeAudio?.paused) {
    setButtonIcon(pauseSpeech, "play", "继续朗读");
  } else {
    setButtonIcon(pauseSpeech, "pause", "暂停朗读");
  }
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function waitForAudioReady(audio) {
  if (audio.readyState >= HTMLMediaElement.HAVE_FUTURE_DATA) {
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    const done = () => {
      audio.removeEventListener("canplay", done);
      audio.removeEventListener("loadeddata", done);
      resolve();
    };
    audio.addEventListener("canplay", done, { once: true });
    audio.addEventListener("loadeddata", done, { once: true });
    setTimeout(done, 800);
  });
}

async function startAudio(audio, delayMs = 0, beforePlay = null) {
  await waitForAudioReady(audio);
  beforePlay?.();
  if (delayMs > 0) {
    await wait(delayMs);
  }
  beforePlay?.();
  await audio.play();
}

function extractEnglish(text) {
  return String(text || "")
    .split("\n")
    .map((line) => line.match(/[A-Za-z0-9][A-Za-z0-9 ,.'?!:/()-]*/g)?.join(" ") || "")
    .join("\n")
    .replace(/[.。]+(?=\s|$)/g, "\n")
    .replace(/[?!]+(?=\s|$)/g, "\n")
    .replace(/[:：]+(?=\s|$)/g, "")
    .replace(/\s+\n/g, "\n")
    .replace(/\n\s+/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

async function sha256(text) {
  const data = new TextEncoder().encode(text);
  const hash = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(hash))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

function openTtsDb() {
  if (!("indexedDB" in window)) return Promise.resolve(null);
  if (ttsDbPromise) return ttsDbPromise;
  ttsDbPromise = new Promise((resolve) => {
    const request = indexedDB.open("sales-coach-tts", 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore("audio");
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => resolve(null);
  });
  return ttsDbPromise;
}

async function getIndexedDbBlob(cacheKey) {
  const db = await openTtsDb();
  if (!db) return null;
  return new Promise((resolve) => {
    const transaction = db.transaction("audio", "readonly");
    const request = transaction.objectStore("audio").get(cacheKey);
    request.onsuccess = () => resolve(request.result || null);
    request.onerror = () => resolve(null);
  });
}

async function putIndexedDbBlob(cacheKey, blob) {
  const db = await openTtsDb();
  if (!db) return;
  await new Promise((resolve) => {
    const transaction = db.transaction("audio", "readwrite");
    transaction.objectStore("audio").put(blob, cacheKey);
    transaction.oncomplete = resolve;
    transaction.onerror = resolve;
  });
}

async function getCachedTtsBlob(cacheKey, fetchBlob) {
  if ("caches" in window && crypto?.subtle) {
    const cache = await caches.open(ttsCacheName);
    const cacheUrl = `/tts-cache/${await sha256(cacheKey)}.mp3`;
    const cached = await cache.match(cacheUrl);
    if (cached) {
      return cached.blob();
    }

    const blob = await fetchBlob();
    await cache.put(cacheUrl, new Response(blob, {
      headers: {
        "Content-Type": blob.type || "audio/mpeg",
        "X-TTS-Cache-Key": cacheKey,
      },
    }));
    return blob;
  }

  const indexedDbBlob = await getIndexedDbBlob(cacheKey);
  if (indexedDbBlob) {
    return indexedDbBlob;
  }

  const blob = await fetchBlob();
  await putIndexedDbBlob(cacheKey, blob);
  return blob;
}

function buildSpeechCacheKey(input, voice) {
  return JSON.stringify({
    kind: "single",
    mode: ttsMode,
    input,
    voice,
    speed: 1.0,
    pitch: "0",
    style: "general",
  });
}

function buildCombinedCacheKey(items) {
  return JSON.stringify({
    kind: "combined",
    mode: ttsMode,
    items: items.map((item) => ({
      input: item.input,
      voice: item.voice,
      speed: item.speed,
      pitch: item.pitch,
      style: item.style,
    })),
  });
}

async function requestSpeechBlob(input, voice, signal) {
  return getCachedTtsBlob(buildSpeechCacheKey(input, voice), async () => {
    const response = await fetch(ttsMode === ttsModes.proxy ? "/api/tts" : ttsEndpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal,
      body: JSON.stringify({
        input,
        voice,
        speed: 1.0,
        pitch: "0",
        style: "general",
      }),
    });
    if (!response.ok) {
      throw new Error(`TTS request failed: ${response.status}`);
    }
    return response.blob();
  });
}

async function requestPreGeneratedSpeechBlob(audioUrl, signal) {
  return getCachedTtsBlob(JSON.stringify({ kind: "pre-generated", audioUrl }), async () => {
    const response = await fetch(audioUrl, { signal });
    if (!response.ok) throw new Error(`预生成音频加载失败：${response.status}`);
    return response.blob();
  });
}

async function requestCombinedSpeechBlob(speechItems, signal) {
  const items = speechItems
    .map((item) => ({
      input: extractEnglish(item.text),
      voice: item.voice,
      speed: 1.0,
      pitch: "0",
      style: "general",
    }))
    .filter((item) => item.input);

  return getCachedTtsBlob(buildCombinedCacheKey(items), async () => {
    const response = await fetch("/api/tts-combine", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal,
      body: JSON.stringify({ items }),
    });

    if (!response.ok) {
      throw new Error(`Combined TTS request failed: ${response.status}`);
    }

    return response.blob();
  });
}

async function playSpeech(text, voice = voiceConfig.default || defaultTtsVoice, triggerButton = null) {
  const input = extractEnglish(text);
  if (!input) {
    setFeedback("没有可朗读的英文内容。");
    return;
  }
  const generation = beginPlayback(triggerButton);
  activeReplay = () => playSpeech(text, voice, triggerButton);
  setFeedback("正在生成朗读音频...");
  activeTtsRequest = new AbortController();
  updateSpeechControls(true, false);
  try {
    const blob = await requestSpeechBlob(input, voice, activeTtsRequest.signal);
    assertCurrentPlayback(generation);
    activeTtsRequest = null;
    activeAudioUrl = URL.createObjectURL(blob);
    activeAudio = new Audio(activeAudioUrl);
    currentAudioElement = activeAudio;
    activeAudio.loop = speechLoopEnabled;
    activeAudio.addEventListener("ended", () => {
      clearActiveAudio();
    }, { once: true });
    activeAudio.addEventListener("pause", () => updateSpeechControls(Boolean(activeAudio)));
    activeAudio.addEventListener("play", () => updateSpeechControls(true));
    await startAudio(activeAudio, audioStartDelayMs, () => assertCurrentPlayback(generation));
    assertCurrentPlayback(generation);
    updateSpeechControls(true);
    setFeedback("正在播放朗读。");
  } catch (error) {
    if (error.name === "AbortError") {
      if (generation === playbackGeneration) {
        setFeedback("已停止朗读。");
      }
      return;
    }
    clearActiveAudio();
    setFeedback(`朗读失败：${error.message}`);
  }
}

function getVoiceForSpeaker(speaker) {
  return voiceConfig[speaker] || voiceConfig.default || defaultTtsVoice;
}

async function preloadSpeechItems(session, speechItems, concurrency = 4) {
  let nextIndex = 0;
  async function worker() {
    while (!session.cancelled && nextIndex < speechItems.length) {
      const index = nextIndex;
      nextIndex += 1;
      const speechItem = speechItems[index];
      const input = extractEnglish(speechItem.text);
      if (!input) {
        session.items[index] = { skipped: true };
        continue;
      }
      const controller = new AbortController();
      session.controllers.add(controller);
      try {
        let blob;
        if (speechItem.audioUrl) {
          try {
            blob = await requestPreGeneratedSpeechBlob(speechItem.audioUrl, controller.signal);
          } catch (error) {
            if (error.name === "AbortError") throw error;
            blob = await requestSpeechBlob(input, speechItem.voice, controller.signal);
          }
        } else {
          blob = await requestSpeechBlob(input, speechItem.voice, controller.signal);
        }
        const url = URL.createObjectURL(blob);
        session.urls.add(url);
        session.items[index] = { url };
        setFeedback(`正在生成音频 ${Math.min(session.items.filter(Boolean).length, speechItems.length)} / ${speechItems.length}`);
      } finally {
        session.controllers.delete(controller);
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, speechItems.length) }, worker));
}

function waitForDialogueItem(session, index) {
  return new Promise((resolve, reject) => {
    const check = () => {
      if (session.cancelled) {
        reject(new DOMException("Dialogue playback stopped", "AbortError"));
        return;
      }
      const item = session.items[index];
      if (item) {
        resolve(item);
        return;
      }
      setTimeout(check, 80);
    };
    check();
  });
}

async function playSpeechItems(speechItems, labels, triggerButton = null) {
  const playableItems = speechItems.filter((item) => extractEnglish(item.text));
  if (playableItems.length === 0) {
    setFeedback("没有可朗读的内容。");
    return;
  }

  if (ttsMode === ttsModes.proxy && !playableItems.some((item) => item.audioUrl)) {
    await playCombinedSpeechItems(playableItems, labels, triggerButton);
    return;
  }

  const generation = beginPlayback(triggerButton);
  activeReplay = () => playSpeechItems(speechItems, labels, triggerButton);
  const session = {
    cancelled: false,
    generation,
    controllers: new Set(),
    urls: new Set(),
    items: Array(playableItems.length),
  };
  activeDialogueSession = session;
  updateSpeechControls(true, false);
  setFeedback(`${labels.generating} 0 / ${playableItems.length}`);
  const preloadPromise = preloadSpeechItems(session, playableItems).catch((error) => {
    if (error.name !== "AbortError") throw error;
  });
  try {
    for (let index = 0; index < playableItems.length; index += 1) {
      assertCurrentPlayback(generation);
      const item = await waitForDialogueItem(session, index);
      assertCurrentPlayback(generation);
      if (item.skipped) continue;
      activeAudio = new Audio(item.url);
      currentAudioElement = activeAudio;
      activeAudio.loop = false;
      activeAudio.addEventListener("pause", () => updateSpeechControls(Boolean(activeAudio)));
      activeAudio.addEventListener("play", () => updateSpeechControls(true));
      await startAudio(activeAudio, index === 0 ? audioStartDelayMs : 0, () => assertCurrentPlayback(generation));
      assertCurrentPlayback(generation);
      updateSpeechControls(true);
      setFeedback(`正在播放 ${playableItems[index].label} ${index + 1} / ${playableItems.length}`);
      await new Promise((resolve, reject) => {
        activeAudio.addEventListener("ended", resolve, { once: true });
        activeAudio.addEventListener("error", reject, { once: true });
      });
      assertCurrentPlayback(generation);
      activeAudio = null;
    }
    await preloadPromise;
    if (activeDialogueSession === session && generation === playbackGeneration) {
      if (!replayActivePlayback()) {
        clearActiveAudio();
        setFeedback(labels.complete);
      }
    }
  } catch (error) {
    if (error.name === "AbortError") {
      if (generation === playbackGeneration) {
        setFeedback(labels.stopped);
      }
      return;
    }
    clearActiveAudio();
    setFeedback(`${labels.failed}：${error.message}`);
  }
}

async function playCombinedSpeechItems(speechItems, labels, triggerButton = null) {
  const generation = beginPlayback(triggerButton);
  activeReplay = () => playCombinedSpeechItems(speechItems, labels, triggerButton);
  activeTtsRequest = new AbortController();
  updateSpeechControls(true, false);
  setFeedback(`${labels.generating}，正在由后端轻度拼接 ${speechItems.length} 段音频...`);
  try {
    const blob = await requestCombinedSpeechBlob(speechItems, activeTtsRequest.signal);
    assertCurrentPlayback(generation);
    activeTtsRequest = null;
    activeAudioUrl = URL.createObjectURL(blob);
    activeAudio = new Audio(activeAudioUrl);
    currentAudioElement = activeAudio;
    activeAudio.loop = speechLoopEnabled;
    activeAudio.addEventListener("ended", () => {
      clearActiveAudio();
      setFeedback(labels.complete);
    }, { once: true });
    activeAudio.addEventListener("pause", () => updateSpeechControls(Boolean(activeAudio)));
    activeAudio.addEventListener("play", () => updateSpeechControls(true));
    await startAudio(activeAudio, audioStartDelayMs, () => assertCurrentPlayback(generation));
    assertCurrentPlayback(generation);
    updateSpeechControls(true);
    setFeedback("正在播放后端拼接音频。");
  } catch (error) {
    if (error.name === "AbortError") {
      if (generation === playbackGeneration) {
        setFeedback(labels.stopped);
      }
      return;
    }
    clearActiveAudio();
    setFeedback(`${labels.failed}：${error.message}`);
  }
}

function playDialogueSpeech(dialogue, audioUrl = null, triggerButton = null) {
  const speechItems = (dialogue.lines || []).map((line) => ({
    text: line.text,
    voice: getVoiceForSpeaker(line.speaker),
    label: line.speaker,
  }));
  if (audioUrl) {
    const text = dialogue.lines.map((line) => line.text).join("\n");
    playSpeechItems([{ text, audioUrl, label: dialogue.title }], {
      generating: "正在加载预生成对话音频",
      complete: "对话朗读完成。",
      stopped: "已停止对话朗读。",
      failed: "预生成对话音频播放失败",
    }, triggerButton);
    return;
  }
  playSpeechItems(speechItems, {
    generating: "正在生成分角色对话音频",
    complete: "对话朗读完成。",
    stopped: "已停止对话朗读。",
    failed: "对话朗读失败",
  }, triggerButton);
}

function buildDayButtons(activeDay = 1) {
  dayNav.innerHTML = "";
  availableDays.textContent = `${readyDays.size} day ready`;
  const firstIncomplete = getFirstIncompleteDay();
  for (let day = 1; day <= 30; day += 1) {
    const isReady = readyDays.has(day);
    const completed = isDayCompleted(day);
    const isNext = day === firstIncomplete && isReady && !completed;
    const button = document.createElement("button");
    button.className = `day-btn ${day === activeDay ? "active" : ""} ${isReady ? "ready" : "locked"} ${completed ? "completed" : ""} ${isNext ? "next" : ""}`;
    button.disabled = !isReady;
    button.innerHTML = `
      <span>
        <strong>Day ${String(day).padStart(2, "0")}</strong>
        <small>${day <= 5 ? "基础回复" : day <= 10 ? "产品细节" : day <= 15 ? "报价模具" : day <= 20 ? "生产进度" : day <= 25 ? "物流付款" : "实战复盘"}</small>
      </span>
      <span>${completed ? "Done" : isNext ? "Next" : isReady ? "Ready" : "Soon"}</span>
    `;
    if (isReady) {
      button.addEventListener("click", () => loadLesson(day));
    }
    dayNav.appendChild(button);
  }
}

function renderList(el, items) {
  el.innerHTML = "";
  items.forEach((item) => {
    const li = document.createElement("li");
    li.textContent = item;
    el.appendChild(li);
  });
}

function normalizeSearchText(text) {
  return String(text || "").trim().toLowerCase();
}

function matchesVocabularySearch(day, word, query) {
  if (!query) return true;
  const haystack = normalizeSearchText([
    `day ${String(day.day).padStart(2, "0")}`,
    day.title,
    word.word,
    word.meaning,
  ].join(" "));
  return haystack.includes(query);
}

function renderVocabularyIndex(query = "") {
  if (!vocabularyIndex) return;
  const normalizedQuery = normalizeSearchText(query);
  if (normalizedQuery && !vocabIndexExpanded) {
    setVocabularyIndexExpanded(true);
  }
  vocabIndexList.innerHTML = "";
  vocabIndexSummary.textContent = `${vocabularyIndex.lessonCount} days · ${vocabularyIndex.wordCount} words`;
  const duplicateCount = vocabularyIndex.duplicates?.length || 0;
  vocabDuplicateStatus.textContent = duplicateCount > 0
    ? `${duplicateCount} duplicate${duplicateCount > 1 ? "s" : ""} found`
    : "No duplicates";
  vocabDuplicateStatus.className = duplicateCount > 0 ? "duplicate-warning" : "duplicate-ok";

  let visibleWords = 0;
  if (duplicateCount > 0) {
    const duplicateList = vocabularyIndex.duplicates
      .map((item) => `${item.word}: ${item.first.file} / ${item.duplicate.file}`)
      .join(" · ");
    vocabIndexMeta.textContent = duplicateList;
    vocabIndexMeta.className = "vocab-index-meta duplicate-warning";
  } else {
    vocabIndexMeta.textContent = normalizedQuery ? "Filtering learned vocabulary..." : "Copy the plain word list before writing the next day.";
    vocabIndexMeta.className = "vocab-index-meta";
  }

  (vocabularyIndex.days || []).forEach((day) => {
    const words = (vocabularyIndex.words || []).filter((word) => (
      word.day === day.day && matchesVocabularySearch(day, word, normalizedQuery)
    ));
    if (words.length === 0) return;
    visibleWords += words.length;

    const details = document.createElement("details");
    details.className = "vocab-day";
    details.open = Boolean(normalizedQuery) || day.day === currentDay;

    const summary = document.createElement("summary");
    summary.innerHTML = `
      <span><strong>Day ${String(day.day).padStart(2, "0")}</strong> ${day.title}</span>
      <em>${words.length}</em>
    `;
    details.appendChild(summary);

    const wordList = document.createElement("div");
    wordList.className = "vocab-index-words";
    words.forEach((word) => {
      const item = document.createElement("div");
      item.className = "vocab-index-word";
      item.innerHTML = `
        <strong>${word.word}</strong>
        <span>${word.meaning || ""}</span>
        <small>${word.file}</small>
      `;
      wordList.appendChild(item);
    });
    details.appendChild(wordList);
    vocabIndexList.appendChild(details);
  });

  if (visibleWords === 0) {
    const empty = document.createElement("div");
    empty.className = "vocab-index-empty";
    empty.textContent = "No matching words.";
    vocabIndexList.appendChild(empty);
  } else if (normalizedQuery) {
    vocabIndexMeta.textContent = `Showing ${visibleWords} matching word${visibleWords > 1 ? "s" : ""}.`;
  }
}

async function loadVocabularyIndex() {
  try {
    const response = await fetch("/api/vocabulary");
    if (!response.ok) {
      throw new Error(`Vocabulary index not found: ${response.status}`);
    }
    vocabularyIndex = await response.json();
    renderVocabularyIndex(vocabIndexSearch.value);
  } catch (error) {
    vocabIndexSummary.textContent = "Vocabulary index unavailable";
    vocabDuplicateStatus.textContent = error.message;
    vocabDuplicateStatus.className = "duplicate-warning";
  }
}

function renderVocabulary(items) {
  vocabGrid.innerHTML = "";
  items.forEach((item, index) => {
    const node = vocabTemplate.content.cloneNode(true);
    const card = node.querySelector(".vocab-card");
    node.querySelector(".word").textContent = item.word;
    node.querySelector(".phonetic").textContent = item.phonetic || "";
    node.querySelector(".meaning").textContent = item.meaning;
    node.querySelector(".usage").textContent = item.usage;
    node.querySelector(".example").textContent = item.example;
    node.querySelector(".card-actions").appendChild(createSpeakButton("朗读", () => `${item.word}\n${item.example}`));
    const checkbox = node.querySelector(".vocab-check");
    const key = `day-${currentDay}-vocab-${index}`;
    checkbox.checked = Boolean(progress[key]);
    card.classList.toggle("mastered", checkbox.checked);
    checkbox.addEventListener("change", () => {
      progress[key] = checkbox.checked;
      card.classList.toggle("mastered", checkbox.checked);
      saveProgress();
      updateStatus();
    });
    vocabGrid.appendChild(node);
  });
}

function renderSentences(items) {
  sentenceGrid.innerHTML = "";
  items.forEach((item, index) => {
    const node = sentenceTemplate.content.cloneNode(true);
    node.querySelector(".sentence-label").textContent = item.label;
    node.querySelector(".sentence-basic").textContent = `Basic: ${item.basic}`;
    node.querySelector(".sentence-natural").textContent = `Natural: ${item.natural}`;
    node.querySelector(".sentence-business").textContent = `Business: ${item.business}`;
    node.querySelector(".sentence-actions").appendChild(
      createSpeakButton("朗读", () => [item.basic, item.natural, item.business].join("\n"))
    );
    setButtonIcon(node.querySelector(".copy-btn"), "copy", "复制句子");
    node.querySelector(".copy-btn").addEventListener("click", async () => {
      await navigator.clipboard.writeText([item.basic, item.natural, item.business].join("\n"));
      setFeedback(`已复制句子 ${index + 1}`);
    });
    sentenceGrid.appendChild(node);
  });
}

function renderAnalysis(items) {
  analysisGrid.innerHTML = "";
  items.forEach((item) => {
    const node = analysisTemplate.content.cloneNode(true);
    node.querySelector(".analysis-old strong").textContent = item.old;
    node.querySelector(".analysis-new strong").textContent = item.better;
    node.querySelector(".analysis-note p").textContent = item.problem;
    node.querySelector(".analysis-upgrade p").textContent = item.upgrade || item.better;
    node.querySelector(".analysis-actions").appendChild(
      createSpeakButton("朗读", () => [item.old, item.better, item.upgrade].filter(Boolean).join("\n"))
    );
    analysisGrid.appendChild(node);
  });
}

function getDialogueAudio(kind, index) {
  return dialogueAudioManifest?.chapters?.[String(currentDay).padStart(2, "0")]?.[kind]?.[index]?.url || null;
}

function renderDialoguesInto(container, items, kind) {
  container.innerHTML = "";
  items.forEach((item, index) => {
    item.__audioUrl = getDialogueAudio(kind, index);
    const node = dialogueTemplate.content.cloneNode(true);
    node.querySelector("h3").textContent = item.title;
    const body = item.lines.map((line) => `${line.speaker}: ${line.text}`).join("\n");
    node.querySelector(".dialogue-body").textContent = body;
    node.querySelector(".dialogue-actions").appendChild(createDialogueSpeakButton(item));
    setButtonIcon(node.querySelector(".copy-dialogue"), "copy", "复制整段");
    node.querySelector(".copy-dialogue").addEventListener("click", async () => {
      await navigator.clipboard.writeText(body);
      setFeedback(`已复制对话：${item.title}`);
    });
    container.appendChild(node);
  });
}

function renderDialogues(items) {
  renderDialoguesInto(dialogueList, items, "dialogues");
}

function renderLongDialogues(items) {
  renderDialoguesInto(longDialogueList, items, "longDialogues");
}

function evaluateExercise(exercise, input) {
  const answer = normalize(exercise.answer);
  const user = normalize(input);
  const acceptable = [answer, ...(exercise.acceptable || [])].map(normalize);
  return acceptable.includes(user);
}

function renderExercises(items) {
  exerciseList.innerHTML = "";
  items.forEach((item, index) => {
    const node = exerciseTemplate.content.cloneNode(true);
    node.querySelector(".exercise-type").textContent = item.type;
    node.querySelector(".exercise-prompt").textContent = item.prompt;
    node.querySelector(".exercise-hint").textContent = item.hint || "";
    node.querySelector(".exercise-actions").appendChild(createSpeakButton("朗读", () => `${item.prompt}\n${item.answer}`));
    const input = node.querySelector(".exercise-input");
    const options = node.querySelector(".exercise-options");
    const result = node.querySelector(".exercise-result");
    const submit = node.querySelector(".submit-answer");
    setButtonIcon(submit, "send", "提交答案");
    const key = `day-${currentDay}-exercise-${item.id || index}`;
    if (progress[key]) {
      input.value = progress[key].answer || "";
      result.textContent = progress[key].correct ? "已完成" : "";
      result.className = `exercise-result ${progress[key].correct ? "ok" : ""}`;
    }
    if (Array.isArray(item.options) && item.options.length > 0) {
      item.options.forEach((option) => {
        const optionButton = document.createElement("button");
        optionButton.type = "button";
        optionButton.className = "choice-option";
        optionButton.textContent = option;
        optionButton.addEventListener("click", () => {
          input.value = option;
          options.querySelectorAll(".choice-option").forEach((button) => {
            button.classList.toggle("selected", button === optionButton);
          });
        });
        options.appendChild(optionButton);
      });
    } else {
      options.hidden = true;
    }
    submit.addEventListener("click", async () => {
      const value = input.value.trim();
      const correct = evaluateExercise(item, value);
      result.textContent = correct
        ? `正确：${item.answer}`
        : `未通过。参考答案：${item.answer}`;
      result.className = `exercise-result ${correct ? "ok" : "no"}`;
      progress[key] = { answer: value, correct };
      saveProgress();
      setFeedback(correct ? "答案已提交，判定正确。" : "答案已提交，可以再练一次。");
      updateStatus();
    });
    exerciseList.appendChild(node);
  });
}

function countCorrect(items) {
  return items.reduce((sum, item, index) => {
    const key = `day-${currentDay}-exercise-${item.id || index}`;
    return sum + (progress[key]?.correct ? 1 : 0);
  }, 0);
}

function countMasteredWords(items) {
  return items.reduce((sum, _item, index) => {
    const key = `day-${currentDay}-vocab-${index}`;
    return sum + (progress[key] ? 1 : 0);
  }, 0);
}

function getCompletionState() {
  const exercises = currentLesson?.exercises || [];
  const vocab = currentLesson?.vocabulary || [];
  const score = countCorrect(exercises);
  const knownWords = countMasteredWords(vocab);
  const firstIncomplete = getFirstIncompleteDay();
  const completed = isDayCompleted(currentDay);
  const wordsDone = vocab.length > 0 && knownWords === vocab.length;
  const exercisesDone = exercises.length > 0 && score === exercises.length;
  const sequential = currentDay === firstIncomplete;

  return {
    completed,
    exercisesDone,
    firstIncomplete,
    knownWords,
    score,
    sequential,
    totalExercises: exercises.length,
    totalWords: vocab.length,
    wordsDone,
    canComplete: !completed && sequential && wordsDone && exercisesDone,
  };
}

function getCompletionHint(state) {
  if (state.completed) return "今日已完成";
  if (!state.sequential) return `请先完成 Day ${String(state.firstIncomplete).padStart(2, "0")}`;
  if (!state.wordsDone && !state.exercisesDone) return "需要先完成所有单词和习题";
  if (!state.wordsDone) return "需要先完成所有单词";
  if (!state.exercisesDone) return "需要先完成所有习题";
  return "标记今日完成";
}

function renderGoalPills(goals) {
  goalPills.innerHTML = "";
  goals.forEach((goal) => {
    const pill = document.createElement("span");
    pill.textContent = goal;
    goalPills.appendChild(pill);
  });
}

function updateStatus() {
  const exercises = currentLesson?.exercises || [];
  const vocab = currentLesson?.vocabulary || [];
  const state = getCompletionState();
  const totalTasks = state.totalExercises + state.totalWords;
  const doneTasks = state.score + state.knownWords;
  const percent = totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : 0;
  lessonScore.textContent = `${state.score} / ${state.totalExercises}`;
  if (state.completed) {
    lessonStatus.textContent = "Done";
  } else if (state.canComplete) {
    lessonStatus.textContent = "Ready";
  } else if (!state.sequential) {
    lessonStatus.textContent = "Locked";
  } else if (doneTasks > 0) {
    lessonStatus.textContent = "In progress";
  } else {
    lessonStatus.textContent = "Not started";
  }
  progressPercent.textContent = `${percent}%`;
  progressBar.style.width = `${percent}%`;
  masteredWords.textContent = `${state.knownWords} / ${vocab.length}`;
  exerciseProgress.textContent = `${state.score} / ${state.totalExercises}`;
  markDone.disabled = !state.canComplete;
  markDone.classList.toggle("is-ready", state.canComplete);
  markDone.setAttribute("aria-label", getCompletionHint(state));
  markDone.title = getCompletionHint(state);
}

function getAllDialogues() {
  return [
    ...(currentLesson?.dialogues || []),
    ...(currentLesson?.longDialogues || []),
  ];
}

function buildTtsText() {
  return getAllDialogues()
    .map((dialogue) => {
      const lines = dialogue.lines.map((line) => `${line.speaker}: ${line.text}`).join("\n");
      return `${dialogue.title}\n${lines}`;
    })
    .join("\n\n");
}

function buildDialogueSpeechText() {
  return getAllDialogues()
    .map((dialogue) => dialogue.lines.map((line) => line.text).join("\n"))
    .join("\n\n");
}

function buildLessonSpeechText() {
  if (!currentLesson) return "";
  const vocabulary = currentLesson.vocabulary
    .map((item) => `${item.word}\n${item.example}`)
    .join("\n");
  const sentences = currentLesson.sentences
    .map((item) => [item.basic, item.natural, item.business].join("\n"))
    .join("\n");
  const shortDialogues = (currentLesson.dialogues || [])
    .map((dialogue) => dialogue.lines.map((line) => line.text).join("\n"))
    .join("\n\n");
  const longDialogues = (currentLesson.longDialogues || [])
    .map((dialogue) => dialogue.lines.map((line) => line.text).join("\n"))
    .join("\n\n");
  return [
    `Vocabulary\n${vocabulary}`,
    `Sentences\n${sentences}`,
    `Short Dialogues\n${shortDialogues}`,
    `Extended Role Play\n${longDialogues}`,
  ]
    .filter((section) => section.trim().split("\n").length > 1)
    .join("\n\n");
}

function getAlternatingSpeaker(index) {
  return index % 2 === 0 ? "Customer" : "Sales";
}

function createLessonHeading(text) {
  return {
    text,
    voice: voiceConfig.default || defaultTtsVoice,
    label: text,
  };
}

function buildLessonSpeechItems() {
  if (!currentLesson) return [];
  const items = [];

  items.push(createLessonHeading("Vocabulary"));
  currentLesson.vocabulary.forEach((item, index) => {
    const speaker = getAlternatingSpeaker(index);
    items.push({
      text: `${item.word}\n${item.example}`,
      voice: getVoiceForSpeaker(speaker),
      label: `Vocabulary ${index + 1}`,
    });
  });

  items.push(createLessonHeading("Sentences"));
  currentLesson.sentences.forEach((item, index) => {
    const speaker = getAlternatingSpeaker(index);
    items.push({
      text: [item.basic, item.natural, item.business].join("\n"),
      voice: getVoiceForSpeaker(speaker),
      label: `Sentence ${index + 1}`,
    });
  });

  items.push(createLessonHeading("Short Dialogues"));
  (currentLesson.dialogues || []).forEach((dialogue, index) => {
    items.push(createLessonHeading(`Dialogue ${index + 1}`));
    dialogue.lines.forEach((line) => {
      items.push({
        text: line.text,
        voice: getVoiceForSpeaker(line.speaker),
        label: line.speaker,
      });
    });
  });

  items.push(createLessonHeading("Extended Role Play"));
  (currentLesson.longDialogues || []).forEach((dialogue, index) => {
    items.push(createLessonHeading(`Extended Dialogue ${index + 1}`));
    dialogue.lines.forEach((line) => {
      items.push({
        text: line.text,
        voice: getVoiceForSpeaker(line.speaker),
        label: line.speaker,
      });
    });
  });

  return items;
}

function buildVocabularySpeechItems() {
  if (!currentLesson) return [];
  return currentLesson.vocabulary.map((item, index) => {
    const speaker = getAlternatingSpeaker(index);
    return {
      text: `${item.word}\n${item.example}`,
      voice: getVoiceForSpeaker(speaker),
      label: `Vocabulary ${index + 1}`,
    };
  });
}

function buildSentenceSpeechItems() {
  if (!currentLesson) return [];
  return currentLesson.sentences.map((item, index) => {
    const speaker = getAlternatingSpeaker(index);
    return {
      text: [item.basic, item.natural, item.business].join("\n"),
      voice: getVoiceForSpeaker(speaker),
      label: `Sentence ${index + 1}`,
    };
  });
}

function buildAnalysisSpeechItems() {
  if (!currentLesson) return [];
  return currentLesson.chatAnalysis.map((item, index) => {
    const speaker = getAlternatingSpeaker(index);
    return {
      text: [item.old, item.better, item.upgrade].filter(Boolean).join("\n"),
      voice: getVoiceForSpeaker(speaker),
      label: `Analysis ${index + 1}`,
    };
  });
}

function buildDialogueSectionSpeechItems(dialogues, kind) {
  const items = [];
  (dialogues || []).forEach((dialogue, index) => {
    const audioUrl = getDialogueAudio(kind, index);
    if (audioUrl) {
      items.push({
        text: dialogue.lines.map((line) => line.text).join("\n"),
        audioUrl,
        label: dialogue.title,
      });
      return;
    }
    items.push(createLessonHeading(`Dialogue ${index + 1}`));
    dialogue.lines.forEach((line) => {
      items.push({
        text: line.text,
        voice: getVoiceForSpeaker(line.speaker),
        label: line.speaker,
      });
    });
  });
  return items;
}

async function loadDialogueAudioManifest() {
  try {
    const response = await fetch("/audio/dialogues-manifest.json", { cache: "no-store" });
    if (response.ok) dialogueAudioManifest = await response.json();
  } catch (_error) {
    dialogueAudioManifest = null;
  }
}

function playSectionSpeech(sectionName, speechItems, triggerButton = null) {
  playSpeechItems(speechItems, {
    generating: `正在生成${sectionName}音频`,
    complete: `${sectionName}朗读完成。`,
    stopped: `已停止${sectionName}朗读。`,
    failed: `${sectionName}朗读失败`,
  }, triggerButton);
}

function playLessonSpeech(triggerButton = null) {
  playSpeechItems(buildLessonSpeechItems(), {
    generating: "正在生成阅读全文音频",
    complete: "阅读全文完成。",
    stopped: "已停止阅读全文。",
    failed: "阅读全文失败",
  }, triggerButton);
}

async function loadLesson(day) {
  currentDay = day;
  buildDayButtons(day);
  const response = await fetch(`/api/lesson?day=${day}`);
  if (!response.ok) {
    setFeedback(`Day ${String(day).padStart(2, "0")} 还没有课程内容。`);
    return;
  }
  const data = await response.json();
  currentLesson = data.lesson;
  progress = { ...progress, ...(data.progress?.answers || {}) };
  lessonDay.textContent = `Day ${String(data.lesson.day).padStart(2, "0")}`;
  lessonTitle.textContent = data.lesson.title;
  lessonTheme.textContent = data.lesson.theme;
  lessonDuration.textContent = `${data.lesson.durationMinutes} min`;
  focusText.textContent = data.lesson.goals.join(" · ");
  renderGoalPills(data.lesson.goals);
  wordCount.textContent = data.lesson.vocabulary.length;
  sentenceCount.textContent = data.lesson.sentences.length;
  dialogueCount.textContent = data.lesson.dialogues.length + (data.lesson.longDialogues || []).length;
  exerciseCount.textContent = data.lesson.exercises.length;
  reviewTitle.textContent = data.lesson.review?.title || "";
  renderList(reviewList, data.lesson.review?.items || []);
  previewScenario.textContent = data.lesson.preview.scenario;
  renderList(previewList, data.lesson.preview.needToKnow);
  renderVocabulary(data.lesson.vocabulary);
  renderSentences(data.lesson.sentences);
  renderAnalysis(data.lesson.chatAnalysis);
  renderDialogues(data.lesson.dialogues);
  renderLongDialogues(data.lesson.longDialogues || []);
  renderExercises(data.lesson.exercises);
  renderList(homeworkList, data.lesson.homework);
  renderVocabularyIndex(vocabIndexSearch.value);
  updateStatus();
  setFeedback(`已加载 Day ${String(day).padStart(2, "0")}。`);
}

markDone.addEventListener("click", async () => {
  const state = getCompletionState();
  if (!state.canComplete) {
    setFeedback(getCompletionHint(state));
    updateStatus();
    return;
  }

  progress.completed = { ...getCompletedDays() };
  progress.completed[String(currentDay)] = {
    completedAt: new Date().toISOString(),
    score: state.score,
    total: state.totalExercises,
    words: state.knownWords,
    wordTotal: state.totalWords,
  };
  saveProgress();
  buildDayButtons(currentDay);
  updateStatus();
  setFeedback(`Day ${String(currentDay).padStart(2, "0")} 已标记完成。`);
});

copyTts.addEventListener("click", async () => {
  await navigator.clipboard.writeText(buildTtsText());
  setFeedback("已复制 TTS 对话文本。");
});

copyVocabIndex.addEventListener("click", async () => {
  const wordsText = vocabularyIndex?.wordsText
    || (vocabularyIndex?.wordList || vocabularyIndex?.words?.map((item) => item.word) || []).join("\n");
  if (!wordsText) {
    setFeedback("单词列表还没有加载完成。");
    return;
  }
  await navigator.clipboard.writeText(wordsText);
  setFeedback(`已复制 ${vocabularyIndex.wordCount || 0} 个已学单词。`);
});

speakLesson.addEventListener("click", () => {
  playLessonSpeech(speakLesson);
});

speakVocabularySection.addEventListener("click", () => {
  playSectionSpeech("新单词整节", buildVocabularySpeechItems(), speakVocabularySection);
});

speakSentenceSection.addEventListener("click", () => {
  playSectionSpeech("核心句子整节", buildSentenceSpeechItems(), speakSentenceSection);
});

speakAnalysisSection.addEventListener("click", () => {
  playSectionSpeech("聊天分析整节", buildAnalysisSpeechItems(), speakAnalysisSection);
});

speakDialogueSection.addEventListener("click", () => {
  playSectionSpeech("模拟对话整节", buildDialogueSectionSpeechItems(currentLesson?.dialogues || [], "dialogues"), speakDialogueSection);
});

speakLongDialogueSection.addEventListener("click", () => {
  playSectionSpeech("长对话整节", buildDialogueSectionSpeechItems(currentLesson?.longDialogues || [], "longDialogues"), speakLongDialogueSection);
});

pauseSpeech.addEventListener("click", async () => {
  if (!activeAudio) return;
  if (activeAudio.paused) {
    await activeAudio.play();
    setFeedback("继续播放朗读。");
  } else {
    activeAudio.pause();
    setFeedback("已暂停朗读。");
  }
  updateSpeechControls(true);
});

stopSpeech.addEventListener("click", () => {
  clearActiveAudio();
  setFeedback("已停止朗读。");
});

vocabIndexSearch.addEventListener("input", () => {
  renderVocabularyIndex(vocabIndexSearch.value);
});

ttsModeToggle.addEventListener("click", toggleTtsMode);
toggleVocabIndex.addEventListener("click", () => {
  setVocabularyIndexExpanded(!vocabIndexExpanded);
});
loopSpeech.addEventListener("click", toggleSpeechLoop);
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") flushProgressSync();
});
window.addEventListener("pagehide", flushProgressSync);

setupStaticIconButtons();
setupVoiceConfig();

async function initializeApp() {
  await loadCloudProgress();
  const initialDay = getFirstIncompleteDay();
  buildDayButtons(initialDay);
  await loadVocabularyIndex();
  await loadDialogueAudioManifest();
  await loadLesson(initialDay);
}

initializeApp();
