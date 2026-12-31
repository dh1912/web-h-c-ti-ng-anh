const VIETNAMESE_DIACRITICS =
  /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;

const VIETNAMESE_NO_ACCENT_HINTS =
  /\b(giai thich|cau goc|cau sua|vi du|tu vung|ngu phap|chao ban|hoc vien|gia su)\b/i;

function stripMarkdown(input) {
  return String(input || '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[*_~]+/g, '')
    .replace(/^[#>\s]+/gm, ' ')
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/\/[^/\s]+\//g, ' ')
    .replace(/[•✳👋💬📘🎯✓×→]/gu, ' ')
    .replace(/->/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/\s+([,.!?;:])/g, '$1')
    .trim();
}

function isLikelyEnglishSegment(segment) {
  const cleaned = segment.trim();
  if (!cleaned) return false;
  if (VIETNAMESE_DIACRITICS.test(cleaned)) return false;
  if (VIETNAMESE_NO_ACCENT_HINTS.test(cleaned)) return false;
  const englishWords = cleaned.match(/[A-Za-z][A-Za-z'-]*/g) || [];
  return englishWords.length >= 2;
}

export function getTutorSpeechPayload(text) {
  const raw = String(text || '');
  if (!raw.trim()) return { text: '', lang: 'en-US' };

  const wholeClean = stripMarkdown(raw);
  if (!VIETNAMESE_DIACRITICS.test(wholeClean) && !VIETNAMESE_NO_ACCENT_HINTS.test(wholeClean)) {
    return { text: wholeClean, lang: 'en-US' };
  }

  const collected = [];
  const seen = new Set();
  const pushUnique = (candidate) => {
    const clean = stripMarkdown(candidate).replace(/^[\d.)\-\s:]+/, '').trim();
    if (!isLikelyEnglishSegment(clean)) return;
    const key = clean.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    collected.push(clean);
  };

  for (const rawLine of raw.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;

    // Extract italic (*...*) and quoted ("..." or “...”) English examples first.
    const inlineMatches = [
      ...line.matchAll(/["“]([^"”]{3,240})["”]/g),
      ...line.matchAll(/(?<!\*)\*([^*\n]{3,240})\*(?!\*)/g),
    ];
    let foundInline = false;
    for (const match of inlineMatches) {
      if (isLikelyEnglishSegment(match[1])) {
        pushUnique(match[1]);
        foundInline = true;
      }
    }
    if (foundInline) continue;

    // Check text after a colon (e.g. "Ví dụ: The server is running.")
    const colonIndex = line.indexOf(':');
    if (colonIndex > 0 && colonIndex < line.length - 1) {
      const afterColon = line.slice(colonIndex + 1);
      if (isLikelyEnglishSegment(afterColon)) {
        pushUnique(afterColon);
        continue;
      }
    }

    // Whole line in English
    const strippedLine = stripMarkdown(line).replace(/^\d+[.)]\s*/, '');
    if (isLikelyEnglishSegment(strippedLine)) {
      pushUnique(strippedLine);
    }
  }

  if (collected.length > 0) {
    const englishText = collected
      .map((item) => (/[.!?]$/.test(item) ? item : `${item}.`))
      .join(' ');
    return { text: englishText, lang: 'en-US' };
  }

  return { text: wholeClean, lang: 'vi-VN' };
}

export function extractSpeakableEnglish(text) {
  return getTutorSpeechPayload(text).text;
}

export function speak(text, options = {}) {
  const normalizedOptions =
    typeof options === 'number'
      ? { lang: 'en-US', rate: options }
      : options || {};
  const { lang = 'en-US', rate = 0.85 } = normalizedOptions;

  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return false;
  }

  const content = String(text || '').trim();
  if (!content) return false;

  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(content);
  utterance.lang = lang;
  utterance.rate = rate;
  window.speechSynthesis.speak(utterance);
  return true;
}

export function startSpeechRecognition({
  lang = 'en-US',
  interimResults = false,
  onResult,
  onError,
  onEnd,
} = {}) {
  const SpeechRecognition =
    typeof window !== 'undefined'
      ? window.SpeechRecognition || window.webkitSpeechRecognition
      : null;

  if (!SpeechRecognition) {
    onError?.({
      error: 'not-supported',
      message: 'Trình duyệt chưa hỗ trợ nhận dạng giọng nói. Hãy dùng Chrome và cho phép microphone.',
    });
    return null;
  }

  const recognition = new SpeechRecognition();
  recognition.lang = lang;
  recognition.interimResults = interimResults;

  recognition.onresult = (event) => {
    const transcript = event?.results?.[0]?.[0]?.transcript || '';
    onResult?.(transcript, event);
  };

  recognition.onerror = (event) => {
    const code = event?.error || 'unknown';
    onError?.({
      error: code,
      message: `Không nhận được giọng nói (${code}). Vui lòng kiểm tra quyền microphone.`,
      event,
    });
  };

  recognition.onend = () => {
    onEnd?.();
  };

  try {
    recognition.start();
  } catch (error) {
    onError?.({
      error: 'start-failed',
      message: error?.message || 'Không thể khởi động microphone.',
    });
    return null;
  }

  return {
    recognition,
    stop: () => {
      try {
        recognition.stop();
      } catch {
        // Ignore stop errors if already stopped
      }
    },
    abort: () => {
      try {
        recognition.abort();
      } catch {
        // Ignore abort errors if already stopped
      }
    },
  };
}
