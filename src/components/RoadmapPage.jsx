import { useState } from 'react';
import { ArrowRight, BookOpen, LockKeyhole } from 'lucide-react';
import { CEFR_COURSE, IT_COURSE_LEVELS } from '../data/catalog.js';
import { eligibleUnit } from '../services/progress.js';

export function RoadmapPage({
  progress,
  onOpenLesson,
  onPlacement,
  onLevel,
  itLevels = IT_COURSE_LEVELS,
}) {
  const [branch, setBranch] = useState('General English');
  const [selection, setSelection] = useState({
    level: progress.level,
    syncedProgressLevel: progress.level,
  });

  const selected =
    selection.syncedProgressLevel === progress.level ? selection.level : progress.level;

  const setSelected = (nextLevel) => {
    setSelection({ level: nextLevel, syncedProgressLevel: progress.level });
  };

  const levels = branch === 'IT English' ? itLevels : CEFR_COURSE;
  const level = levels.find((item) => item.id === selected) || levels[0];

  const changeBranch = (nextBranch) => {
    const nextLevels = nextBranch === 'IT English' ? itLevels : CEFR_COURSE;
    const nextLevel = nextLevels.find((item) => item.id === selected) || nextLevels[0];
    setBranch(nextBranch);
    setSelected(nextLevel?.id || 'A1');
    if (nextBranch === 'General English' && nextLevel?.id) {
      onLevel(nextLevel.id);
    }
  };

  return (
    <section className="feature-page">
      <div className="feature-title">
        <span className="eyebrow muted-eyebrow">HỌC THEO KHUNG CEFR</span>
        <h2>Lộ trình học của bạn</h2>
        <p>
          Mỗi nhánh có 2 unit ở từng cấp, mỗi unit gồm 10 từ, ngữ pháp, kỹ năng và 5 bài tập. Đạt
          70% để mở khóa unit tiếp theo.
        </p>
      </div>

      <div className="branch-select">
        <button
          type="button"
          className={branch === 'General English' ? 'branch-active' : ''}
          onClick={() => changeBranch('General English')}
        >
          <BookOpen size={17} /> General English
        </button>
        <button
          type="button"
          className={branch === 'IT English' ? 'branch-active' : ''}
          onClick={() => changeBranch('IT English')}
        >
          <span className="terminal-mark">&gt;_</span> IT English <span className="new-tag">IT</span>
        </button>
      </div>

      <div className="roadmap-level-select">
        {levels.map((item) => (
          <button
            type="button"
            className={selected === item.id ? 'roadmap-selected' : ''}
            style={{ '--level': item.color }}
            key={item.id}
            onClick={() => {
              setSelected(item.id);
              if (branch === 'General English') {
                onLevel(item.id);
              }
            }}
          >
            {item.id}
            <span>{item.name}</span>
          </button>
        ))}
      </div>

      <div className="roadmap-header">
        <div>
          <span className="eyebrow muted-eyebrow">
            {branch === 'IT English' ? 'IT ENGLISH · ' : ''}CẤP ĐỘ ĐANG HỌC
          </span>
          <h3>
            {level.id} · {level.name}
          </h3>
        </div>
        <button type="button" className="secondary-button" onClick={onPlacement}>
          Làm test xếp lớp
        </button>
      </div>

      <div className="roadmap-units">
        {level.units.map((unit, index) => {
          const unlocked = eligibleUnit(level, unit, progress);
          const score = progress.unitScores[unit.id] || 0;

          return (
            <article
              className={`roadmap-unit ${unlocked ? '' : 'roadmap-locked'}`}
              key={unit.id}
            >
              <span className="unit-index">{String(index + 1).padStart(2, '0')}</span>
              <div className="unit-main">
                <span className="eyebrow muted-eyebrow">
                  UNIT {index + 1} · {unit.theme}
                </span>
                <strong>{unit.title}</strong>
                <span>
                  {unit.vocabulary.length} từ vựng · 1 chủ điểm ngữ pháp · nghe, đọc, nói, viết
                </span>
              </div>
              <div className="unit-status">
                {score > 0 && <span>{score}%</span>}
                {unlocked ? (
                  <button
                    type="button"
                    className="primary-button"
                    onClick={() => onOpenLesson(level, unit)}
                  >
                    {score ? 'Tiếp tục' : 'Bắt đầu'} <ArrowRight size={14} />
                  </button>
                ) : (
                  <span className="locked-label">
                    <LockKeyhole size={14} /> Cần đạt 70% unit trước
                  </span>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
