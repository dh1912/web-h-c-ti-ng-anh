import { apiFetch } from './http.js';

const GRAMMAR_TOPICS = [
  {
    keywords: ['hiện tại đơn', 'present simple', 'hien tai don'],
    title: 'Thì hiện tại đơn (Present Simple)',
    content: `### 📘 Thì hiện tại đơn (Present Simple)

**1. Cấu trúc:**
- **Khẳng định:** \`S + V(s/es)\` (He/She/It + V-s/es; I/You/We/They + V nguyên mẫu)
  *Ví dụ:* *She works as a frontend developer.*
- **Phủ định:** \`S + do/does not + V(nguyên mẫu)\`
  *Ví dụ:* *We don't deploy to production on Fridays.*
- **Nghi vấn:** \`Do/Does + S + V(nguyên mẫu)?\`
  *Ví dụ:* *Do you write automated tests for this feature?*

**2. Cách dùng chính:**
- Sự thật hiển nhiên, chân lý: *The sun rises in the east.*
- Thói quen, hành động lặp lại: *I check pull requests every morning.*
- Lịch trình, thời gian biểu cố định: *The daily stand-up begins at 9:30 AM.*

**3. Dấu hiệu nhận biết:**
- *always, usually, often, sometimes, rarely, never, every day, once a week*`,
  },
  {
    keywords: ['hiện tại tiếp diễn', 'present continuous', 'hien tai tiep dien'],
    title: 'Thì hiện tại tiếp diễn (Present Continuous)',
    content: `### 📘 Thì hiện tại tiếp diễn (Present Continuous)

**1. Cấu trúc:**
- **Khẳng định:** \`S + am/is/are + V-ing\` (*I am refactoring the auth module.*)
- **Phủ định:** \`S + am/is/are not + V-ing\` (*The server is not accepting connections.*)
- **Nghi vấn:** \`Am/Is/Are + S + V-ing?\` (*Are you testing this endpoint?*)

**2. Cách dùng:**
- Hành động đang diễn ra lúc nói: *He is speaking with the team lead.*
- Tiến trình tạm thời: *We are migrating our database to PostgreSQL this month.*
- Lưu ý: Không dùng với stative verbs (know, believe, understand, want, like).`,
  },
  {
    keywords: ['hiện tại hoàn thành', 'present perfect', 'hien tai hoan thanh'],
    title: 'Thì hiện tại hoàn thành (Present Perfect)',
    content: `### 📘 Thì hiện tại hoàn thành (Present Perfect)

**1. Cấu trúc:**
- **Khẳng định:** \`S + have/has + V3/V-ed\` (*I have just merged the pull request.*)
- **Phủ định:** \`S + have/has not + V3/V-ed\` (*They haven't resolved the conflict yet.*)
- **Nghi vấn:** \`Have/Has + S + V3/V-ed?\` (*Have you tested this feature?*)

**2. Cách dùng:**
- Hành động xảy ra trong quá khứ, kết quả còn quan trọng ở hiện tại:
  *I have fixed the bug. (Hiện tại hệ thống đã hoạt động bình thường).*
- Hành động bắt đầu trong quá khứ và vẫn tiếp diễn (đi với *since/for*):
  *She has worked here for three years.*
- Trải nghiệm (ever, never): *Have you ever worked with Kubernetes?*`,
  },
  {
    keywords: ['quá khứ đơn', 'past simple', 'qua khu don'],
    title: 'Thì quá khứ đơn (Past Simple)',
    content: `### 📘 Thì quá khứ đơn (Past Simple)

**1. Cấu trúc:**
- **Khẳng định:** \`S + V2/V-ed\` (To be: was/were) (*Yesterday, we deployed version 2.0.*)
- **Phủ định:** \`S + did not (didn't) + V nguyên mẫu\` (*The service didn't respond.*)
- **Nghi vấn:** \`Did + S + V nguyên mẫu?\` (*Did you review the migration script?*)

**2. Dấu hiệu nhận biết:**
- *yesterday, ago (two days ago), last night/week/month, in 2022*`,
  },
];

const ADVANCED_GRAMMAR = [
  {
    keywords: ['câu điều kiện', 'conditional', 'cau dieu kien'],
    title: 'Câu điều kiện (Conditionals)',
    content: `### 📘 Tổng hợp câu điều kiện (Conditionals)

**1. Loại 0 (Sự thật hiển nhiên):**
- \`If + Hiện tại đơn, Hiện tại đơn\` -> *If a request has no token, the API returns 401.*

**2. Loại 1 (Có thể xảy ra ở hiện tại/tương lai):**
- \`If + Hiện tại đơn, will/can/should + V nguyên mẫu\` -> *If all tests pass, we will merge the PR.*

**3. Loại 2 (Trái với thực tế ở hiện tại):**
- \`If + Quá khứ đơn (were), would/could + V nguyên mẫu\` -> *If I were you, I would refactor that function.*

**4. Loại 3 (Trái với thực tế ở quá khứ):**
- \`If + had + V3, would have + V3\` -> *If we had added rate limiting earlier, the server wouldn't have crashed.*`,
  },
  {
    keywords: ['bị động', 'passive voice', 'cau bi dong'],
    title: 'Câu bị động (Passive Voice)',
    content: `### 📘 Câu bị động (Passive Voice)

**1. Công thức:** \`S + be (chia theo thì) + V3/V-ed (+ by O)\`
- Hiện tại đơn: \`am/is/are + V3\` (*The token is verified at the gateway.*)
- Quá khứ đơn: \`was/were + V3\` (*The bug was discovered during review.*)
- Hiện tại hoàn thành: \`have/has been + V3\` (*The incident has been resolved.*)
- Động từ khuyết thiếu: \`modal + be + V3\` (*The secret must be kept safe.*)

**2. Ứng dụng trong IT:** Rất phổ biến trong log, tài liệu kỹ thuật và báo cáo lỗi:
*A 500 status code was returned by the upstream service.*`,
  },
  {
    keywords: ['mệnh đề quan hệ', 'relative clause', 'menh de quan he'],
    title: 'Mệnh đề quan hệ (Relative Clauses)',
    content: `### 📘 Mệnh đề quan hệ (Relative Clauses)

- **Who:** chỉ người -> *The engineer who reviewed this code.*
- **Which:** chỉ đồ vật, sự việc -> *We use a cache which reduces latency.*
- **That:** thay cho cả người và vật trong mệnh đề xác định (không đứng sau dấu phẩy).
- **Whose:** chỉ sự sở hữu -> *A service whose response time is under 50ms.*
- **Rút gọn:** Chủ động dùng \`V-ing\` (*The worker processing jobs*); bị động dùng \`V3\` (*The payload received from client*).`,
  },
];

const PAST_TIME_LOOKAHEAD = '(?=.*\\b(?:yesterday|last\\s+(?:night|week|month|year)|ago)\\b)';

function createPastVerbRule(presentPattern, pastForm, baseLabel) {
  return {
    match: new RegExp(`\\b(I|you|we|they|he|she|it)\\s+(?:${presentPattern})\\b${PAST_TIME_LOOKAHEAD}`, 'i'),
    fix: (_, subject) => `${subject} ${pastForm}`,
    explanation: `Câu có dấu hiệu thời gian trong quá khứ ("yesterday" / "last week" / "ago"), nên phải chia thì quá khứ đơn: "${baseLabel}" → "${pastForm}".`,
  };
}

export const COMMON_CORRECTIONS = [
  createPastVerbRule('go|goes', 'went', 'go'),
  createPastVerbRule('come|comes', 'came', 'come'),
  createPastVerbRule('see|sees', 'saw', 'see'),
  createPastVerbRule('eat|eats', 'ate', 'eat'),
  createPastVerbRule('buy|buys', 'bought', 'buy'),
  createPastVerbRule('do|does', 'did', 'do'),
  createPastVerbRule('have|has', 'had', 'have'),
  createPastVerbRule('meet|meets', 'met', 'meet'),
  createPastVerbRule('write|writes', 'wrote', 'write'),
  createPastVerbRule('make|makes', 'made', 'make'),
  createPastVerbRule('take|takes', 'took', 'take'),
  createPastVerbRule('work|works', 'worked', 'work'),
  createPastVerbRule('study|studies', 'studied', 'study'),
  createPastVerbRule('visit|visits', 'visited', 'visit'),
  createPastVerbRule('watch|watches', 'watched', 'watch'),
  createPastVerbRule('play|plays', 'played', 'play'),
  createPastVerbRule('deploy|deploys', 'deployed', 'deploy'),
  createPastVerbRule('fix|fixes', 'fixed', 'fix'),
  { match: /\bi am agree\b/i, fix: 'I agree', explanation: '"Agree" là động từ thường, không dùng to be đi kèm. Dùng "I agree" hoặc "I don\'t agree".' },
  { match: /\bi very like\b/i, fix: 'I really like / I like ... very much', explanation: 'Không đặt "very" trực tiếp trước động từ thường. Hãy dùng "really like" hoặc đưa "very much" về cuối câu.' },
  { match: /\blisten music\b/i, fix: 'listen to music', explanation: 'Động từ "listen" khi có tân ngữ luôn đi kèm giới từ "to": "listen to music".' },
  { match: /\blook forward to hear\b/i, fix: 'look forward to hearing', explanation: 'Cấu trúc "look forward to + V-ing", "to" ở đây là giới từ.' },
  { match: /\bhe go\b/i, fix: 'he goes', explanation: 'Chủ ngữ ngôi thứ 3 số ít (He/She/It) trong hiện tại đơn thêm -s/-es vào động từ.' },
  { match: /\bshe go\b/i, fix: 'she goes', explanation: 'Chủ ngữ ngôi thứ 3 số ít (He/She/It) trong hiện tại đơn thêm -s/-es vào động từ.' },
  { match: /\bshe don't\b/i, fix: "she doesn't", explanation: 'Với He/She/It, trợ động từ phủ định là "does not (doesn\'t)", không dùng "don\'t".' },
  { match: /\bhe don't\b/i, fix: "he doesn't", explanation: 'Với He/She/It, trợ động từ phủ định là "does not (doesn\'t)", không dùng "don\'t".' },
  { match: /\bthey is\b/i, fix: 'they are', explanation: 'Chủ ngữ số nhiều "They" đi với "are", không dùng "is".' },
  { match: /\bpeople is\b/i, fix: 'people are', explanation: '"People" là danh từ số nhiều, đi với động từ số nhiều: "people are".' },
  { match: /\bi goed\b/i, fix: 'I went', explanation: '"Go" là động từ bất quy tắc, dạng quá khứ là "went", không thêm -ed.' },
  { match: /\bi have see\b/i, fix: 'I have seen', explanation: 'Sau have/has trong hiện tại hoàn thành, động từ ở dạng quá khứ phân từ: "seen".' },
  { match: /\bdid went\b/i, fix: 'did go', explanation: 'Sau did/didn\'t, động từ chính trở về dạng nguyên mẫu không to: "did go".' },
  { match: /\bmarried with\b/i, fix: 'married to', explanation: 'Nói kết hôn với ai dùng "married to someone", không dùng "married with".' },
  { match: /\bdiscuss about\b/i, fix: 'discuss', explanation: '"Discuss" là ngoại động từ, theo sau trực tiếp là tân ngữ, không cần "about".' },
  { match: /\bdepend of\b/i, fix: 'depend on', explanation: 'Cụm từ chuẩn là "depend on" (phụ thuộc vào).' },
  { match: /\bgood in english\b/i, fix: 'good at English', explanation: 'Nói giỏi về kỹ năng hoặc môn học dùng "good at", không dùng "good in".' },
];

function stripCorrectionPrefix(text) {
  return text
    .replace(/^(?:sửa\s*lỗi(?:\s*câu)?|sua\s*loi(?:\s*cau)?|kiểm\s*tra(?:\s*câu)?|fix(?:\s*sentence)?|check(?:\s*sentence)?)\s*[:：-]?\s*/i, '')
    .trim();
}

export function generateSmartReply(messages, level = 'A1') {
  const lastUserMsg = [...messages].reverse().find((m) => m.role === 'user');
  const text = (lastUserMsg?.content || '').trim();
  const lower = text.toLowerCase();
  const candidateSentence = stripCorrectionPrefix(text) || text;

  // 1. Check for grammar correction FIRST
  for (const item of COMMON_CORRECTIONS) {
    if (item.match.test(candidateSentence)) {
      const fixedSentence = candidateSentence.replace(item.match, item.fix);
      return `Phân tích & Sửa lỗi câu:

- Câu gốc: "${candidateSentence}"
- Câu sửa chuẩn: "${fixedSentence}"

Giải thích:
${item.explanation}

Gợi ý: Bạn hãy thử đặt lại một câu mới với cấu trúc chuẩn này nhé!`;
    }
  }

  // 2. Check for specific grammar topics BEFORE general menu/greeting
  const allTopics = [...GRAMMAR_TOPICS, ...ADVANCED_GRAMMAR];
  for (const topic of allTopics) {
    if (topic.keywords.some((kw) => lower.includes(kw))) {
      return topic.content;
    }
  }

  // 3. Technical IT terms
  if (/từ vựng it|tu vung it|thuật ngữ|thuat ngu|tech english/i.test(lower)) {
    return `5 Thuật ngữ CNTT thông dụng cho trình độ ${level}:

1. Endpoint (/ˈendpɔɪnt/ - danh từ): Điểm cuối API nhận request và trả về response.
   Ví dụ: The authentication endpoint returns a JWT token.

2. Payload (/ˈpeɪləʊd/ - danh từ): Dữ liệu thực tế gửi trong thân request hoặc event.
   Ví dụ: Validate the payload before saving to database.

3. Refactor (/ˌriːˈfæktə/ - động từ): Tái cấu trúc mã nguồn để sạch hơn mà không đổi hành vi.
   Ví dụ: We refactored the legacy module to reduce complexity.

4. Idempotency (/ˌɪdəmˈpəʊtənsi/ - danh từ): Tính chất thực hiện nhiều lần vẫn ra cùng kết quả.
   Ví dụ: Payment APIs must guarantee idempotency.

5. Rollback (/ˈrəʊlbæk/ - danh từ/động từ): Hoàn tác về phiên bản trước khi gặp sự cố.
   Ví dụ: The team decided to roll back the release.

Bạn có muốn mình giải thích chi tiết hơn về thuật ngữ nào không?`;
  }

  // 4. Learning tips
  if (/phương pháp học|cach hoc|cách học|lộ trình/i.test(lower)) {
    return `Lời khuyên học tiếng Anh hiệu quả cho trình độ ${level}:

1. Học theo cụm từ (Collocations): Không học từ đơn lẻ, hãy học cả câu ví dụ thực tế.
2. Kỹ thuật lặp lại ngắt quãng (Spaced Repetition): Ôn lại từ vựng thường xuyên (mục "Ôn từ vựng" trong Lingua giúp bạn làm điều này).
3. Luyện Shadowing: Bấm nút loa nghe câu mẫu và đọc theo ngay lập tức để rèn ngữ điệu.
4. Viết 3-5 câu mỗi ngày: Gửi câu tiếng Anh vào đây, mình sẽ sửa lỗi ngữ pháp giúp bạn!`;
  }

  // 5. Speaking / conversation practice (includes "let's talk")
  if (/let['’]s talk|practice speaking|practise speaking|luyện nói|luyen noi|trò chuyện|tro chuyen/i.test(lower)) {
    return `Awesome! Let's have a conversation in English! 💬

Here is a question for you:
What programming language or technical tool do you enjoy working with the most, and why?

(Tip: You can reply with "I really enjoy working with... because it is...")`;
  }

  // 6. General teach / guide menu
  if (/(chỉ tôi|chi toi|dạy tôi|day toi|hướng dẫn|huong dan|học tiếng anh|hoc tieng anh|dạy mình|day minh|chỉ mình|chi minh|bắt đầu|bat dau|muốn học|muon hoc|chỉ cách)/i.test(lower)) {
    return `Chào bạn! Mình là Gia sư AI Lingua, rất vui được hướng dẫn bạn học tiếng Anh.

Bạn muốn mình hướng dẫn về nội dung nào trước:

1. Học từ vựng và phát âm theo các chủ đề hàng ngày
2. Nắm chắc các thì ngữ pháp thông dụng (Hiện tại đơn, Quá khứ đơn, Tương lai...)
3. Luyện nói và giao tiếp tiếng Anh qua các tình huống thực tế
4. Sửa lỗi ngữ pháp cho câu tiếng Anh của bạn
5. Tiếng Anh chuyên ngành Công nghệ thông tin (IT English)

Bạn cứ nhắn yêu cầu (ví dụ: "chỉ tôi thì hiện tại đơn" hoặc "hướng dẫn tôi cách chào hỏi tiếng Anh") nhé!`;
  }

  // 7. Conversational greeting
  if (/^(hi|hello|hey|xin chào|chào)/i.test(lower)) {
    return `Hello! Rất vui được đồng hành cùng bạn hôm nay! 👋

Mình là Gia sư AI của Lingua (trình độ CEFR ${level}). Chúng mình có thể cùng nhau:
1. Luyện đàm thoại tiếng Anh: Chat bằng tiếng Anh về công việc, sở thích, cuộc sống.
2. Sửa lỗi câu: Gửi cho mình bất kỳ câu tiếng Anh nào bạn muốn kiểm tra.
3. Giải thích ngữ pháp: Hỏi về bất kỳ thì hoặc quy tắc nào bằng tiếng Việt.
4. Học từ vựng CNTT: Tra nghĩa và cách dùng các thuật ngữ chuyên ngành.

How has your day been so far? Tell me in English, even just a short sentence!`;
  }

  // 8. Check if user typed genuinely in English (not Vietnamese)
  const isVietnamese =
    /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i.test(text) ||
    /\b(toi|ban|minh|chao|xin chao|chi toi|day toi|hoc|tieng anh|ngu phap|tu vung|the nao|sao|khong|giup|gi|nao)\b/i.test(lower);

  if (!isVietnamese) {
    const englishWords = (text.match(/[a-zA-Z]+/g) || []).length;
    if (englishWords >= 3) {
      return `Câu tiếng Anh của bạn: "${text}"

Phản hồi từ gia sư:
That is great! You are expressing yourself clearly. Keep practicing every day to build your fluency.

Gợi ý câu tiếp theo bạn có thể nói:
1. "Could you tell me more about that?"
2. "What do you think is the biggest challenge in software engineering?"

Bạn có thể tiếp tục trò chuyện bằng tiếng Anh hoặc yêu cầu mình sửa chi tiết câu vừa rồi nhé!`;
    }
  }

  // Default response
  return `Chào bạn! Mình là Gia sư AI của Lingua (Trình độ ${level}).

Bạn có thể gửi cho mình:
1. Một câu tiếng Anh để mình kiểm tra ngữ pháp và gợi ý cách diễn đạt tự nhiên hơn.
2. Tên thì hoặc chủ điểm ngữ pháp (ví dụ: thì hiện tại hoàn thành, câu điều kiện loại 2...).
3. Thuật ngữ CNTT cần giải thích nghĩa và ví dụ thực tế.
4. Hoặc gõ "Let's talk" để bắt đầu đàm thoại tiếng Anh!

Hôm nay bạn muốn học nội dung nào trước?`;
}

function getStored(key, fallback = '') {
  try {
    return typeof localStorage !== 'undefined' ? localStorage.getItem(key) || fallback : fallback;
  } catch {
    return fallback;
  }
}

function buildFallbackResult(messages, level, fallbackFrom, fallbackReason) {
  return {
    reply: generateSmartReply(messages, level),
    source: 'builtin',
    fallbackFrom,
    fallbackReason,
  };
}

export async function callAITutor({
  messages,
  level = 'A1',
  provider: overrideProvider,
  apiKey: overrideKey,
  model: overrideModel,
} = {}) {
  const provider = String(overrideProvider || getStored('lingua-ai-provider', 'builtin'))
    .trim()
    .toLowerCase();
  const customKey = String(overrideKey ?? getStored('lingua-ai-key', '')).trim();
  const customModel = String(overrideModel ?? getStored('lingua-ai-model', '')).trim();

  // Mode 1: Built-in intelligent engine — instant, zero network wait
  if (provider === 'builtin') {
    return {
      reply: generateSmartReply(messages, level),
      source: 'builtin',
    };
  }

  // Mode 2: Backend server proxy /api/tutor
  if (provider === 'server') {
    try {
      const data = await apiFetch('/api/tutor', {
        method: 'POST',
        body: JSON.stringify({ messages: messages.slice(-12), level }),
        timeoutMs: 12_000,
      });
      if (data?.reply) {
        return {
          reply: data.reply,
          source: data.provider ? `server:${data.provider}` : 'server',
        };
      }
      return buildFallbackResult(messages, level, 'server', 'Máy chủ không trả về nội dung.');
    } catch (error) {
      return buildFallbackResult(
        messages,
        level,
        'server',
        error?.message || 'Không kết nối được máy chủ gia sư AI.',
      );
    }
  }

  // Mode 3: Direct Google Gemini API
  if (provider === 'gemini') {
    if (!customKey) {
      return buildFallbackResult(messages, level, 'gemini', 'Chưa nhập Gemini API key.');
    }
    try {
      const model = customModel || 'gemini-2.5-flash';
      const promptText = messages
        .slice(-12)
        .map((m) => `${m.role === 'user' ? 'Học viên' : 'Gia sư'}: ${m.content}`)
        .join('\n\n');
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': customKey,
          },
          body: JSON.stringify({
            contents: [{ parts: [{ text: promptText }] }],
            systemInstruction: {
              parts: [
                {
                  text: `Bạn là giáo viên tiếng Anh nhiệt tình cho người Việt ở trình độ CEFR ${level}. Giải thích tiếng Việt rõ ràng, ví dụ bằng tiếng Anh tự nhiên. Khi sửa lỗi câu, nêu rõ câu gốc, câu sửa chuẩn và giải thích ngắn gọn.`,
                },
              ],
            },
          }),
        },
      );
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        return buildFallbackResult(
          messages,
          level,
          'gemini',
          data?.error?.message || `Gemini trả lỗi HTTP ${response.status}.`,
        );
      }
      const reply = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (reply) {
        return { reply, source: 'gemini' };
      }
      return buildFallbackResult(messages, level, 'gemini', 'Gemini không trả về câu trả lời.');
    } catch {
      return buildFallbackResult(messages, level, 'gemini', 'Không kết nối được Google Gemini.');
    }
  }

  // Mode 4: Direct OpenAI / Groq / DeepSeek API
  if (provider === 'openai' || provider === 'groq' || provider === 'deepseek') {
    if (!customKey) {
      return buildFallbackResult(messages, level, provider, `Chưa nhập API key cho ${provider}.`);
    }
    try {
      const baseUrl =
        provider === 'groq'
          ? 'https://api.groq.com/openai/v1'
          : provider === 'deepseek'
            ? 'https://api.deepseek.com/v1'
            : 'https://api.openai.com/v1';
      const defaultModel =
        provider === 'groq'
          ? 'llama-3.3-70b-versatile'
          : provider === 'deepseek'
            ? 'deepseek-chat'
            : 'gpt-4o-mini';
      const model = customModel || defaultModel;

      const response = await fetch(`${baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${customKey}`,
        },
        body: JSON.stringify({
          model,
          temperature: 0.6,
          max_tokens: 650,
          messages: [
            {
              role: 'system',
              content: `Bạn là giáo viên tiếng Anh cho người Việt ở trình độ CEFR ${level}. Giải thích tiếng Việt rõ ràng, ví dụ bằng tiếng Anh.`,
            },
            ...messages.slice(-10),
          ],
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        return buildFallbackResult(
          messages,
          level,
          provider,
          data?.error?.message || `${provider} trả lỗi HTTP ${response.status}.`,
        );
      }
      const reply = data?.choices?.[0]?.message?.content;
      if (reply) {
        return { reply, source: provider };
      }
      return buildFallbackResult(messages, level, provider, `${provider} không trả về câu trả lời.`);
    } catch {
      return buildFallbackResult(messages, level, provider, `Không kết nối được ${provider}.`);
    }
  }

  return {
    reply: generateSmartReply(messages, level),
    source: 'builtin',
  };
}
