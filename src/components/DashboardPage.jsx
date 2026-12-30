import {
  ArrowRight,
  AudioLines,
  BookOpen,
  Check,
  ChevronDown,
  Clock3,
  Flame,
  Sparkles,
  Target,
  Trophy,
} from 'lucide-react';
import { CEFR_COURSE } from '../data/catalog.js';
import { dayKey } from '../services/progress.js';

function formatMinutes(minutes) {
  return minutes >= 60 ? `${Math.floor(minutes / 60)}g ${minutes % 60}p` : `${minutes} phút`;
}

export function StatCard({ icon, tone, label, value, caption, extra }) {
  return (
    <article className="stat-card">
      <div className={`stat-icon ${tone}`}>{icon}</div>
      <span className="stat-label">{label}</span>
      <strong className="stat-value">{value}</strong>
      <span className="stat-caption">{caption}</span>
      <div className="stat-extra">{extra}</div>
    </article>
  );
}

export function DashboardPage({
  account,
  progress,
  nextLesson,
  onSelectNav,
  onOpenPlacement,
  onStartFeatured,
  onSelectLevel,
}) {
  const now = new Date();
  const hour = now.getHours();
  const greeting =
    hour < 12 ? 'Chào buổi sáng' : hour < 18 ? 'Chào buổi chiều' : 'Chào buổi tối';
  const displayName = account?.name?.trim().split(/\s+/)[0] || 'bạn';
  const todayLabel = now
    .toLocaleDateString('vi-VN', { weekday: 'long', day: 'numeric', month: 'long' })
    .toUpperCase();

  const lastSevenDays = Array.from({ length: 7 }, (_, i) => {
    const date = new Date();
    date.setDate(date.getDate() - (6 - i));
    const key = dayKey(date);
    return {
      key,
      day: date.toLocaleDateString('vi-VN', { weekday: 'short' }),
      minutes: progress.dailyMinutes?.[key] || 0,
    };
  });

  return (
    <>
      <section className="welcome-row">
        <div>
          <div className="eyebrow">
            <span className="live-dot" /> {todayLabel}
          </div>
          <h1>
            {greeting}, {displayName} <span className="wave">✳</span>
          </h1>
          <p className="welcome-subtitle">
            Mỗi bước nhỏ hôm nay đưa bạn đến gần hơn với sự tự tin.
          </p>
        </div>
        <button type="button" className="goal-pill" onClick={() => onSelectNav('Hồ sơ')}>
          <span className="goal-icon">
            <Target size={17} />
          </span>
          <span>
            Mục tiêu hôm nay <strong>{progress.dailyGoal} phút</strong>
          </span>
          <ArrowRight size={15} />
        </button>
      </section>

      {!progress.placementCompleted && (
        <section className="hero-card">
          <div className="hero-content">
            <div className="hero-kicker">
              <span className="hero-star">✳</span> TÌM ĐÚNG ĐIỂM BẮT ĐẦU{' '}
              <span className="hero-kicker-line" />
            </div>
            <div className="hero-title-row">
              <span className="hero-level">{progress.level}</span>
              <div>
                <h2>
                  Học đúng trình độ,
                  <br className="desktop-break" /> tiến bộ tự tin.
                </h2>
                <p>Làm bài kiểm tra ngắn để chọn cấp độ phù hợp với bạn.</p>
              </div>
            </div>
            <button type="button" className="hero-button" onClick={onOpenPlacement}>
              Bắt đầu test xếp lớp <ArrowRight size={17} />
            </button>
            <div className="hero-meta">
              <span>
                <Check size={14} /> 20 câu hỏi, khoảng 5 phút
              </span>
              <span>Giải thích rõ bằng tiếng Việt</span>
            </div>
          </div>

          <div className="hero-illustration" aria-hidden="true">
            <div className="orbit orbit-one" />
            <div className="orbit orbit-two" />
            <div className="orb orb-large">
              <BookOpen size={49} strokeWidth={1.1} />
            </div>
            <div className="orb orb-small">
              <Sparkles size={23} />
            </div>
            <span className="float-letter letter-a">a</span>
            <span className="float-letter letter-b">あ</span>
            <span className="float-letter letter-c">é</span>
            <span className="float-star">✳</span>
          </div>
          <div className="hero-corner-label">
            YOUR OWN
            <br />
            LEARNING PATH
          </div>
        </section>
      )}

      <section className="stats-grid" aria-label="Thống kê học tập">
        <StatCard
          icon={<Flame size={19} />}
          tone="peach"
          label="Chuỗi ngày học"
          value={`${progress.streak} ngày`}
          caption={progress.streak ? 'Bạn đang làm rất tốt!' : 'Bắt đầu một chuỗi mới!'}
          extra={<span className="streak-mini">✳ ✳ ✳ ✳ ✳ ✳ ✳</span>}
        />
        <StatCard
          icon={<BookOpen size={19} />}
          tone="lavender"
          label="Từ vựng đã học"
          value={progress.learnedWords.length}
          caption="Từ đã gặp trong bài học"
          extra={
            <div className="mini-progress">
              <i style={{ width: `${Math.min(100, progress.learnedWords.length)}%` }} />
            </div>
          }
        />
        <StatCard
          icon={<Clock3 size={19} />}
          tone="mint"
          label="Thời gian học"
          value={formatMinutes(progress.studyMinutes)}
          caption="Tổng thời gian tích lũy"
          extra={<AudioLines size={30} className="wave-icon" />}
        />
        <StatCard
          icon={<Trophy size={19} />}
          tone="yellow"
          label="Điểm kinh nghiệm"
          value={`${progress.xp} XP`}
          caption="Cứ học thêm để lên cấp!"
          extra={
            <div className="mini-progress xp-progress">
              <i style={{ width: `${progress.xp % 100 || (progress.xp ? 100 : 0)}%` }} />
            </div>
          }
        />
      </section>

      <div className="lower-grid">
        <section className="panel lesson-panel">
          <div className="section-heading">
            <div>
              <span className="eyebrow muted-eyebrow">TIẾP TỤC HÀNH TRÌNH</span>
              <h3>Bài học tiếp theo</h3>
            </div>
            <button type="button" className="text-link" onClick={() => onSelectNav('Lộ trình học')}>
              Xem lộ trình <ArrowRight size={15} />
            </button>
          </div>

          <div className="lesson-card">
            <div className="lesson-art">
              <span className="lesson-art-label">
                {nextLesson.level.id} <span>·</span> EVERYDAY ENGLISH
              </span>
              <div className="lesson-sun" />
              <div className="lesson-book">
                <BookOpen size={38} />
              </div>
              <span className="art-spark">✳</span>
              <span className="art-letter">A</span>
              <span className="art-lines">/ / /</span>
            </div>

            <div className="lesson-details">
              <div className="lesson-unit">
                {nextLesson.unit.id} <span>·</span> 15 phút
              </div>
              <h4>{nextLesson.unit.title}</h4>
              <p>{nextLesson.unit.theme}</p>
              <div className="skill-tags">
                {['Từ vựng', 'Ngữ pháp', 'Nghe'].map((skill) => (
                  <span key={skill}>{skill}</span>
                ))}
              </div>
              <div className="lesson-footer">
                <span>
                  <BookOpen size={14} /> {nextLesson.unit.vocabulary.length} từ mới
                </span>
                <button type="button" onClick={onStartFeatured}>
                  Bắt đầu <ArrowRight size={15} />
                </button>
              </div>
            </div>
          </div>
        </section>

        <section className="panel activity-panel">
          <div className="section-heading">
            <div>
              <span className="eyebrow muted-eyebrow">BẠN ĐANG LÀM RẤT TỐT</span>
              <h3>Hoạt động tuần này</h3>
            </div>
            <span className="period-select">
              7 ngày gần nhất <ChevronDown size={14} />
            </span>
          </div>

          <div className="activity-summary">
            <strong>
              {formatMinutes(progress.studyMinutes)} <small>tổng thời gian</small>
            </strong>
            <span className="trend">{progress.studyDays.length} ngày học</span>
          </div>

          <div className="chart" role="img" aria-label="Biểu đồ thời gian học trong 7 ngày">
            {lastSevenDays.map((day) => {
              const studied = day.minutes > 0;
              return (
                <div className="chart-column" key={day.key}>
                  <div className="chart-track">
                    <div
                      className={`chart-bar ${studied ? 'bar-active' : ''}`}
                      style={{ height: `${Math.min(100, day.minutes * 2)}%` }}
                      title={`${day.minutes} phút`}
                    />
                  </div>
                  <span>{day.day}</span>
                </div>
              );
            })}
          </div>

          <div className="chart-note">
            <span className="chart-legend" /> Ngày có hoạt động học
            <span className="chart-target">Mục tiêu: {progress.dailyGoal} phút / ngày</span>
          </div>
        </section>
      </div>

      <section className="levels-section">
        <div className="section-heading">
          <div>
            <span className="eyebrow muted-eyebrow">LỘ TRÌNH CEFR</span>
            <h3>Học theo cấp độ của bạn</h3>
          </div>
          <button type="button" className="text-link" onClick={() => onSelectNav('Lộ trình học')}>
            Khám phá tất cả <ArrowRight size={15} />
          </button>
        </div>

        <div className="levels-grid">
          {CEFR_COURSE.map((level) => {
            const totalUnits = level.units.length;
            const completed = level.units.filter((unit) =>
              progress.completedUnits.includes(unit.id),
            ).length;
            const isCurrent = progress.level === level.id;

            return (
              <button
                type="button"
                className={`level-card ${isCurrent ? 'level-card-active' : ''}`}
                style={{ '--level': level.color }}
                key={level.id}
                onClick={() => onSelectLevel(level.id)}
              >
                <span className="level-card-top">
                  <span className="level-code">{level.id}</span>
                  {isCurrent && <span className="learning-now">ĐANG HỌC</span>}
                </span>
                <strong>{level.name}</strong>
                <span className="unit-count">
                  {totalUnits} unit · {completed} hoàn thành
                </span>
                <span className="level-progress">
                  <i style={{ width: `${Math.round((completed / Math.max(1, totalUnits)) * 100)}%` }} />
                </span>
              </button>
            );
          })}
        </div>
      </section>
    </>
  );
}
