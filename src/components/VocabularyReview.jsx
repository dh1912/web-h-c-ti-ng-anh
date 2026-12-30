import { useState } from 'react';
import { CheckCircle2, RotateCcw, Volume2 } from 'lucide-react';
import { ALL_VOCABULARY } from '../data/catalog.js';
import { addStudy, dayKey, reviewInterval } from '../services/progress.js';
import { speak } from '../services/speech.js';
import { Modal } from './Modal.jsx';

function buildDueQueue(progress, todayKey) {
  const learnedSet = new Set(
    (progress.learnedWords || []).map((word) => String(word).trim().toLowerCase()),
  );
  return ALL_VOCABULARY.filter((item) => {
    const normalized = item.word.trim().toLowerCase();
    if (!learnedSet.has(normalized)) return false;
    const review = progress.reviews?.[item.word];
    return !review || review.due <= todayKey;
  });
}

export function VocabularyReview({ progress, setProgress, onClose }) {
  const [todayKey] = useState(() => dayKey());
  const [sessionQueue] = useState(() => buildDueQueue(progress, dayKey()));
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);

  if (!sessionQueue.length) {
    return (
      <Modal title="Ôn tập từ vựng" onClose={onClose}>
        <div className="empty-reviews">
          <CheckCircle2 size={38} />
          <h3>Bạn đã ôn hết từ hôm nay!</h3>
          <p>Quay lại vào ngày mai để tiếp tục ôn theo lịch spaced repetition.</p>
          <button type="button" className="primary-button" onClick={onClose}>
            Đóng
          </button>
        </div>
      </Modal>
    );
  }

  const word = sessionQueue[index];

  const rate = (quality) => {
    const previousReview = progress.reviews?.[word.word] || {};
    const nextSchedule = reviewInterval(
      quality,
      previousReview.interval || 0,
      previousReview.repetitions || 0,
    );
    const nextDueDate = new Date();
    nextDueDate.setDate(nextDueDate.getDate() + nextSchedule.interval);
    const dueDateKey = dayKey(nextDueDate);

    setProgress((previous) => ({
      ...addStudy(previous, 1),
      xp: previous.xp + (quality >= 3 ? 5 : 0),
      learnedWords: [...new Set([...previous.learnedWords, word.word])],
      reviews: {
        ...previous.reviews,
        [word.word]: {
          ...nextSchedule,
          due: dueDateKey,
          lastReviewed: todayKey,
        },
      },
    }));

    if (index + 1 >= sessionQueue.length) {
      onClose();
    } else {
      setIndex((prev) => prev + 1);
      setFlipped(false);
    }
  };

  return (
    <Modal title="Ôn tập từ vựng" onClose={onClose}>
      <div className="review-progress">
        TỪ {index + 1} / {sessionQueue.length}
        <span>Spaced repetition · Ôn theo trí nhớ</span>
      </div>

      <button
        type="button"
        className={`flashcard ${flipped ? 'flashcard-flipped' : ''}`}
        onClick={() => setFlipped((prev) => !prev)}
      >
        <span className="eyebrow muted-eyebrow">
          {flipped ? 'NGHĨA TIẾNG VIỆT' : `${word.level} · ${word.unit.toUpperCase()}`}
        </span>
        {flipped ? (
          <>
            <strong>{word.meaning}</strong>
            <p>{word.example}</p>
            <span className="ipa">{word.ipa}</span>
          </>
        ) : (
          <>
            <strong>{word.word}</strong>
            <span className="ipa">{word.ipa}</span>
            <span
              role="button"
              tabIndex={0}
              aria-label={`Phát âm ${word.word}`}
              onClick={(event) => {
                event.stopPropagation();
                speak(word.word);
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  event.stopPropagation();
                  speak(word.word);
                }
              }}
            >
              <Volume2 size={20} />
            </span>
            <small>Chạm để xem nghĩa</small>
          </>
        )}
      </button>

      {flipped && (
        <div className="review-ratings">
          <span>Bạn nhớ từ này?</span>
          <div>
            <button type="button" onClick={() => rate(1)}>
              <RotateCcw size={15} /> Ôn lại sớm
            </button>
            <button type="button" onClick={() => rate(4)}>
              <CheckCircle2 size={15} /> Đã nhớ
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
}
