import {useState,useEffect,useRef} from 'react';
import {Sparkles,Settings,Volume2,Send} from 'lucide-react';
import Modal from '../components/ui/Modal.jsx';
import {speak} from '../utils/speech.js';
import {callAITutor,getAiSettings,setAiSettings} from '../utils/ai-tutor.js';
export default function AITutor({ level, onClose, production = false }) {
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      content: `Xin chào! Mình là Gia sư AI của Lingua, luôn đồng hành cùng bạn ở trình độ **${level}**.\n\nBạn có thể hỏi mình về **ngữ pháp**, **sửa lỗi câu**, **từ vựng CNTT**, hoặc gõ tiếng Anh để luyện đàm thoại nhé!`,
    },
  ]);
  const [input, setInput] = useState('');
  const chat=useRef(null);useEffect(()=>{if(chat.current)chat.current.scrollTop=chat.current.scrollHeight;},[messages]);
  const [busy, setBusy] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [provider, setProvider] = useState(()=>production?'builtin':getAiSettings().provider);
  const [customKey, setCustomKey] = useState(()=>production?'':getAiSettings().key);
  const [savedNotice, setSavedNotice] = useState('');

  const saveAiSettings = (event) => {
    event.preventDefault();
    try {
      setAiSettings(production?'builtin':provider,production?'':customKey);
      setSavedNotice('Đã lưu cấu hình AI!');
      setTimeout(() => setSavedNotice(''), 2500);
      setShowSettings(false);
    } catch {
      setSavedNotice('Không thể lưu cài đặt.');
    }
  };

  const send = async (event) => {
    event.preventDefault();
    const text = input.trim();
    if (!text || busy) return;
    const conversation = [...messages, { role: 'user', content: text }];
    setMessages(conversation);
    setInput('');
    setBusy(true);
    try {
      const result = await callAITutor({ messages: conversation, level, production });
      setMessages((current) => [...current, { role: 'assistant', content: result.reply, source:result.source,references:result.references }]);
    } catch {
      setMessages((current) => [
        ...current,
        {
          role: 'assistant',
          content: 'Xin lỗi, mình đang gặp trục trặc tạm thời. Bạn hãy thử gửi lại câu hỏi nhé!',
        },
      ]);
    } finally {
      setBusy(false);
    }
  };

  const providerLabel = production?'Máy chủ / trợ lý theo luật':provider === 'gemini' ? 'Google Gemini' : provider === 'openai' ? 'OpenAI' : provider === 'groq' ? 'Groq' : 'Máy chủ / trợ lý theo luật';

  return (
    <Modal title="Gia sư AI · Lingua" onClose={onClose} wide>
      <div className="tutor-intro">
        <span className="tutor-avatar"><Sparkles size={19} /></span>
        <div style={{ flex: 1 }}>
          <strong>Luyện tập cùng AI</strong>
          <span>Trình độ {level} · {providerLabel}</span>
        </div>
        {!production && <button
          type="button"
          className="icon-button"
          title="Cài đặt mô hình AI"
          aria-label="Cài đặt mô hình AI"
          onClick={() => setShowSettings(!showSettings)}
        >
          <Settings size={18} />
        </button>}
      </div>

      {showSettings && (
        <form className="tutor-settings-panel" onSubmit={saveAiSettings}>
          <div className="settings-header">
            <strong>Cấu hình nguồn AI</strong>
            <small>Chế độ mặc định gọi máy chủ khi khả dụng, nếu không sẽ dùng trợ lý theo luật. Khóa cá nhân chỉ giữ trong RAM của trang; nhà cung cấp có thể tính phí.</small>
          </div>
          <label>
            Nhà cung cấp:
            <select value={provider} onChange={(e) => setProvider(e.target.value)}>
              <option value="builtin">Máy chủ / trợ lý theo luật (mặc định)</option>
              <option value="gemini">Google Gemini (khóa cá nhân)</option>
              <option value="openai">OpenAI (GPT-4o-mini / GPT-4o)</option>
              <option value="groq">Groq (Llama-3.3-70B - Tốc độ cao)</option>
            </select>
          </label>
          {provider !== 'builtin' && (
            <label>
              API Key ({provider === 'gemini' ? 'Từ aistudio.google.com' : 'Khóa bí mật'}):
              <input
                type="password"
                value={customKey}
                onChange={(e) => setCustomKey(e.target.value)}
                placeholder={provider === 'gemini' ? 'AIzaSy...' : 'sk-...'}
                autoComplete="off"
              />
            </label>
          )}
          <div className="settings-actions">
            <button type="submit" className="primary-button">Lưu cài đặt</button>
            <button type="button" className="secondary-button" onClick={() => setShowSettings(false)}>Đóng</button>
          </div>
          {savedNotice && <small className="settings-saved">{savedNotice}</small>}
        </form>
      )}

      <p className="quiet-hint">Tin nhắn có thể được gửi tới nhà cung cấp AI. Không nhập mật khẩu, mã khôi phục hoặc thông tin nhạy cảm.</p>
      <div className="chat-messages" ref={chat} role="log" aria-live="polite" aria-label="Hội thoại gia sư">
        {messages.map((message, i) => (
          <article key={i} className={`chat-message ${message.role === 'user' ? 'chat-user' : 'chat-ai'}`}>
            <span style={{ whiteSpace: 'pre-wrap' }}>{message.content}</span>
            {message.source && <small className="ai-source">Nguồn: {message.source==='builtin'?'Trợ lý theo quy tắc (ngoại tuyến)':message.source}</small>}
            {message.references?.length>0&&<small className="ai-source">Ngữ cảnh truy xuất: {message.references.join(' · ')}</small>}
            {message.role === 'assistant' && i > 0 && (
              <button aria-label="Nghe câu trả lời" onClick={() => speak(message.content)}>
                <Volume2 size={13} />
              </button>
            )}
          </article>
        ))}
        {busy && <div role="status" className="chat-message chat-ai chat-typing">Gia sư đang suy nghĩ…</div>}
      </div>

      <div className="quick-prompts">
        {[
          'Giải thích thì hiện tại đơn',
          'Sửa lỗi: I go to work yesterday',
          'Let’s practise speaking',
          '5 từ vựng IT thông dụng',
          'Câu điều kiện loại 2',
        ].map((prompt) => (
          <button key={prompt} type="button" onClick={() => setInput(prompt)}>
            {prompt}
          </button>
        ))}
      </div>

      <form className="chat-form" onSubmit={send}>
        <input
          aria-label="Tin nhắn cho gia sư" value={input}
          maxLength={4000}
          onChange={(event) => setInput(event.target.value)}
          placeholder="Nhập tin nhắn bằng tiếng Việt hoặc tiếng Anh…"
        />
        <button aria-label="Gửi tin nhắn" disabled={busy || !input.trim()}>
          <Send size={17} />
        </button>
      </form>
    </Modal>
  );
}
