const inputText = document.getElementById('inputText');
const analyzeBtn = document.getElementById('analyzeBtn');
const clearBtn = document.getElementById('clearBtn');
const sampleBtn = document.getElementById('sampleBtn');
const statusText = document.getElementById('status');
const dashboardToggle = document.getElementById('dashboardToggle');
const dashboardMenu = document.getElementById('dashboardMenu');

const topicEl = document.getElementById('topic');
const readingTimeEl = document.getElementById('readingTime');
const keywordsEl = document.getElementById('keywords');
const summaryList = document.getElementById('summaryList');
const inputStats = document.getElementById('inputStats');
const copySummaryBtn = document.getElementById('copySummaryBtn');
const downloadSummaryBtn = document.getElementById('downloadSummaryBtn');
const analyzerSection = document.getElementById('analyzer');
const historyList = document.getElementById('historyList');
const clearHistoryBtn = document.getElementById('clearHistoryBtn');

const HISTORY_KEY = 'summaryflow_history';

const stopWords = new Set([
  'a', 'an', 'and', 'are', 'as', 'at', 'be', 'been', 'but', 'by', 'for', 'from', 'had',
  'has', 'have', 'he', 'her', 'his', 'i', 'in', 'is', 'it', 'its', 'if', 'into', 'itself',
  'more', 'most', 'my', 'of', 'on', 'or', 'our', 'ours', 'she', 'should', 'so', 'than',
  'that', 'the', 'their', 'them', 'there', 'these', 'they', 'this', 'those', 'to', 'too',
  'under', 'up', 'us', 'was', 'we', 'were', 'what', 'when', 'where', 'which', 'who',
  'why', 'will', 'with', 'you', 'your', 'about', 'after', 'also', 'any', 'because',
  'can', 'could', 'did', 'do', 'does', 'during', 'each', 'few', 'first', 'how', 'just',
  'many', 'may', 'might', 'other', 'over', 'same', 'some', 'such', 'then', 'very'
]);

function splitSentences(text) {
  return text
    .replace(/\s+/g, ' ')
    .split(/(?<=[.!?])\s+/)
    .map((sentence) => sentence.trim())
    .filter((sentence) => sentence.length > 0);
}

function tokenize(text) {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((word) => word.length > 2 && !stopWords.has(word));
}

function countFrequencies(words) {
  const frequencies = new Map();
  for (const word of words) {
    frequencies.set(word, (frequencies.get(word) || 0) + 1);
  }
  return frequencies;
}

function estimateReadingTime(wordCount) {
  const wordsPerMinute = 220;
  const minutes = Math.max(1, Math.ceil(wordCount / wordsPerMinute));
  return `${minutes} min read`;
}

function scoreSentences(sentences, frequencies) {
  const scored = sentences.map((sentence, index) => {
    const words = tokenize(sentence);
    if (words.length === 0) {
      return { sentence, index, score: 0 };
    }

    let score = 0;
    for (const word of words) {
      score += frequencies.get(word) || 0;
    }

    score = score / words.length;

    if (index === 0) {
      score *= 1.08;
    }

    if (sentence.length >= 50 && sentence.length <= 230) {
      score *= 1.15;
    }

    return { sentence, index, score };
  });

  return scored;
}

function simplifySentence(sentence) {
  return sentence
    .replace(/\s+/g, ' ')
    .replace(/\b(in conclusion|overall|in summary|to summarize)\b[:,]?/gi, '')
    .replace(/\s+,/g, ',')
    .replace(/^\s+|\s+$/g, '');
}

function buildSummary(sentences, frequencies) {
  const scored = scoreSentences(sentences, frequencies)
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score);

  const targetCount = Math.min(5, Math.max(3, Math.round(sentences.length * 0.22)));
  const selected = scored.slice(0, targetCount).sort((a, b) => a.index - b.index);

  const summaryBullets = selected
    .map((item) => simplifySentence(item.sentence))
    .filter((sentence) => sentence.length > 20)
    .slice(0, 5);

  if (summaryBullets.length < 3) {
    return sentences.slice(0, Math.min(3, sentences.length)).map((sentence) => simplifySentence(sentence));
  }

  return summaryBullets;
}

function extractKeywords(frequencies) {
  return [...frequencies.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([word]) => word);
}

function detectTopic(keywords, sentences) {
  if (keywords.length === 0) {
    return 'General text';
  }

  const top = keywords[0];
  const second = keywords[1];
  const firstSentence = sentences[0] || '';

  if (top && second) {
    return `${capitalize(top)} and ${capitalize(second)}`;
  }

  if (firstSentence.length > 0) {
    const firstWords = firstSentence.split(' ').slice(0, 6).join(' ');
    return capitalize(firstWords);
  }

  return capitalize(top);
}

function capitalize(text) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function renderKeywords(keywords) {
  keywordsEl.innerHTML = '';

  if (keywords.length === 0) {
    const span = document.createElement('span');
    span.className = 'chip empty';
    span.textContent = 'No keywords found';
    keywordsEl.appendChild(span);
    return;
  }

  for (const word of keywords) {
    const span = document.createElement('span');
    span.className = 'chip';
    span.textContent = word;
    keywordsEl.appendChild(span);
  }
}

function renderSummary(summaryBullets) {
  summaryList.innerHTML = '';
  for (const bullet of summaryBullets) {
    const li = document.createElement('li');
    li.textContent = bullet;
    summaryList.appendChild(li);
  }
}

function updateInputStats() {
  if (!inputStats) {
    return;
  }

  const text = inputText.value.trim();
  const words = text ? text.split(/\s+/).filter(Boolean).length : 0;
  const sentences = text ? splitSentences(text).length : 0;
  const characters = inputText.value.length;

  inputStats.textContent = `Words: ${words} • Sentences: ${sentences} • Characters: ${characters}`;
}

function getSummaryText() {
  const items = [...summaryList.querySelectorAll('li')].map((li) => li.textContent.trim()).filter(Boolean);
  if (items.length === 0 || items[0] === 'Summary will appear here after analysis.') {
    return '';
  }
  return items.map((line) => `• ${line}`).join('\n');
}

async function copySummary() {
  const summaryText = getSummaryText();
  if (!summaryText) {
    statusText.textContent = 'Generate summary first, then copy it.';
    return;
  }

  try {
    await navigator.clipboard.writeText(summaryText);
    statusText.textContent = 'Summary copied to clipboard.';
  } catch {
    const temp = document.createElement('textarea');
    temp.value = summaryText;
    document.body.appendChild(temp);
    temp.select();
    document.execCommand('copy');
    temp.remove();
    statusText.textContent = 'Summary copied.';
  }
}

function downloadSummary() {
  const summaryText = getSummaryText();
  if (!summaryText) {
    statusText.textContent = 'Generate summary first, then download it.';
    return;
  }

  const blob = new Blob([summaryText], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const timestamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');

  link.href = url;
  link.download = `summary-${timestamp}.txt`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);

  statusText.textContent = 'Summary downloaded as text file.';
}

function loadHistory() {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveHistory(items) {
  localStorage.setItem(HISTORY_KEY, JSON.stringify(items));
}

function renderHistory() {
  if (!historyList) {
    return;
  }

  const items = loadHistory();
  historyList.innerHTML = '';

  if (items.length === 0) {
    const li = document.createElement('li');
    li.className = 'history-empty';
    li.textContent = 'No history yet. Analyze text to save results.';
    historyList.appendChild(li);
    return;
  }

  items.forEach((entry) => {
    const li = document.createElement('li');
    li.className = 'history-item';

    const heading = document.createElement('h3');
    heading.textContent = `${entry.topic} • ${entry.readingTime}`;

    const meta = document.createElement('p');
    meta.textContent = `${entry.date} | ${entry.words} words`;

    const point = document.createElement('p');
    point.textContent = entry.preview;

    li.appendChild(heading);
    li.appendChild(meta);
    li.appendChild(point);
    historyList.appendChild(li);
  });
}

function addToHistory({ topic, readingTime, words, summaryBullets }) {
  const items = loadHistory();
  const preview = summaryBullets[0] || 'Summary generated.';

  items.unshift({
    topic,
    readingTime,
    words,
    preview,
    date: new Date().toLocaleString()
  });

  const limited = items.slice(0, 8);
  saveHistory(limited);
  renderHistory();
}

function setIdleState() {
  topicEl.textContent = '—';
  readingTimeEl.textContent = '—';
  renderKeywords([]);
  summaryList.innerHTML = '<li>Summary will appear here after analysis.</li>';
  statusText.textContent = '';
}

function analyzeText() {
  const text = inputText.value.trim();

  if (!text || text.length < 120) {
    statusText.textContent = 'Please enter at least 120 characters for better results.';
    return;
  }

  const words = text.split(/\s+/).filter(Boolean);
  const sentences = splitSentences(text);

  if (sentences.length < 2) {
    statusText.textContent = 'Please provide text with at least 2 sentences.';
    return;
  }

  const tokens = tokenize(text);
  const frequencies = countFrequencies(tokens);
  const keywords = extractKeywords(frequencies);
  const topic = detectTopic(keywords, sentences);
  const summaryBullets = buildSummary(sentences, frequencies);
  const readingTime = estimateReadingTime(words.length);

  topicEl.textContent = topic;
  readingTimeEl.textContent = readingTime;
  renderKeywords(keywords);
  renderSummary(summaryBullets);
  addToHistory({ topic, readingTime, words: words.length, summaryBullets });

  statusText.textContent = `Analyzed ${words.length} words and generated ${summaryBullets.length} summary points.`;
}

analyzeBtn.addEventListener('click', analyzeText);
clearBtn.addEventListener('click', () => {
  inputText.value = '';
  setIdleState();
  updateInputStats();
});

inputText.addEventListener('input', updateInputStats);

if (copySummaryBtn) {
  copySummaryBtn.addEventListener('click', copySummary);
}

if (downloadSummaryBtn) {
  downloadSummaryBtn.addEventListener('click', downloadSummary);
}

if (sampleBtn) {
  sampleBtn.addEventListener('click', () => {
    inputText.value =
      'Artificial intelligence is changing education by helping teachers create personalized learning experiences for students. AI tools can analyze student performance, identify weak areas, and recommend specific exercises to improve understanding. Schools are also using AI chat assistants to answer common student questions and save teacher time. At the same time, experts say schools must use AI responsibly by protecting student data and preventing over-dependence on technology. With proper planning, AI can support both teachers and students while keeping human guidance at the center of learning.';

    if (analyzerSection) {
      analyzerSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    statusText.textContent = 'Sample text loaded. Click Generate Summary to see the results.';
  });
}

if (dashboardToggle && dashboardMenu) {
  dashboardToggle.addEventListener('click', () => {
    const isOpen = dashboardMenu.classList.toggle('show');
    dashboardToggle.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
  });

  document.addEventListener('click', (event) => {
    if (!dashboardMenu.contains(event.target) && !dashboardToggle.contains(event.target)) {
      dashboardMenu.classList.remove('show');
      dashboardToggle.setAttribute('aria-expanded', 'false');
    }
  });

  dashboardMenu.querySelectorAll('a').forEach((link) => {
    link.addEventListener('click', () => {
      dashboardMenu.classList.remove('show');
      dashboardToggle.setAttribute('aria-expanded', 'false');
    });
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      dashboardMenu.classList.remove('show');
      dashboardToggle.setAttribute('aria-expanded', 'false');
    }
  });
}

if (clearHistoryBtn) {
  clearHistoryBtn.addEventListener('click', () => {
    localStorage.removeItem(HISTORY_KEY);
    renderHistory();
    statusText.textContent = 'History cleared.';
  });
}

renderHistory();
updateInputStats();

setIdleState();
