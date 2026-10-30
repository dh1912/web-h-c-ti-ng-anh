// Vercel serverless API proxy. Supports OPENAI_API_KEY and GEMINI_API_KEY.
export default async function handler(request, response) {
  if (request.method !== 'POST') return response.status(405).json({ error: 'Phương thức không được hỗ trợ.' });

  let data = request.body;
  if (!data || typeof data !== 'object') {
    try {
      let raw = '';
      for await (const chunk of request) raw += chunk;
      data = raw ? JSON.parse(raw) : {};
    } catch { data = {}; }
  }

  const { messages = [], level = 'A1' } = data;
  if (!Array.isArray(messages) || !['A1', 'A2', 'B1', 'B2', 'C1', 'C2'].includes(level)) {
    return response.status(400).json({ error: 'Dữ liệu hội thoại không hợp lệ.' });
  }
  const safeMessages = messages.filter((item) => item && ['user', 'assistant'].includes(item.role) && typeof item.content === 'string').slice(-12);
  if (!safeMessages.length) return response.status(400).json({ error: 'Vui lòng nhập tin nhắn.' });

  const systemPrompt = `Bạn là giáo viên tiếng Anh nhiệt tình cho người Việt ở trình độ CEFR ${level}. Giải thích tiếng Việt rõ ràng, ví dụ bằng tiếng Anh tự nhiên. Khi sửa lỗi câu, nêu rõ câu gốc, câu sửa chuẩn và giải thích ngắn gọn.`;

  // 1. Google Gemini API
  if (process.env.GEMINI_API_KEY) {
    try {
      const model = process.env.GEMINI_MODEL || 'gemini-1.5-flash';
      const promptText = safeMessages.map((m) => `${m.role === 'user' ? 'Học viên' : 'Gia sư'}: ${m.content}`).join('\n\n');
      const geminiRes = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(process.env.GEMINI_API_KEY)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: promptText }] }],
          systemInstruction: { parts: [{ text: systemPrompt }] },
        }),
      });
      const geminiData = await geminiRes.json();
      const reply = geminiData.candidates?.[0]?.content?.parts?.[0]?.text;
      if (reply) return response.status(200).json({ reply, provider: 'gemini' });
    } catch (err) {
      console.error('Gemini proxy error:', err);
    }
  }

  // 2. OpenAI API
  if (process.env.OPENAI_API_KEY) {
    try {
      const baseUrl = process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1';
      const result = await fetch(`${baseUrl}/chat/completions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
        body: JSON.stringify({
          model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
          temperature: 0.6,
          max_tokens: 650,
          messages: [
            { role: 'system', content: systemPrompt },
            ...safeMessages.map(({ role, content }) => ({ role, content: content.slice(0, 4000) })),
          ],
        }),
      });
      const openAiData = await result.json();
      if (!result.ok) return response.status(result.status === 429 ? 429 : 502).json({ error: openAiData.error?.message || 'Dịch vụ AI tạm thời không khả dụng.' });
      return response.status(200).json({ reply: openAiData.choices?.[0]?.message?.content || 'Mình chưa có câu trả lời. Bạn thử hỏi lại nhé.', provider: 'openai' });
    } catch {
      return response.status(502).json({ error: 'Không kết nối được dịch vụ gia sư AI.' });
    }
  }

  return response.status(503).json({ error: 'Thiếu OPENAI_API_KEY hoặc GEMINI_API_KEY phía máy chủ.', fallback: true });
}
