// Vercel serverless API proxy. Keep OPENAI_API_KEY only in server environment.
export default async function handler(request, response) {
  if (request.method !== 'POST') return response.status(405).json({ error: 'Phương thức không được hỗ trợ.' });
  if (!process.env.OPENAI_API_KEY) return response.status(503).json({ error: 'Thiếu OPENAI_API_KEY phía máy chủ.' });
  const { messages = [], level = 'A1' } = request.body || {};
  if (!Array.isArray(messages) || !['A1', 'A2', 'B1', 'B2', 'C1', 'C2'].includes(level)) return response.status(400).json({ error: 'Dữ liệu hội thoại không hợp lệ.' });
  const safeMessages = messages.filter((item) => item && ['user', 'assistant'].includes(item.role) && typeof item.content === 'string').slice(-12);
  if (!safeMessages.length) return response.status(400).json({ error: 'Vui lòng nhập tin nhắn.' });
  try {
    const result = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
      body: JSON.stringify({ model: process.env.OPENAI_MODEL || 'gpt-4o-mini', temperature: 0.6, max_tokens: 550, messages: [
        { role: 'system', content: `Bạn là giáo viên tiếng Anh thân thiện, giàu kinh nghiệm cho người Việt. Trình độ người học CEFR hiện tại: ${level}. Điều chỉnh từ vựng, ngữ pháp, tốc độ và độ phức tạp đúng trình độ này. Giải thích bằng tiếng Việt rõ ràng, ngắn gọn; ví dụ và thực hành bằng tiếng Anh. Khi sửa lỗi, trích câu gốc, đưa câu sửa tự nhiên và giải thích lỗi bằng tiếng Việt; khích lệ người học. Khi hội thoại, tiếp tục bằng tiếng Anh phù hợp cấp độ và có thể chú giải ngắn tiếng Việt. Không bịa điểm số hoặc tuyên bố đã nghe giọng nói.` },
        ...safeMessages.map(({ role, content }) => ({ role, content: content.slice(0, 4000) })),
      ] }),
    });
    const data = await result.json();
    if (!result.ok) return response.status(result.status === 429 ? 429 : 502).json({ error: data.error?.message || 'Dịch vụ AI tạm thời không khả dụng.' });
    return response.status(200).json({ reply: data.choices?.[0]?.message?.content || 'Mình chưa có câu trả lời. Bạn thử hỏi lại nhé.' });
  } catch { return response.status(502).json({ error: 'Không kết nối được dịch vụ gia sư AI.' }); }
}