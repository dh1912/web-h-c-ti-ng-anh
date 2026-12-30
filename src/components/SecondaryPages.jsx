import { useState } from 'react';
import {
  ArrowRight,
  AudioLines,
  BookOpen,
  CheckCircle2,
  Clock3,
  Trophy,
} from 'lucide-react';
import CHEATSHEET from '../data/cheatsheet.json';
import { initialProgress } from '../services/progress.js';

export function ProgressPage({ progress, onPlacement, onReview }) {
  const learned = progress.learnedWords.length;
  const scores = progress.scores.slice(-7);

  return (
    <section className="feature-page">
      <div className="feature-title">
        <span className="eyebrow muted-eyebrow">TỔNG QUAN CÁ NHÂN</span>
        <h2>Tiến độ học tập</h2>
        <p>Theo dõi sự tiến bộ của bạn từng ngày — mỗi phút học đều có giá trị.</p>
      </div>

      <div className="feature-stats">
        <article>
          <Clock3 />
          <span>Thời gian học</span>
          <strong>
            {Math.floor(progress.studyMinutes / 60)}g {progress.studyMinutes % 60}p
          </strong>
        </article>
        <article>
          <BookOpen />
          <span>Từ đã học</span>
          <strong>{learned}</strong>
        </article>
        <article>
          <Trophy />
          <span>Kinh nghiệm</span>
          <strong>{progress.xp} XP</strong>
        </article>
        <article>
          <span className="flame-stat">✳</span>
          <span>Chuỗi học</span>
          <strong>{progress.streak} ngày</strong>
        </article>
      </div>

      <div className="panel feature-panel">
        <div className="section-heading">
          <div>
            <span className="eyebrow muted-eyebrow">KẾT QUẢ GẦN ĐÂY</span>
            <h3>Điểm kiểm tra</h3>
          </div>
          <span className="level-name">{scores.length} bài gần nhất</span>
        </div>

        {scores.length ? (
          <div className="score-chart">
            {scores.map((item, index) => (
              <div className="score-column" key={`${index}-${item.date}`}>
                <strong>{item.score}%</strong>
                <i style={{ height: `${Math.max(8, item.score)}%` }} />
                <span>{item.date}</span>
              </div>
            ))}
          </div>
        ) : (
          <div className="empty-state">
            <Trophy size={27} />
            <span>Hoàn thành bài kiểm tra trong unit để xem điểm số tại đây.</span>
          </div>
        )}
      </div>

      <div className="feature-actions">
        <button type="button" className="primary-button" onClick={onPlacement}>
          Làm test xếp lớp <ArrowRight size={16} />
        </button>
        <button type="button" className="secondary-button" onClick={onReview}>
          Ôn từ đến hạn <AudioLines size={16} />
        </button>
      </div>
    </section>
  );
}

export function ProfilePage({
  progress,
  setProgress,
  account,
  production = false,
  onLogout,
  textScale = 'normal',
  onTextScale = () => {},
  onNotify,
}) {
  const [confirmingReset, setConfirmingReset] = useState(false);

  const name = account?.name?.trim() || 'Người học';
  const initials = name
    .trim()
    .split(/\s+/)
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const handleResetProgress = () => {
    setProgress({
      ...initialProgress,
      studyDays: [],
      dailyMinutes: {},
      completedUnits: [],
      unitScores: {},
      learnedWords: [],
      reviews: {},
      scores: [],
    });
    setConfirmingReset(false);
    onNotify?.('Đã đặt lại toàn bộ tiến độ học tập.');
  };

  return (
    <section className="feature-page">
      <div className="feature-title">
        <span className="eyebrow muted-eyebrow">HỒ SƠ NGƯỜI HỌC</span>
        <h2>Xin chào, {name} 👋</h2>
        <p>
          {production
            ? 'Tiến trình của bạn được đồng bộ an toàn giữa các thiết bị.'
            : 'Tiến trình cá nhân được lưu riêng trên thiết bị này.'}
        </p>
      </div>

      <div className="panel profile-settings">
        <div className="profile-large">
          <span className="avatar">{initials}</span>
          <div>
            <strong>{name}</strong>
            <span>
              Người học tiếng Anh · Cấp độ {progress.level}
              {account?.email ? ` · ${account.email}` : ''}
            </span>
          </div>
        </div>

        <label className="goal-setting">
          Cỡ chữ giao diện
          <select value={textScale} onChange={(event) => onTextScale(event.target.value)}>
            <option value="normal">Mặc định</option>
            <option value="large">Lớn</option>
            <option value="larger">Rất lớn</option>
          </select>
        </label>

        <label className="goal-setting">
          Mục tiêu học tập mỗi ngày
          <select
            value={progress.dailyGoal}
            onChange={(event) =>
              setProgress((previous) => ({ ...previous, dailyGoal: Number(event.target.value) }))
            }
          >
            <option value={10}>10 phút</option>
            <option value={20}>20 phút</option>
            <option value={30}>30 phút</option>
            <option value={60}>60 phút</option>
          </select>
        </label>

        <div className="privacy-note">
          <CheckCircle2 size={18} />{' '}
          {production
            ? 'Tiến độ được đồng bộ an toàn giữa các thiết bị.'
            : 'Tiến độ và dữ liệu học tập được lưu trong localStorage của trình duyệt. Xóa dữ liệu trình duyệt sẽ xóa tiến độ.'}
        </div>

        <div className="feature-actions">
          {confirmingReset ? (
            <>
              <button type="button" className="primary-button" onClick={handleResetProgress}>
                Xác nhận xóa tiến độ
              </button>
              <button
                type="button"
                className="secondary-button"
                onClick={() => setConfirmingReset(false)}
              >
                Hủy
              </button>
            </>
          ) : (
            <button
              type="button"
              className="secondary-button"
              onClick={() => setConfirmingReset(true)}
            >
              Xóa toàn bộ tiến độ
            </button>
          )}
          {account && (
            <button type="button" className="secondary-button" onClick={onLogout}>
              Đăng xuất
            </button>
          )}
        </div>
      </div>
    </section>
  );
}

export function CheatSheetPage({ onNotify }) {
  const [category, setCategory] = useState('Tất cả');
  const categories = ['Tất cả', ...new Set(CHEATSHEET.map((item) => item.category))];
  const items = CHEATSHEET.filter(
    (item) => category === 'Tất cả' || item.category === category,
  );

  const handleCopy = async (phrase) => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(phrase);
        onNotify?.('Đã sao chép câu mẫu!');
        return;
      }
    } catch {
      // Fallback for iframes where Clipboard API is restricted
    }

    try {
      const textarea = document.createElement('textarea');
      textarea.value = phrase;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      const copied = document.execCommand('copy');
      document.body.removeChild(textarea);
      if (copied) {
        onNotify?.('Đã sao chép câu mẫu!');
        return;
      }
    } catch {
      // Ignore fallback error
    }
    onNotify?.('Không thể sao chép tự động trên trình duyệt này.');
  };

  return (
    <section className="feature-page">
      <div className="feature-title">
        <span className="eyebrow muted-eyebrow">MỞ NHANH KHI LÀM VIỆC</span>
        <h2>Dev English cheat sheet</h2>
        <p>Mẫu câu tiếng Anh thiết thực cho họp nhóm, code review, báo lỗi và phỏng vấn CNTT.</p>
      </div>

      <div className="cheat-filters">
        {categories.map((item) => (
          <button
            type="button"
            key={item}
            className={category === item ? 'filter-active' : ''}
            onClick={() => setCategory(item)}
          >
            {item}
          </button>
        ))}
      </div>

      <div className="cheat-grid">
        {items.map((item) => (
          <article className="panel cheat-card" key={item.phrase}>
            <span className="eyebrow muted-eyebrow">
              {item.category} · {item.situation}
            </span>
            <strong>{item.phrase}</strong>
            <p>{item.translation}</p>
            <button
              type="button"
              className="secondary-button"
              onClick={() => handleCopy(item.phrase)}
            >
              Sao chép câu
            </button>
          </article>
        ))}
      </div>
    </section>
  );
}
