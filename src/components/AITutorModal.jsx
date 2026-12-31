import { useEffect, useRef, useState } from 'react';
import { Send, Settings, Sparkles, Volume2 } from 'lucide-react';
import { getTutorSpeechPayload, speak } from '../services/speech.js';
import { callAITutor } from '../services/tutor.js';
import { MarkdownText, Modal } from './Modal.jsx';

const PROVIDER_META = {
  builtin: {
    label: 'AI Tích hợp sẵn',
    needsKey: false,
    defaultModel: '',
    keyPlaceholder: '',
  },
  server: {
    label: 'Proxy máy chủ (/api/tutor)',
    needsKey: false,
    defaultModel: '',
    keyPlaceholder: '',
  },
  gemini: {
    label: 'Google Gemini',
    needsKey: true,
    defaultModel: 'gemini-2.5-flash',
    keyPlaceholder: 'AIzaSy...',
  },
  openai: {
    label: 'OpenAI',
    needsKey: true,
    defaultModel: 'gpt-4o-mini',
    keyPlaceholder: 'sk-...',
  },
  groq: {
    label: 'Groq',
    needsKey: true,
    defaultModel: 'llama-3.3-70b-versatile',
    keyPlaceholder: 'gsk_...',
  },
  deepseek: {
    label: 'DeepSeek',
    needsKey: true,
    defaultModel: 'deepseek-chat',
    keyPlaceholder: 'sk-...',
  },
};

const QUICK_PROMPTS = [
  'Giải thích thì hiện tại đơn',
  'Sửa lỗi: I go to work yesterday',
  "Let's talk",
  '5 từ vựng IT thông dụng',
  'Câu điều kiện loại 2',
];

function readStored(key, fallback = '') {
  try {
    return localStorage.getItem(key) || fallback;
  } catch {
    return fallback;
  }
}

export function AITutorModal({ level, onClose }) {
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      content: `Xin chào! Mình là Gia sư AI của Lingua, luôn đồng hành cùng bạn ở trình độ **${level}**.\n\nBạn có thể hỏi mình về **ngữ pháp**, **sửa lỗi câu**, **từ vựng CNTT**, hoặc gõ tiếng Anh để luyện đàm thoại nhé!`,
    },
  ]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [provider, setProvider] = useState(() => readStored('lingua-ai-provider', 'builtin'));
  const [customKey, setCustomKey] = useState(() => readStored('lingua-ai-key', ''));
  const [customModel, setCustomModel] = useState(() => readStored('lingua-ai-model', ''));
  const [savedNotice, setSavedNotice] = useState('');
  const noticeTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      window.clearTimeout(noticeTimerRef.current);
    };
  }, []);

  const activeMeta = PROVIDER_META[provider] || PROVIDER_META.builtin;

  const showSavedFeedback = (text) => {
    setSavedNotice(text);
    window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => {
      setSavedNotice('');
    }, 2500);
  };

  const saveAiSettings = (event) => {
    event.preventDefault();
    try {
      localStorage.setItem('lingua-ai-provider', provider);
      localStorage.setItem('lingua-ai-key', customKey.trim());
      localStorage.setItem('lingua-ai-model', customModel.trim());
      showSavedFeedback('Đã lưu cấu hình AI!');
      setShowSettings(false);
    } catch {
      showSavedFeedback('Không thể lưu cài đặt.');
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
      const result = await callAITutor({
        messages: conversation,
        level,
        provider,
        apiKey: customKey,
        model: customModel,
      });
      setMessages((current) => [
        ...current,
        {
          role: 'assistant',
          content: result.reply,
          source: result.source,
          fallbackNote: result.fallbackFrom
            ? `Đang dùng AI tích hợp sẵn (${result.fallbackReason || 'không kết nối được nguồn ngoài'}).`
            : '',
        },
      ]);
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

  return (
    <Modal title="Gia sư AI · Lingua" onClose={onClose} wide>
      <div className="tutor-intro">
        <span className="tutor-avatar">
          <Sparkles size={19} />
        </span>
        <div style={{ flex: 1 }}>
          <strong>Luyện tập cùng AI</strong>
          <span>
            Trình độ {level} · {activeMeta.label}
          </span>
        </div>
        <button
          type="button"
          className="icon-button"
          title="Cài đặt mô hình AI"
          aria-label="Cài đặt mô hình AI"
          onClick={() => setShowSettings((prev) => !prev)}
        >
          <Settings size={18} />
        </button>
      </div>

      {savedNotice && <small className="settings-saved">{savedNotice}</small>}

      {showSettings && (
        <form className="tutor-settings-panel" onSubmit={saveAiSettings}>
          <div className="settings-header">
            <strong>Cấu hình nguồn AI</strong>
            <small>
              Mặc định sử dụng AI tích hợp sẵn, phản hồi ngay lập tức và không cần API key.
            </small>
          </div>

          <label>
            Nhà cung cấp:
            <select
              value={provider}
              onChange={(event) => {
                setProvider(event.target.value);
                setCustomModel('');
              }}
            >
              <option value="builtin">Trí tuệ tích hợp Lingua (Mặc định miễn phí)</option>
              <option value="server">Proxy máy chủ (/api/tutor)</option>
              <option value="gemini">Google Gemini (gemini-2.5-flash)</option>
              <option value="openai">OpenAI (gpt-4o-mini / gpt-4o)</option>
              <option value="groq">Groq (llama-3.3-70b-versatile)</option>
              <option value="deepseek">DeepSeek (deepseek-chat)</option>
            </select>
          </label>

          {activeMeta.needsKey && (
            <>
              <label>
                API Key ({provider === 'gemini' ? 'Từ aistudio.google.com' : 'Khóa bí mật'}):
                <input
                  type="password"
                  value={customKey}
                  onChange={(event) => setCustomKey(event.target.value)}
                  placeholder={activeMeta.keyPlaceholder}
                  autoComplete="off"
                />
              </label>

              <label>
                Model tùy chọn (để trống dùng mặc định: {activeMeta.defaultModel}):
                <input
                  type="text"
                  value={customModel}
                  onChange={(event) => setCustomModel(event.target.value)}
                  placeholder={activeMeta.defaultModel}
                  autoComplete="off"
                />
              </label>
            </>
          )}

          <div className="settings-actions">
            <button type="submit" className="primary-button">
              Lưu cài đặt
            </button>
            <button
              type="button"
              className="secondary-button"
              onClick={() => setShowSettings(false)}
            >
              Đóng
            </button>
          </div>
        </form>
      )}

      <div className="chat-messages">
        {messages.map((message, messageIndex) => (
          <article
            key={messageIndex}
            className={`chat-message ${message.role === 'user' ? 'chat-user' : 'chat-ai'}`}
          >
            <div style={{ flex: 1, minWidth: 0 }}>
              {message.role === 'assistant' ? (
                <MarkdownText content={message.content} />
              ) : (
                <span>{message.content}</span>
              )}
              {message.fallbackNote && <small className="api-note">{message.fallbackNote}</small>}
            </div>
            {message.role === 'assistant' && messageIndex > 0 && (
              <button
                type="button"
                aria-label="Nghe câu tiếng Anh trong phản hồi"
                onClick={() => {
                  const payload = getTutorSpeechPayload(message.content);
                  speak(payload.text, { lang: payload.lang });
                }}
              >
                <Volume2 size={14} />
              </button>
            )}
          </article>
        ))}
        {busy && <div className="chat-message chat-ai chat-typing">Gia sư đang suy nghĩ…</div>}
      </div>

      <div className="quick-prompts">
        {QUICK_PROMPTS.map((prompt) => (
          <button key={prompt} type="button" onClick={() => setInput(prompt)}>
            {prompt}
          </button>
        ))}
      </div>

      <form className="chat-form" onSubmit={send}>
        <input
          value={input}
          onChange={(event) => setInput(event.target.value)}
          placeholder="Nhập tin nhắn bằng tiếng Việt hoặc tiếng Anh…"
        />
        <button type="submit" aria-label="Gửi tin nhắn" disabled={busy || !input.trim()}>
          <Send size={17} />
        </button>
      </form>
    </Modal>
  );
}
