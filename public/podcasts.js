const episodeList = document.getElementById("episodeList");
const episodeSearch = document.getElementById("episodeSearch");
const libraryProgress = document.getElementById("libraryProgress");
const podcastEmpty = document.getElementById("podcastEmpty");
const podcastContent = document.getElementById("podcastContent");
const episodeNumber = document.getElementById("episodeNumber");
const episodeCategory = document.getElementById("episodeCategory");
const episodeDuration = document.getElementById("episodeDuration");
const episodeTitle = document.getElementById("episodeTitle");
const episodeSituation = document.getElementById("episodeSituation");
const episodeWordCount = document.getElementById("episodeWordCount");
const podcastAudio = document.getElementById("podcastAudio");
const playbackRate = document.getElementById("playbackRate");
const markListened = document.getElementById("markListened");
const phraseList = document.getElementById("phraseList");
const sectionFilter = document.getElementById("sectionFilter");
const transcript = document.getElementById("transcript");

const progressKey = "salesCoachPodcastProgress";
const sectionLabels = {
  intro: "场景导入",
  phrases: "核心表达",
  dialogue: "完整对话",
  breakdown: "对话拆解",
  shadowing: "跟读练习",
  quiz: "口语测验",
  recap: "课程复盘",
};

let catalog = [];
let audioManifest = {};
let selectedEpisode = null;
let selectedTranscript = null;
let activeFilter = "all";
let progress = JSON.parse(localStorage.getItem(progressKey) || "{}");

function formatDuration(seconds) {
  if (!seconds) return "待生成";
  const roundedSeconds = Math.round(seconds);
  return `${Math.floor(roundedSeconds / 60)}:${String(roundedSeconds % 60).padStart(2, "0")}`;
}

function saveProgress() {
  localStorage.setItem(progressKey, JSON.stringify(progress));
  renderProgress();
  renderEpisodeList();
}

function renderProgress() {
  const completed = catalog.filter((episode) => progress[episode.id]).length;
  libraryProgress.textContent = `${completed} / ${catalog.length}`;
  markListened.textContent = selectedEpisode && progress[selectedEpisode.id] ? "已听完" : "标记已听完";
  markListened.classList.toggle("completed", Boolean(selectedEpisode && progress[selectedEpisode.id]));
}

function getVisibleEpisodes() {
  const query = episodeSearch.value.trim().toLowerCase();
  return catalog.filter((episode) => {
    if (activeFilter !== "all" && episode.category !== activeFilter) return false;
    if (!query) return true;
    return [episode.title, episode.situation, episode.categoryLabel].join(" ").toLowerCase().includes(query);
  });
}

function renderEpisodeList() {
  episodeList.innerHTML = "";
  const visibleEpisodes = getVisibleEpisodes();
  if (visibleEpisodes.length === 0) {
    episodeList.innerHTML = '<p class="empty-list">没有匹配的课程。</p>';
    return;
  }
  visibleEpisodes.forEach((episode) => {
    const audio = audioManifest[episode.id];
    const button = document.createElement("button");
    button.type = "button";
    button.className = `episode-item ${selectedEpisode?.id === episode.id ? "active" : ""}`;
    button.innerHTML = `
      <span class="episode-index">${String(episode.number).padStart(2, "0")}</span>
      <span class="episode-item-copy">
        <strong>${episode.title}</strong>
        <small>${episode.category === "sales" ? "销售英语" : "日常沟通"} · ${formatDuration(audio?.durationSeconds)}</small>
      </span>
      <span class="completion-mark" aria-label="${progress[episode.id] ? "已听完" : "未完成"}">${progress[episode.id] ? "✓" : ""}</span>
    `;
    button.addEventListener("click", () => selectEpisode(episode));
    episodeList.appendChild(button);
  });
}

function renderPhrases(phrases) {
  phraseList.innerHTML = "";
  phrases.forEach((phrase) => {
    const item = document.createElement("li");
    item.innerHTML = `<strong>${phrase.text}</strong><span>${phrase.use}</span><p>${phrase.example}</p>`;
    phraseList.appendChild(item);
  });
}

function renderTranscript() {
  transcript.innerHTML = "";
  if (!selectedTranscript) return;
  const selectedSection = sectionFilter.value;
  let previousSection = null;
  selectedTranscript.transcript.forEach((line) => {
    if (selectedSection !== "all" && line.section !== selectedSection) return;
    if (selectedSection === "all" && line.section !== previousSection) {
      const heading = document.createElement("h4");
      heading.textContent = sectionLabels[line.section] || line.section;
      transcript.appendChild(heading);
      previousSection = line.section;
    }
    const row = document.createElement("div");
    row.className = `transcript-line speaker-${line.speaker}`;
    row.innerHTML = `<span>${line.speaker === 0 ? "Mia" : "Daniel"}</span><p>${line.text}</p>`;
    transcript.appendChild(row);
  });
}

async function selectEpisode(episode) {
  selectedEpisode = episode;
  renderEpisodeList();
  podcastEmpty.hidden = true;
  podcastContent.hidden = false;
  episodeNumber.textContent = `Episode ${String(episode.number).padStart(2, "0")}`;
  episodeCategory.textContent = episode.categoryLabel;
  episodeTitle.textContent = episode.title;
  episodeSituation.textContent = episode.situation;
  episodeWordCount.textContent = `${episode.wordCount.toLocaleString()} words`;
  const audio = audioManifest[episode.id];
  episodeDuration.textContent = audio ? formatDuration(audio.durationSeconds) : "音频待生成";
  podcastAudio.src = audio?.audioUrl || episode.audioUrl;
  podcastAudio.load();
  selectedTranscript = await fetch(episode.transcriptUrl).then((response) => {
    if (!response.ok) throw new Error(`Transcript request failed: ${response.status}`);
    return response.json();
  });
  renderPhrases(selectedTranscript.phrases);
  sectionFilter.value = "all";
  renderTranscript();
  renderProgress();
  window.history.replaceState(null, "", `/podcasts?episode=${encodeURIComponent(episode.id)}`);
}

async function initialize() {
  try {
    const [catalogResponse, manifestResponse] = await Promise.all([
      fetch("/podcasts/catalog.json"),
      fetch("/audio/podcasts-manifest.json", { cache: "no-store" }),
    ]);
    if (!catalogResponse.ok) throw new Error(`Catalog request failed: ${catalogResponse.status}`);
    catalog = (await catalogResponse.json()).episodes;
    if (manifestResponse.ok) audioManifest = (await manifestResponse.json()).episodes || {};
    renderProgress();
    renderEpisodeList();
    const requestedId = new URLSearchParams(window.location.search).get("episode");
    await selectEpisode(catalog.find((episode) => episode.id === requestedId) || catalog[0]);
  } catch (error) {
    podcastEmpty.textContent = `课程加载失败：${error.message}`;
  }
}

document.querySelectorAll(".segment").forEach((button) => {
  button.addEventListener("click", () => {
    activeFilter = button.dataset.filter;
    document.querySelectorAll(".segment").forEach((item) => item.classList.toggle("active", item === button));
    renderEpisodeList();
  });
});
episodeSearch.addEventListener("input", renderEpisodeList);
sectionFilter.addEventListener("change", renderTranscript);
playbackRate.addEventListener("change", () => {
  podcastAudio.playbackRate = Number(playbackRate.value);
});
markListened.addEventListener("click", () => {
  if (!selectedEpisode) return;
  progress[selectedEpisode.id] = progress[selectedEpisode.id] ? null : { completedAt: new Date().toISOString() };
  if (!progress[selectedEpisode.id]) delete progress[selectedEpisode.id];
  saveProgress();
});
podcastAudio.addEventListener("ended", () => {
  if (!selectedEpisode) return;
  progress[selectedEpisode.id] = { completedAt: new Date().toISOString() };
  saveProgress();
});

initialize();
